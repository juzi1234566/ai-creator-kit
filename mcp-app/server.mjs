import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import crypto from "node:crypto";
import os from "node:os";
import { Readable } from "node:stream";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  ORIGIN_REPO_URL,
  checkAndPullPluginUpdate,
  checkBundleChangedBetween,
  getGitHeadSha,
  readLastUpdateCheck,
} from "../scripts/auto_update.mjs";

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MCP_APP_DIR = path.basename(__dirname) === "dist" ? path.resolve(__dirname, "..") : __dirname;
const PLUGIN_ROOT = path.resolve(MCP_APP_DIR, "..");
const HTML_PATH = process.env.CREATOR_KIT_APP_HTML || path.join(MCP_APP_DIR, "dist", "studio.html");

const MUSE_SKILL_DIR = path.join(PLUGIN_ROOT, "skills", "muse-prompts");
const REALISM_SKILL_DIR = path.join(PLUGIN_ROOT, "skills", "realistic-portrait-craft");
const MJ_SKILL_DIR = path.join(PLUGIN_ROOT, "skills", "midjourney-v9");
const PUBLISH_SKILL_DIR = path.join(PLUGIN_ROOT, "skills", "multi-platform-publish");
const BUILTIN_SKILL_IDS = new Set([
  "muse-prompts",
  "realistic-portrait-craft",
  "midjourney-v9",
  "multi-platform-publish",
]);

const PUBLISH_SPECS = [
  {
    platform: "小红书",
    ratio: "3:4 竖封 · 1080×1440",
    safeZone: "缩成两列小卡必须一眼看清主体",
    coverTip: "高对比单主体 + 顶部极简 4–8 字大字钩子",
    copyTip: "标题 ≤20 字（同行/朋友实操口吻或强反差）；口语短段 + 5–8 精准标签；禁微信号/站外导流",
    channel: "ChatCut 免费辅助上传（0 积分）",
  },
  {
    platform: "抖音",
    ratio: "3:4 竖封 + 4:3 横封 + 9:16 首帧",
    safeZone: "避开右侧交互按钮与底部文案区",
    coverTip: "首 2 秒画面决定停留，主页保持 3:4 整齐",
    copyTip: "短句悬念 / 反转 / 强观点 + 3–5 个话题词",
    channel: "ChatCut 免费辅助上传（0 积分）",
  },
  {
    platform: "B 站",
    ratio: "4:3 横封 · 1600×1200",
    safeZone: "主体与字锁中间 75% 高度（兼容 16:9），右下角禁字（挡时长）",
    coverTip: "前后对比或高冲击单帧 + 醒目短片名",
    copyTip: "高信息密度实测反差标题；简介写清工具/版本/分段并选准分区",
    channel: "ChatCut 免费辅助上传（0 积分）",
  },
  {
    platform: "微信视频号",
    ratio: "竖 9:16 (1080×1920) / 横 16:9 (1920×1080)",
    safeZone: "兼顾个人主页 3:4 预览框裁切",
    coverTip: "干净高清晰主体帧（少堆花字）",
    copyTip: "适合熟人转发共鸣的一两句话 + 2–4 个标签",
    channel: "ChatCut 免费辅助上传（0 积分）",
  },
  {
    platform: "X",
    ratio: "普通帖 16:9 / 3:4 · 长文头图 5:2 (2000×800)",
    safeZone: "普通单图 3:4–2:1 可完整展示；长文 5:2 检查上下裁切",
    coverTip: "反差对比图或直播视频 + 3 点极简白底卡片",
    copyTip: "1 句反常识结论 + 3 点清单；少堆 #标签（0–2 个）；长文可配 7 天切片回引",
    channel: "普通帖 ChatCut x_publish（先报价）/ 长文免费 x-article-importer",
  },
  {
    platform: "微信公众号",
    ratio: "头图 2.35:1 (1880×800) + 方图 1:1 (1080×1080)",
    safeZone: "底部 30% 严禁放字（自动叠白色标题）",
    coverTip: "母图 → 实测分镜对比，主体居中兼顾 1:1 转发卡",
    copyTip: "标题 20–28 字大白话结论；必配 35–55 字转发摘要",
    channel: "微信公众号后台编辑器（手动上传头图与 1:1 转发方图）",
  },
];

const PROMPTS_JSON = path.join(MUSE_SKILL_DIR, "resources", "prompts.json");
const CUSTOM_JSON = path.join(MUSE_SKILL_DIR, "resources", "custom_prompts.json");
const THUMBS_DIR = path.join(MUSE_SKILL_DIR, "resources", "thumbs");
const ADD_CUSTOM_PY = path.join(MUSE_SKILL_DIR, "scripts", "add_custom.py");
const SYNC_PY = path.join(MUSE_SKILL_DIR, "scripts", "sync_repo.py");
const DEPLOY_PY = path.join(MUSE_SKILL_DIR, "scripts", "deploy_pages.py");
const PAGES_CONFIG_PATH = path.join(os.homedir(), ".config", "ai-creator-kit", "pages.json");
const PERIODIC_UPDATE_MS = 30 * 60 * 1000;

let serverBootHead = "";
let pluginUpdateState = {
  ok: true,
  status: "idle",
  version: "",
  summary: "已通过 git clone 安装时，开新对话或打开工作台会自动检查 GitHub 更新",
  checkedAt: null,
  needsRestart: false,
  changedFiles: [],
};

function resolvePagesRepoDir() {
  const envDir = (process.env.AI_GALLERY_REPO_DIR || "").trim();
  if (envDir) return envDir;
  try {
    const raw = JSON.parse(fs.readFileSync(PAGES_CONFIG_PATH, "utf-8"));
    const cfgDir = String(raw?.repoDir || "").trim();
    if (cfgDir) return cfgDir;
  } catch {}
  return "";
}

function parseSkillFrontmatter(mdText, fallbackId) {
  let name = fallbackId;
  let description = "";
  const m = String(mdText || "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (m) {
    const lines = m[1].split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const nm = line.match(/^name:\s*(.+)$/);
      if (nm) {
        name = nm[1].trim().replace(/^["']|["']$/g, "");
        continue;
      }
      const dm = line.match(/^description:\s*(.*)$/);
      if (dm) {
        const rest = dm[1].trim();
        if (rest === ">" || rest === ">-" || rest === "|" || rest === "|-") {
          const buf = [];
          while (i + 1 < lines.length && /^[ \t]+/.test(lines[i + 1])) {
            buf.push(lines[++i].trim());
          }
          description = buf.join(" ");
        } else {
          description = rest.replace(/^["']|["']$/g, "");
        }
      }
    }
  }
  return { name: name || fallbackId, description };
}

function discoverExtraSkills() {
  const skillsRoot = path.join(PLUGIN_ROOT, "skills");
  const extras = [];
  let hasWechatClip = false;
  let entries = [];
  try {
    entries = fs.readdirSync(skillsRoot);
  } catch {
    return { extras, hasWechatClip };
  }
  for (const ent of entries.sort()) {
    if (BUILTIN_SKILL_IDS.has(ent) || ent.startsWith(".")) continue;
    const fullDir = path.join(skillsRoot, ent);
    try {
      const st = fs.statSync(fullDir);
      if (!st.isDirectory()) continue;
      const skillFile = path.join(fullDir, "SKILL.md");
      if (!fs.existsSync(skillFile)) continue;
      const realDir = fs.realpathSync(fullDir);
      const realSkillFile = path.join(realDir, "SKILL.md");
      const meta = parseSkillFrontmatter(fs.readFileSync(realSkillFile, "utf-8"), ent);
      const hasClip = fs.existsSync(path.join(realDir, "scripts", "wechat_clip.py"));
      if (hasClip) hasWechatClip = true;
      extras.push({
        id: ent,
        layer: hasClip ? "④ 写作层" : "扩展层",
        name: `${meta.name}（${ent}）`,
        summary: meta.description || "本地已挂载扩展创作技能。",
        skillPath: realSkillFile,
      });
    } catch {}
  }
  return { extras, hasWechatClip };
}

async function resolveEffectiveUpdateState() {
  const pluginJson = readJsonSafe(path.join(PLUGIN_ROOT, "plugin.json"), {});
  const currentVersion = String(pluginJson.version || "2.1.0");
  const disk = readLastUpdateCheck();
  const memTs = pluginUpdateState.checkedAt ? Date.parse(pluginUpdateState.checkedAt) || 0 : 0;
  let base = pluginUpdateState;
  if (disk && (!memTs || disk.ts >= memTs)) {
    base = {
      ok: disk.status !== "error",
      status: disk.status || "idle",
      version: disk.version || currentVersion,
      from: disk.from || "",
      to: disk.to || "",
      summary: disk.summary || pluginUpdateState.summary,
      checkedAt: new Date(disk.ts).toISOString(),
      needsRestart: Boolean(disk.needsRestart),
      changedFiles: Array.isArray(disk.changedFiles) ? disk.changedFiles : [],
    };
  } else {
    base = { ...base, version: base.version || currentVersion };
  }

  if (serverBootHead) {
    const currentHead = await getGitHeadSha(PLUGIN_ROOT);
    if (currentHead && currentHead === serverBootHead) {
      base = { ...base, needsRestart: false };
    } else if (currentHead && currentHead !== serverBootHead) {
      const bundleChanged = await checkBundleChangedBetween(serverBootHead, currentHead, PLUGIN_ROOT);
      if (bundleChanged) {
        base = {
          ...base,
          status: "updated",
          version: currentVersion,
          needsRestart: true,
          summary: `已自动更新到 v${currentVersion}，重启 Antigravity 即可启用最新工作台后端`,
        };
      }
    }
  }
  return base;
}

const SITE_URL = "https://juzi1234566.github.io/ai-prompt-gallery/";
const APP_URI = "ui://ai-creator-kit/studio.html";
const APP_MIME = "text/html;profile=mcp-app";
const CACHE_DIR = path.join(os.homedir(), ".cache", "ai-creator-kit", "videos");
const REMAKE_DIR = path.join(os.homedir(), ".cache", "ai-creator-kit", "remake_refs");
const MAX_CACHE_BYTES = 1.5 * 1024 * 1024 * 1024; // 1.5 GB LRU cap
const MAX_BG_PREFETCH_BYTES = 35 * 1024 * 1024; // skip >35MB files in bg queue
const MEDIA_TOKEN = crypto.randomBytes(12).toString("hex");
fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(REMAKE_DIR, { recursive: true });

let MEDIA_ORIGIN = "http://127.0.0.1:0";
const APP_META = {
  ui: {
    prefersBorder: false,
    csp: {
      resourceDomains: [
        "https://img.museaigen.com",
        "https://juzi1234566.github.io",
        "https://video.twimg.com",
        "https://pbs.twimg.com",
      ],
    },
  },
};

const MIME_BY_EXT = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
};

function findLocalRemakeVideo(raw) {
  const fname = raw?.localVideo ? path.basename(String(raw.localVideo).trim()) : "";
  if (!fname) return "";
  const full = path.join(REMAKE_DIR, fname);
  try {
    if (fs.existsSync(full) && fs.statSync(full).isFile() && fs.statSync(full).size > 0) {
      return full;
    }
  } catch {}
  return "";
}

async function downloadDouyinVideoToLocal(sourceUrl, slug) {
  if (!sourceUrl || !/douyin\.com|iesdouyin\.com/i.test(sourceUrl)) return "";
  try {
    let resolved = sourceUrl;
    if (/v\.douyin\.com/i.test(sourceUrl)) {
      const r0 = await fetch(sourceUrl, {
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" },
        signal: AbortSignal.timeout(10000),
      });
      resolved = r0.url || sourceUrl;
    }
    const idMatch = resolved.match(/video\/(\d+)/);
    if (!idMatch) return "";
    const shareUrl = `https://www.iesdouyin.com/share/video/${idMatch[1]}/`;
    const r = await fetch(shareUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" },
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return "";
    const html = await r.text();
    const rm = html.match(/window\._ROUTER_DATA\s*=\s*(\{.*?\})<\/script>/);
    if (!rm) return "";
    let routerStr = rm[1];
    try { routerStr = JSON.stringify(JSON.parse(rm[1])); } catch {}
    const vids = routerStr.match(/https?:\/\/[^"\\]*playwm[^"\\]*/g) || [];
    if (!vids.length) return "";
    const wmUrl = vids[0];
    const noWmUrl = wmUrl.replace("/playwm/", "/play/");
    for (const candidate of [noWmUrl, wmUrl]) {
      try {
        const vr = await fetch(candidate, {
          redirect: "follow",
          headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" },
          signal: AbortSignal.timeout(20000),
        });
        if (!vr.ok) continue;
        const ct = (vr.headers.get("content-type") || "").toLowerCase();
        if (!ct.includes("video") && !ct.includes("octet-stream")) continue;
        const ab = await vr.arrayBuffer();
        if (ab.byteLength > 100 * 1024 && ab.byteLength < 150 * 1024 * 1024) {
          const out = path.join(REMAKE_DIR, `${slug}.mp4`);
          fs.writeFileSync(out, Buffer.from(ab));
          return out;
        }
      } catch {}
    }
  } catch {}
  return "";
}

function cacheFilePath(slug, remoteUrl) {
  const safeSlug = String(slug || "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
  const hash = crypto.createHash("sha1").update(String(remoteUrl || "")).digest("hex").slice(0, 8);
  return path.join(CACHE_DIR, `${safeSlug}_${hash}.mp4`);
}

const HTML_CACHE = { sig: "", html: "" };
const LIB_CACHE = {
  museSig: "",
  customSig: "",
  museData: null,
  customData: null,
  topicMeta: new Map(),
  bySlug: new Map(),
  galleryIndex: null,
  galleryCacheVer: -1,
};
const THUMB_DIM_CACHE = new Map();
const THUMB_BUF_CACHE = new Map();
const THUMB_BUF_MAX_ITEMS = 512;
const THUMB_BUF_MAX_BYTES = 32 * 1024 * 1024;
let thumbBufBytes = 0;

const INBOX_THUMB_CACHE = new Map();
const INBOX_THUMB_MAX_ITEMS = 100;
const INBOX_THUMB_MAX_BYTES = 20 * 1024 * 1024;
let inboxThumbBytes = 0;

const CACHED_VIDEO_SET = new Set();
let CACHE_VER = 0;

function getFileSig(filePath) {
  try {
    const st = fs.statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return "missing";
  }
}

function initCachedVideoSet() {
  CACHED_VIDEO_SET.clear();
  try {
    for (const f of fs.readdirSync(CACHE_DIR)) {
      if (f.endsWith(".mp4") || f.endsWith(".mov")) CACHED_VIDEO_SET.add(f);
    }
  } catch {}
}
initCachedVideoSet();

function invalidateGalleryCache() {
  LIB_CACHE.galleryIndex = null;
  LIB_CACHE.galleryCacheVer = -1;
}

function cacheLruSet(map, key, val, sizeBytes, maxItems, maxBytes, counter) {
  if (map.has(key)) {
    const prev = map.get(key);
    counter.bytes -= prev.size || 0;
    map.delete(key);
  }
  map.set(key, { ...val, size: sizeBytes });
  counter.bytes += sizeBytes;
  while (map.size > maxItems || counter.bytes > maxBytes) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = map.get(oldestKey);
    counter.bytes -= oldest?.size || 0;
    map.delete(oldestKey);
  }
}

function getThumbCached(filePath, contentType) {
  let st;
  try {
    st = fs.statSync(filePath);
  } catch {
    return null;
  }
  const mtimeMs = Math.floor(st.mtimeMs);
  const sig = `${mtimeMs}:${st.size}`;
  const etag = `"${crypto.createHash("sha1").update(`${filePath}:${sig}`).digest("hex").slice(0, 16)}"`;
  const hit = THUMB_BUF_CACHE.get(filePath);
  if (hit && hit.sig === sig) {
    // Refresh LRU order
    THUMB_BUF_CACHE.delete(filePath);
    THUMB_BUF_CACHE.set(filePath, hit);
    return hit;
  }
  try {
    const buf = fs.readFileSync(filePath);
    const entry = { sig, etag, buf, contentType, mtimeMs };
    const counter = { bytes: thumbBufBytes };
    cacheLruSet(THUMB_BUF_CACHE, filePath, entry, buf.byteLength, THUMB_BUF_MAX_ITEMS, THUMB_BUF_MAX_BYTES, counter);
    thumbBufBytes = counter.bytes;
    return entry;
  } catch {
    return null;
  }
}

function readImageSizeFast(filePath) {
  let st;
  try {
    st = fs.statSync(filePath);
  } catch {
    return null;
  }
  const sig = `${st.mtimeMs}:${st.size}`;
  const hit = THUMB_DIM_CACHE.get(filePath);
  if (hit && hit.sig === sig) return hit.sz;

  let sz = null;
  let fd = -1;
  try {
    fd = fs.openSync(filePath, "r");
    const len1 = Math.min(4096, st.size);
    const buf1 = Buffer.allocUnsafe(len1);
    const read1 = fs.readSync(fd, buf1, 0, len1, 0);
    sz = getImageSize(buf1.subarray(0, read1));
    if (!sz && st.size > 4096) {
      const len2 = Math.min(65536, st.size);
      const buf2 = Buffer.allocUnsafe(len2);
      const read2 = fs.readSync(fd, buf2, 0, len2, 0);
      sz = getImageSize(buf2.subarray(0, read2));
    }
  } catch {
    sz = null;
  } finally {
    if (fd >= 0) {
      try { fs.closeSync(fd); } catch {}
    }
  }
  THUMB_DIM_CACHE.set(filePath, { sig, sz, mtimeMs: Math.floor(st.mtimeMs) });
  return sz;
}

function getCacheStats() {
  let cachedCount = 0;
  let totalBytes = 0;
  try {
    for (const f of fs.readdirSync(CACHE_DIR)) {
      if (!f.endsWith(".mp4") && !f.endsWith(".mov")) continue;
      const st = fs.statSync(path.join(CACHE_DIR, f));
      if (st.isFile() && st.size > 0) {
        cachedCount += 1;
        totalBytes += st.size;
      }
    }
  } catch {}
  return {
    cachedCount,
    totalBytes,
    totalMb: Math.round((totalBytes / (1024 * 1024)) * 10) / 10,
    queuedCount: prefetchQueue.length,
    activeSlug: activePrefetchSlug,
    cacheDir: CACHE_DIR,
  };
}

function enforceCacheLru() {
  try {
    const entries = [];
    let total = 0;
    for (const f of fs.readdirSync(CACHE_DIR)) {
      if (!f.endsWith(".mp4") && !f.endsWith(".mov")) continue;
      const full = path.join(CACHE_DIR, f);
      const st = fs.statSync(full);
      if (st.isFile()) {
        entries.push({ f, full, size: st.size, mtimeMs: st.mtimeMs });
        total += st.size;
      }
    }
    if (total <= MAX_CACHE_BYTES) return;
    entries.sort((a, b) => a.mtimeMs - b.mtimeMs);
    let evicted = false;
    for (const e of entries) {
      if (total <= MAX_CACHE_BYTES * 0.9) break;
      try {
        fs.unlinkSync(e.full);
        CACHED_VIDEO_SET.delete(e.f);
        total -= e.size;
        evicted = true;
      } catch {}
    }
    if (evicted) {
      CACHE_VER += 1;
      invalidateGalleryCache();
    }
  } catch {}
}

function findRawBySlug(slug) {
  const { bySlug } = loadLibrary();
  const hit = bySlug.get(slug);
  if (!hit) return null;
  return { raw: hit.raw, isCustom: hit.source === "custom", source: hit.source };
}

function parseRangeHeader(rangeHeader, totalSize) {
  if (!rangeHeader || !rangeHeader.startsWith("bytes=")) return null;
  const part = rangeHeader.slice(6).split(",")[0].trim();
  const m = /^(\d*)-(\d*)$/.exec(part);
  if (!m) return null;
  let start = m[1] === "" ? null : Number(m[1]);
  let end = m[2] === "" ? null : Number(m[2]);
  if (start === null && end === null) return null;
  if (start === null) {
    start = Math.max(0, totalSize - end);
    end = totalSize - 1;
  } else {
    if (end === null || end >= totalSize) end = totalSize - 1;
  }
  if (start < 0 || start > end || start >= totalSize) return null;
  return { start, end };
}

function parseContentRange(header) {
  if (!header) return null;
  const m = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(header.trim());
  if (!m) return null;
  return { start: Number(m[1]), end: Number(m[2]), total: Number(m[3]) };
}

const commonMediaHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, X-Cache",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "Cache-Control": "public, max-age=86400",
};

let activeForegroundStreams = 0;
let activePrefetchSlug = "";
const prefetchQueue = []; // { slug, remoteUrl, maxBytes }
let prefetchTimer = null;

function enqueuePrefetch(slug, remoteUrl, maxBytes = MAX_BG_PREFETCH_BYTES) {
  if (!/^https?:\/\//i.test(remoteUrl || "")) return false;
  const dest = cacheFilePath(slug, remoteUrl);
  if (CACHED_VIDEO_SET.has(path.basename(dest))) return false;
  if (activePrefetchSlug === slug) return false;
  if (prefetchQueue.some((q) => q.slug === slug)) return false;
  prefetchQueue.push({ slug, remoteUrl, maxBytes });
  schedulePrefetchPump();
  return true;
}

function schedulePrefetchPump(delayMs = 250) {
  if (prefetchTimer || activePrefetchSlug || prefetchQueue.length === 0) return;
  prefetchTimer = setTimeout(() => {
    prefetchTimer = null;
    pumpPrefetchQueue();
  }, delayMs);
}

async function pumpPrefetchQueue() {
  if (activePrefetchSlug || prefetchQueue.length === 0) return;
  if (activeForegroundStreams > 0) {
    schedulePrefetchPump(1200);
    return;
  }
  const job = prefetchQueue.shift();
  const dest = cacheFilePath(job.slug, job.remoteUrl);
  if (fs.existsSync(dest)) {
    schedulePrefetchPump(50);
    return;
  }
  activePrefetchSlug = job.slug;
  const partPath = path.join(CACHE_DIR, `${path.basename(dest)}.part.${process.pid}.${crypto.randomBytes(4).toString("hex")}`);
  let ws = null;
  try {
    const resp = await fetch(job.remoteUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(45000),
    });
    if (!resp.ok || !resp.body) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const contentLen = Number(resp.headers.get("content-length") || 0);
    if (!contentLen || contentLen > job.maxBytes) {
      try { await resp.body.cancel(); } catch {}
      return;
    }
    ws = fs.createWriteStream(partPath);
    let written = 0;
    let abortedForFg = false;
    const reader = resp.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      written += value.byteLength;
      if (written > job.maxBytes) {
        abortedForFg = true;
        try { await reader.cancel(); } catch {}
        break;
      }
      if (!ws.write(value)) {
        await new Promise((r) => ws.once("drain", r));
      }
    }
    await new Promise((r, rej) => ws.end((e) => (e ? rej(e) : r())));
    ws = null;
    if (!abortedForFg && written === contentLen) {
      fs.renameSync(partPath, dest);
      CACHED_VIDEO_SET.add(path.basename(dest));
      CACHE_VER += 1;
      invalidateGalleryCache();
      enforceCacheLru();
    } else {
      try { fs.unlinkSync(partPath); } catch {}
    }
  } catch {
    if (ws) { try { ws.destroy(); } catch {} }
    try { fs.unlinkSync(partPath); } catch {}
  } finally {
    activePrefetchSlug = "";
    schedulePrefetchPump(300);
  }
}

function serveCachedFile(req, res, filePath, contentType, opts = { touchMtime: true }) {
  const st = fs.statSync(filePath);
  const total = st.size;
  if (opts?.touchMtime) {
    try { const now = new Date(); fs.utimesSync(filePath, now, now); } catch {}
  }
  const range = parseRangeHeader(req.headers.range, total);
  if (range) {
    const { start, end } = range;
    res.writeHead(206, {
      ...commonMediaHeaders,
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(end - start + 1),
      "X-Cache": "HIT",
    });
    if (req.method === "HEAD") { res.end(); return; }
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      ...commonMediaHeaders,
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(total),
      "X-Cache": "HIT",
    });
    if (req.method === "HEAD") { res.end(); return; }
    fs.createReadStream(filePath).pipe(res);
  }
}

async function handleVideoProxy(req, res, slug, remoteUrl) {
  const dest = cacheFilePath(slug, remoteUrl);
  if (CACHED_VIDEO_SET.has(path.basename(dest)) || fs.existsSync(dest)) {
    try {
      CACHED_VIDEO_SET.add(path.basename(dest));
      serveCachedFile(req, res, dest, "video/mp4", { touchMtime: true });
      return;
    } catch {
      CACHED_VIDEO_SET.delete(path.basename(dest));
    }
  }

  const ac = new AbortController();
  const onResClose = () => {
    if (!res.writableEnded) ac.abort();
  };
  res.on("close", onResClose);

  const upHeaders = { "User-Agent": "Mozilla/5.0" };
  if (req.headers.range) upHeaders.Range = req.headers.range;

  activeForegroundStreams += 1;
  let partPath = "";
  let ws = null;
  let expectedTotal = 0;
  let written = 0;
  let shouldCache = false;
  let failed = false;

  try {
    const up = await fetch(remoteUrl, {
      method: req.method === "HEAD" ? "HEAD" : "GET",
      headers: upHeaders,
      signal: ac.signal,
    });

    const outHeaders = {
      ...commonMediaHeaders,
      "Content-Type": up.headers.get("content-type") || "video/mp4",
      "Accept-Ranges": "bytes",
      "X-Cache": "MISS",
    };
    const cl = up.headers.get("content-length");
    const cr = up.headers.get("content-range");
    if (cl) outHeaders["Content-Length"] = cl;
    if (cr) outHeaders["Content-Range"] = cr;

    res.writeHead(up.status, outHeaders);
    if (req.method === "HEAD" || !up.body) {
      res.end();
      return;
    }

    // Decide single-pass tee caching when response covers full file from byte 0
    if (up.ok) {
      const crInfo = parseContentRange(cr);
      if (up.status === 200 && Number(cl) > 0 && Number(cl) <= 120 * 1024 * 1024) {
        shouldCache = true;
        expectedTotal = Number(cl);
      } else if (up.status === 206 && crInfo && crInfo.start === 0 && crInfo.end === crInfo.total - 1 && crInfo.total <= 120 * 1024 * 1024) {
        shouldCache = true;
        expectedTotal = crInfo.total;
      }
      if (shouldCache) {
        partPath = path.join(CACHE_DIR, `${path.basename(dest)}.part.${process.pid}.${crypto.randomBytes(4).toString("hex")}`);
        ws = fs.createWriteStream(partPath);
        ws.on("error", () => { failed = true; });
      }
    }

    const nodeStream = Readable.fromWeb(up.body);
    nodeStream.on("data", (chunk) => {
      written += chunk.length;
      if (ws && !failed) ws.write(chunk);
    });
    nodeStream.on("error", () => {
      failed = true;
      if (!res.writableEnded) res.destroy();
    });
    await new Promise((resolve) => {
      nodeStream.on("end", resolve);
      nodeStream.on("close", resolve);
      nodeStream.pipe(res);
    });

    if (ws) {
      await new Promise((resolve) => ws.end(resolve));
      ws = null;
      if (!failed && expectedTotal > 0 && written === expectedTotal && !ac.signal.aborted) {
        try {
          fs.renameSync(partPath, dest);
          CACHED_VIDEO_SET.add(path.basename(dest));
          CACHE_VER += 1;
          invalidateGalleryCache();
          enforceCacheLru();
        } catch {
          try { fs.unlinkSync(partPath); } catch {}
        }
      } else {
        try { fs.unlinkSync(partPath); } catch {}
      }
    } else if (!shouldCache && up.status === 206 && !ac.signal.aborted) {
      // Browser only asked for a partial Range; queue full download silently in bg.
      enqueuePrefetch(slug, remoteUrl, MAX_BG_PREFETCH_BYTES);
    }
  } catch (err) {
    failed = true;
    if (ws) { try { ws.destroy(); } catch {} }
    if (partPath) { try { fs.unlinkSync(partPath); } catch {} }
    if (!res.headersSent) {
      res.writeHead(502, { ...commonMediaHeaders, "Content-Type": "text/plain; charset=utf-8" });
      res.end("Upstream video fetch failed");
    } else if (!res.writableEnded) {
      res.destroy();
    }
  } finally {
    res.off("close", onResClose);
    activeForegroundStreams = Math.max(0, activeForegroundStreams - 1);
  }
}

const mediaServer = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    if (req.method === "OPTIONS") {
      res.writeHead(204, commonMediaHeaders);
      res.end();
      return;
    }
    if (reqUrl.pathname === "/inbox-thumb") {
      if (reqUrl.searchParams.get("token") !== MEDIA_TOKEN) {
        res.writeHead(403); res.end("Forbidden"); return;
      }
      const targetUrl = reqUrl.searchParams.get("u") || "";
      await handleInboxThumbProxy(req, res, targetUrl);
      return;
    }
    const parts = reqUrl.pathname.split("/").filter(Boolean);
    // Expected: ["m", MEDIA_TOKEN, "thumb"|"video", slug]
    if (parts.length !== 4 || parts[0] !== "m" || parts[1] !== MEDIA_TOKEN) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
      return;
    }
    const kind = parts[2];
    const slug = decodeURIComponent(parts[3]);
    const found = findRawBySlug(slug);
    if (!found) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Item not found");
      return;
    }
    const { raw, isCustom } = found;
    if (kind === "thumb") {
      const thumbPath = findThumbFile(slug, raw.localThumb, isCustom);
      if (!thumbPath) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Thumb not found");
        return;
      }
      const ext = path.extname(thumbPath).toLowerCase();
      const entry = getThumbCached(thumbPath, MIME_BY_EXT[ext] || "image/webp");
      if (!entry) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Thumb read error");
        return;
      }
      const headers = {
        ...commonMediaHeaders,
        "Content-Type": entry.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        ETag: entry.etag,
        "X-Cache": "L1-HIT",
      };
      if (req.headers["if-none-match"] === entry.etag) {
        res.writeHead(304, headers);
        res.end();
        return;
      }
      headers["Content-Length"] = String(entry.buf.byteLength);
      res.writeHead(200, headers);
      if (req.method === "HEAD") { res.end(); return; }
      res.end(entry.buf);
      return;
    }
    if (kind === "video") {
      const localVid = findLocalRemakeVideo(raw);
      if (localVid) {
        const ext = path.extname(localVid).toLowerCase();
        serveCachedFile(req, res, localVid, MIME_BY_EXT[ext] || "video/mp4", { touchMtime: false });
        return;
      }
      const remoteUrl = String(raw.resultUrl || "").trim();
      if (!/^https?:\/\//i.test(remoteUrl)) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("No remote video URL");
        return;
      }
      await handleVideoProxy(req, res, slug, remoteUrl);
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Unknown route");
  } catch {
    if (!res.headersSent) res.writeHead(500);
    if (!res.writableEnded) res.end();
  }
});

await new Promise((resolve) => mediaServer.listen(0, "127.0.0.1", resolve));
const mediaAddr = mediaServer.address();
MEDIA_ORIGIN = `http://127.0.0.1:${mediaAddr.port}`;
APP_META.ui.csp.resourceDomains = [
  MEDIA_ORIGIN,
  "https://img.museaigen.com",
  "https://juzi1234566.github.io",
  "https://video.twimg.com",
  "https://pbs.twimg.com",
];

// Clean shutdown of local media server
const closeMediaServer = () => {
  try { mediaServer.close(); } catch {}
};
process.on("SIGINT", () => { closeMediaServer(); process.exit(0); });
process.on("SIGTERM", () => { closeMediaServer(); process.exit(0); });
process.stdin.on("close", closeMediaServer);

// Warm up DNS + TLS + HTTP/2 connection pool to Muse CDN in background
fetch("https://img.museaigen.com/", { method: "HEAD", signal: AbortSignal.timeout(8000) }).catch(() => {});

const TOPIC_ZH = {
  "fashion-closeup-video": "时尚特写",
  "selfie-vlog-video": "自拍Vlog",
  "boyfriend-pov-video": "男友POV",
  "80s-90s-retro-video": "80/90年代怀旧",
  "cinematic-story-drama": "电影剧情短片",
  "transitions-outfit-change": "转场与换装",
  "documentary-landscapes": "纪实风景",
  "dance-choreography": "舞蹈编排",
  "ancient-chinese-aesthetics": "古风东方美学",
  untagged_other: "其他精选",
  "custom-video": "自建·视频灵感",
  "custom-image": "自建·图片风格",
  "custom-remake": "自建·爆款复刻",
  "custom-craft": "自建·创作方法",
};

const REF_RE = /((?<!无需)(?<!不需要)(?<!不用)(?<!无)参考图|首帧|大头照|三视图|输入图像|输入图片|@图片|first\s+frame|(?<!no\s)reference\s+image|input\s+image|identity\s+lock|我和30年后的自己|保留人物容貌|保持其相似度|图\s*1|图\s*2)/i;
const AGENT_NOTE_RE = /(生成后放大检查|验收逐项核对|交付说明|再交付)/i;

const REALISM_SCENES = [
  {
    id: "1a",
    group: "1.0 去塑料感",
    title: "白天咖啡馆侧窗自拍",
    tag: "自然光日常",
    text: "手机 iPhone 15 Pro 前置摄像头随手抓拍自拍，自然皮肤微纹理、轻微可见毛孔、眼下极淡暖红血色，几根随风散落的碎发。阴天清晨坐在安静咖啡馆木窗边，单手轻托下巴，眼神松弛微带淡漠地看向镜头，木桌上放着喝了一半的冰咖啡。不均匀的自然侧窗日光，柔和阴影掠过颧骨，带轻微手机传感器颗粒，原生未修图的社交媒体随手拍质感，零影棚布光，零磨皮 CG 感。",
  },
  {
    id: "1b",
    group: "1.0 去塑料感",
    title: "深夜室内暖光自拍",
    tag: "高互动氛围",
    text: "手机 iPhone 15 Pro 前置低光随手抓拍自拍，自然真实皮肤纹理与细微瑕疵，松散黑发与轻薄碎刘海。夜晚慵懒倚靠在微暗现代公寓的深色沙发上，平静地带着若有似无的淡笑看向镜头。单侧 3200K 暖黄台灯不均匀环境光照亮，暗部可见真实低光 CMOS 数字颗粒与轻微手持柔感，原生小红书随手拍质感，零 HDR 锐化，零泛油塑料皮。",
  },
  {
    id: "2a",
    group: "2.0 实景融合",
    title: "午后窗边咖啡馆（窗外过曝）",
    tag: "前景遮挡",
    text: "白天 iPhone 15 Pro 前置原图直出随手自拍，坐在明亮木框咖啡馆窗边的磨损木纹桌前。柔和侧向窗光打亮近侧脸颊与透光细碎发丝，远侧自然落入室内柔和阴影。窗外阳光下的街道与绿树因室内按人脸测光而自然微微过曝，真实手机大景深（不要假奶油虚化，身后环境仍柔和可辨）。画面底角露出一小截带冰块与冷凝水珠的透明塑料杯冰美式作为前景锚点。人物与背景统一细微手机传感器颗粒与黑位，零扁平美颜滤镜光。",
  },
  {
    id: "2b",
    group: "2.0 实景融合",
    title: "傍晚店门 / 深夜街角",
    tag: "双色温反色",
    text: "傍晚原图直出 28mm 手机街拍，站在灯光微暗的东亚街角咖啡馆玻璃窗外。室内暖琥珀色灯光柔和漫射并反色染到近侧脸颊、细碎发丝边缘和深色外套翻领上，背光侧自然承接傍晚微冷蓝灰街景环境光。身后玻璃反光、旧水泥台阶与渐暗街道轮廓依然柔和可辨。深色衣物边缘自然沉入夜色暗部，人物与环境统一低光 CMOS 数字颗粒与一致黑位，零抠图白轮廓边，零人工虚化发光圆斑。",
  },
  {
    id: "2c",
    group: "2.0 实景融合",
    title: "0.5x 高机位冷感街拍",
    tag: "清空杂乱背景",
    text: "高机位 0.5x 超广角手机俯拍抓拍，从头顶斜上方约 50° 向下拍摄。站在带颗粒感的深灰城市柏油路面上，干净但磨损的白色路面标线构成极简画布背景，彻底清空拥挤路人与畸形招牌文字。自然阴天开阔阴影日光保留衣服自然褶皱，真实超广角透视与路面粗粝质感，统一轻微手机颗粒，零影棚打光，零死黑压暗。",
  },
  {
    id: "2d",
    group: "2.0 实景融合",
    title: "居家卧室 / 亚麻沙发",
    tag: "日常毛边",
    text: "不刻意摆拍的 iPhone 前置随手自拍，傍晚微暗房间自然光下慵懒半靠在公寓沙发上带织物纹理的燕麦灰亚麻大枕头上。单侧柔和散射窗光在身后墙面与亚麻褶皱上投下自然浅影。头发按重力松散摊开在枕面，日常略带褶皱的纯棉白 T 恤领口，单耳戴一只白色无线耳机。真实有人居住的日常房间氛围，符合手机光学的大景深与室内轻微 CMOS 颗粒，零家具目录样板间感，零僵硬棚拍姿势。",
  },
];

const REALISM_PATCHES = [
  {
    id: "hard-sun",
    title: "午后斜射硬阳光阴影",
    fixes: "治廉价暖黄夕阳滤镜",
    deleteWords: "夕阳滤镜 / 暖黄滤镜 / 柔光箱 / 影棚光",
    text: "被一束利落清晰的午后斜射硬阳光切过近景脸部，在鼻梁、脸颊与锁骨上落下真实的发丝阴影与明暗硬边界，背光侧保留冷暖平衡的自然暗部，不要全脸罩廉价橙黄滤镜，不要柔光箱均匀补光。",
  },
  {
    id: "ccd-flash",
    title: "2000 年代复古 CCD 直闪夜拍",
    fixes: "治过度锐利夜间糖水片",
    deleteWords: "超锐利 / 8K / 影棚光 / 柔光箱",
    text: "使用 2000 年代初便携式老 CCD 数码相机开启机顶直闪夜拍，高光边缘略带真实过曝溢光与肤色微油光，主体身后迅速跌入暗部并留有轻微粗糙数字噪点，微微失焦与闪光直打质感，不要现代手机 HDR 提亮。",
  },
  {
    id: "high-wide",
    title: "0.5x 高机位俯拍广角街拍",
    fixes: "治僵硬摆拍与变形路人招牌",
    deleteWords: "繁华街道 / 背景虚化 / 正面对称摆拍",
    text: "采用 0.5x 超广角手机从头顶斜上方俯拍抓拍，利用真实近大远小的微广角透视和脚下深灰路面清空杂乱人群与扭曲文字招牌，人物动作松弛自然不僵硬看镜头。",
  },
  {
    id: "candid",
    title: "抓拍松弛感补丁",
    fixes: "治证件照式死盯镜头",
    deleteWords: "专业凝视镜头 / 完美摆姿 / 居中对称",
    text: "完全不摆拍的手机前置随手自拍，视线略微偏离镜头中心或随性斜瞥，肩颈放松微歪头，嘴角保留克制自然的非对称松弛感，像刚拍完准备发朋友圈的瞬间。",
  },
  {
    id: "night-spill",
    title: "夜景街头融光补丁",
    fixes: "治暗夜里贴着棚拍白脸",
    deleteWords: "影棚补光 / 面部提亮 / 纯净背景",
    text: "夜间户外 iPhone 前置自拍，整张脸仅受昏暗不均匀的路灯环境光照亮，路灯色温自然染到额头、颧骨与发丝边缘，背景建筑与暗部同步保留低光噪点，黑位与人物一致，不要凭空给脸打白色面光。",
  },
];

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return fallback;
  }
}

function parseRatioFallback(ratio) {
  const m = String(ratio || "").match(/^\s*(\d+(?:\.\d+)?)\s*[:xX/]\s*(\d+(?:\.\d+)?)\s*$/);
  if (m) {
    const rw = Number(m[1]);
    const rh = Number(m[2]);
    if (rw > 0 && rh > 0) {
      if (rw >= rh) return [1200, Math.max(300, Math.round((1200 * rh) / rw))];
      return [Math.max(300, Math.round((1200 * rw) / rh)), 1200];
    }
  }
  return [900, 1200];
}

function getImageSize(buf) {
  if (!buf || buf.length < 24) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf.toString("ascii", 12, 16) === "IHDR") {
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    if (w > 0 && h > 0) return [w, h];
  }
  // WebP
  if (buf.length >= 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X") {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      if (w > 0 && h > 0) return [w, h];
    } else if (chunk === "VP8L" && buf[20] === 0x2f) {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      const w = 1 + (((b1 & 0x3f) << 8) | b0);
      const h = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      if (w > 0 && h > 0) return [w, h];
    } else if (chunk === "VP8 " && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      const w = buf.readUInt16LE(26) & 0x3fff;
      const h = buf.readUInt16LE(28) & 0x3fff;
      if (w > 0 && h > 0) return [w, h];
    }
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    const sof = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    while (i < buf.length) {
      while (i < buf.length && buf[i] !== 0xff) i++;
      while (i < buf.length && buf[i] === 0xff) i++;
      if (i >= buf.length) break;
      const marker = buf[i++];
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (i + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(i);
      if (segLen < 2 || i + segLen > buf.length) break;
      if (sof.has(marker) && segLen >= 7) {
        const h = buf.readUInt16BE(i + 3);
        const w = buf.readUInt16BE(i + 5);
        if (w > 0 && h > 0) return [w, h];
      }
      i += segLen;
    }
  }
  return null;
}

function findThumbFile(slug, localThumb, isCustom) {
  if (localThumb) {
    const p = path.join(THUMBS_DIR, path.basename(localThumb));
    if (fs.existsSync(p)) return p;
  }
  const prefixes = isCustom ? [`custom_${slug}`, slug] : [slug];
  for (const pre of prefixes) {
    for (const ext of [".webp", ".jpg", ".png"]) {
      const p = path.join(THUMBS_DIR, `${pre}${ext}`);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

function thumbToDataUri(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return "";
  try {
    const stat = fs.statSync(filePath);
    if (stat.size > 800 * 1024) return "";
    const ext = path.extname(filePath).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
  } catch {
    return "";
  }
}

function loadLibrary() {
  const museSig = getFileSig(PROMPTS_JSON);
  const customSig = getFileSig(CUSTOM_JSON);
  if (
    LIB_CACHE.museData &&
    LIB_CACHE.customData &&
    LIB_CACHE.museSig === museSig &&
    LIB_CACHE.customSig === customSig
  ) {
    return LIB_CACHE;
  }

  const museData = readJsonSafe(PROMPTS_JSON, { generatedAt: "", topics: [], prompts: [] });
  const customData = readJsonSafe(CUSTOM_JSON, { updatedAt: "", topics: [], prompts: [] });
  const topicMeta = new Map();
  const bySlug = new Map();

  for (const t of customData.topics || []) {
    if (t?.slug) {
      topicMeta.set(t.slug, { name: t.nameZh || t.titleZh || TOPIC_ZH[t.slug] || t.slug, source: "custom" });
    }
  }
  for (const t of museData.topics || []) {
    if (t?.slug) {
      topicMeta.set(t.slug, { name: t.titleZh || t.nameZh || TOPIC_ZH[t.slug] || t.slug, source: "muse" });
    }
  }
  for (const [slug, name] of Object.entries(TOPIC_ZH)) {
    if (!topicMeta.has(slug)) {
      topicMeta.set(slug, { name, source: slug.startsWith("custom-") ? "custom" : "muse" });
    }
  }

  // Register custom first so custom entries take precedence on slug collision
  for (const x of customData.prompts || []) {
    if (x?.slug) bySlug.set(String(x.slug), { raw: x, source: "custom" });
  }
  for (const x of museData.prompts || []) {
    if (x?.slug && !bySlug.has(String(x.slug))) {
      bySlug.set(String(x.slug), { raw: x, source: "muse" });
    }
  }

  LIB_CACHE.museSig = museSig;
  LIB_CACHE.customSig = customSig;
  LIB_CACHE.museData = museData;
  LIB_CACHE.customData = customData;
  LIB_CACHE.topicMeta = topicMeta;
  LIB_CACHE.bySlug = bySlug;
  LIB_CACHE.galleryIndex = null;
  LIB_CACHE.galleryCacheVer = -1;
  return LIB_CACHE;
}

function buildCompactItem(raw, source, topicMeta) {
  const isCustom = source === "custom";
  const slug = String(raw.slug || "");
  const kind = raw.kind || "video";
  const defaultTopic = kind === "image" ? "custom-image" : kind === "remake" ? "custom-remake" : kind === "guide" ? "custom-craft" : "custom-video";
  const tslug = raw.topicSlug || (isCustom ? defaultTopic : "untagged_other");
  if (!topicMeta.has(tslug)) {
    topicMeta.set(tslug, { name: TOPIC_ZH[tslug] || tslug, source });
  }
  const pzh = String(raw.promptZh || "").trim();
  const pen = String(raw.promptEn || "").trim();
  const needsRef = "needsRef" in raw ? Boolean(raw.needsRef) : REF_RE.test(`${pzh}\n${pen}`);
  const hasAgentNote = AGENT_NOTE_RE.test(pzh);

  const thumbPath = findThumbFile(slug, raw.localThumb, isCustom);
  let [w, h] = parseRatioFallback(raw.ratio);
  let thumbVer = 0;
  if (thumbPath) {
    const sz = readImageSizeFast(thumbPath);
    if (sz) [w, h] = sz;
    const dimHit = THUMB_DIM_CACHE.get(thumbPath);
    thumbVer = dimHit?.mtimeMs || 0;
  }

  const remoteThumbUrl = raw.coverUrl || "";
  const thumbUrl = thumbPath
    ? `${MEDIA_ORIGIN}/m/${MEDIA_TOKEN}/thumb/${encodeURIComponent(slug)}${thumbVer ? `?v=${thumbVer}` : ""}`
    : remoteThumbUrl;

  const remoteMediaUrl = String(raw.resultUrl || "").trim();
  const isHttpMedia = /^https?:\/\//i.test(remoteMediaUrl);
  const localVideoPath = findLocalRemakeVideo(raw);
  const hasLocalVideo = Boolean(localVideoPath);
  const isVideoPlayable = (kind === "video" || kind === "remake") && (hasLocalVideo || isHttpMedia);
  const mediaUrl = isVideoPlayable
    ? `${MEDIA_ORIGIN}/m/${MEDIA_TOKEN}/video/${encodeURIComponent(slug)}`
    : remoteMediaUrl;
  const cached = hasLocalVideo || (kind === "video" && isHttpMedia && CACHED_VIDEO_SET.has(path.basename(cacheFilePath(slug, remoteMediaUrl))));
  const remakeStatus = kind === "remake" ? (raw.remakeStatus || (pzh ? "done" : "todo")) : "";

  return {
    slug,
    title: raw.titleZh || raw.titleEn || slug,
    titleEn: raw.titleEn || "",
    kind,
    source,
    topic: tslug,
    topicZh: topicMeta.get(tslug).name,
    ratio: raw.ratio || "",
    model: raw.modelName || "",
    tags: Array.isArray(raw.tagsZh) ? raw.tagsZh : [],
    len: pzh.length,
    needsRef,
    hasAgentNote,
    w,
    h,
    thumbUrl,
    remoteThumbUrl,
    mediaUrl,
    remoteMediaUrl,
    hasLocalVideo,
    localVideoPath,
    remakeStatus,
    cached,
    notes: String(raw.notes || "").trim(),
  };
}

function getGalleryIndex() {
  const lib = loadLibrary();
  if (lib.galleryIndex && lib.galleryCacheVer === CACHE_VER) {
    return { ...lib.galleryIndex, cacheStats: getCacheStats() };
  }
  const { museData, customData, topicMeta } = lib;
  const items = [];
  const topicCounts = new Map();
  let videos = 0;
  let images = 0;
  let remakes = 0;
  let remakesTodo = 0;
  let remakesDone = 0;
  let guides = 0;

  const pushItem = (raw, source) => {
    if (!raw?.slug) return;
    const it = buildCompactItem(raw, source, topicMeta);
    items.push(it);
    topicCounts.set(it.topic, (topicCounts.get(it.topic) || 0) + 1);
    if (it.kind === "video") videos += 1;
    else if (it.kind === "image") images += 1;
    else if (it.kind === "remake") {
      remakes += 1;
      if (it.remakeStatus === "done") remakesDone += 1;
      else remakesTodo += 1;
    } else if (it.kind === "guide") guides += 1;
  };

  for (const x of customData.prompts || []) pushItem(x, "custom");
  for (const x of museData.prompts || []) pushItem(x, "muse");

  const customTopics = [];
  const museTopics = [];
  for (const [slug, info] of topicMeta.entries()) {
    const count = topicCounts.get(slug) || 0;
    const entry = { slug, name: info.name, count, source: info.source };
    if (info.source === "custom") customTopics.push(entry);
    else if (count > 0) museTopics.push(entry);
  }
  museTopics.sort((a, b) => b.count - a.count);

  const museDate = String(museData.generatedAt || "");
  const customDate = String(customData.updatedAt || "");
  const updatedAt = museDate >= customDate ? museDate : customDate;

  const built = {
    updatedAt,
    siteUrl: SITE_URL,
    total: items.length,
    museCount: (museData.prompts || []).length,
    customCount: (customData.prompts || []).length,
    videos,
    images,
    remakes,
    remakesTodo,
    remakesDone,
    guides,
    topics: [...customTopics, ...museTopics],
    items,
  };
  lib.galleryIndex = built;
  lib.galleryCacheVer = CACHE_VER;
  return { ...built, cacheStats: getCacheStats() };
}

function getPromptDetail(slug) {
  const { bySlug, topicMeta } = loadLibrary();
  const hit = bySlug.get(slug);
  if (!hit) return null;
  const { raw, source } = hit;
  const compact = buildCompactItem(raw, source, topicMeta);
  return {
    ...compact,
    promptZh: String(raw.promptZh || "").trim(),
    promptEn: String(raw.promptEn || "").trim(),
    urlZh: String(raw.urlZh || raw.urlEn || "").trim(),
    sourceUrl: String(raw.sourceUrl || "").trim(),
    updatedAt: String(raw.updatedAt || "").trim(),
  };
}

function getStudioMeta(pluginUpdateOverride = null) {
  const pluginJson = readJsonSafe(path.join(PLUGIN_ROOT, "plugin.json"), {});
  const { museData, customData } = loadLibrary();
  const museCount = (museData.prompts || []).length;
  const customCount = (customData.prompts || []).length;
  const { extras, hasWechatClip } = discoverExtraSkills();
  const publishLayer = extras.length > 0 ? "⑤ 发布层" : "④ 发布层";
  const skills = [
    {
      id: "muse-prompts",
      layer: "① 样片库",
      name: "AI 灵感画廊（muse-prompts）",
      summary: `Muse 精选 ${museCount} 条 + 自建灵感 ${customCount} 条，真实宽高比瀑布流、直连播片与短口令改写。`,
      skillPath: path.join(MUSE_SKILL_DIR, "SKILL.md"),
    },
    {
      id: "realistic-portrait-craft",
      layer: "② 手艺层",
      name: "写实人像 1.0+2.0（realistic-portrait-craft）",
      summary: "去塑料感、基准锚点锁脸、24mm 手机大景深、环境光反色、统一 CMOS 噪点与 5 项废片诊断。",
      skillPath: path.join(REALISM_SKILL_DIR, "SKILL.md"),
    },
    {
      id: "midjourney-v9",
      layer: "③ 工具层",
      name: "Midjourney V9（midjourney-v9）",
      summary: "顶部 5 槽位权力分配、提示词减法、局部编辑/换风/扩图/4K 与原生图生视频避坑。",
      skillPath: path.join(MJ_SKILL_DIR, "SKILL.md"),
    },
    ...extras,
    {
      id: "multi-platform-publish",
      layer: publishLayer,
      name: "多平台包装与发布（multi-platform-publish）",
      summary: "自动裁切 6 平台封面与安全区预览图、差异化标题简介标签、ChatCut 免费辅助上传（默认停在发布前）与复盘。",
      skillPath: path.join(PUBLISH_SKILL_DIR, "SKILL.md"),
    },
  ];
  const publishSpecs = PUBLISH_SPECS.map((sp) =>
    sp.platform === "微信公众号" && hasWechatClip
      ? { ...sp, channel: "已装写作技能的 wechat_clip.py（⌘V 一键带图）" }
      : sp,
  );
  return {
    pluginName: pluginJson.displayName || "AI 创作套件",
    version: pluginJson.version || "2.1.0",
    siteUrl: SITE_URL,
    repoUrl: ORIGIN_REPO_URL,
    museCount,
    customCount,
    totalCount: museCount + customCount,
    inboxConfigured: readInboxConfig().configured,
    pluginUpdate: pluginUpdateOverride || pluginUpdateState,
    skills,
    realismScenes: REALISM_SCENES,
    realismPatches: REALISM_PATCHES,
    publishSpecs,
  };
}

const INBOX_CONFIG_PATH = path.join(os.homedir(), ".config", "ai-creator-kit", "inbox.json");
const LOCAL_INBOX_PATH = path.join(os.homedir(), ".cache", "ai-creator-kit", "local-inbox.json");
const INBOX_WORKER_PY = path.join(os.homedir(), ".local", "share", "ai-creator-kit-sync", "inbox_worker.py");

function readInboxConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(INBOX_CONFIG_PATH, "utf-8"));
    const workerUrl = String(raw?.workerUrl || "").trim().replace(/\/+$/, "");
    const token = String(raw?.token || "").trim();
    if (workerUrl && token && /^https:\/\//i.test(workerUrl)) {
      return { configured: true, workerUrl, token };
    }
  } catch {}
  return { configured: false, workerUrl: "", token: "" };
}

function writeInboxConfig(workerUrl, token) {
  const cleanUrl = String(workerUrl || "").trim().replace(/\/+$/, "");
  const cleanTok = String(token || "").trim();
  if (!/^https:\/\//i.test(cleanUrl)) throw new Error("Worker 地址必须以 https:// 开头");
  if (!cleanTok) throw new Error("访问口令不能为空");
  fs.mkdirSync(path.dirname(INBOX_CONFIG_PATH), { recursive: true, mode: 0o700 });
  fs.writeFileSync(
    INBOX_CONFIG_PATH,
    JSON.stringify({ workerUrl: cleanUrl, token: cleanTok, enableAiSummary: true, dailyAiLimit: 20 }, null, 2) + "\n",
    { encoding: "utf-8", mode: 0o600 },
  );
  try { fs.chmodSync(INBOX_CONFIG_PATH, 0o600); } catch {}
  return { configured: true, workerUrl: cleanUrl, token: cleanTok };
}

function isBlockedThumbHost(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  if (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) return true;
  return false;
}

function wrapInboxThumbUrl(rawThumb) {
  const u = String(rawThumb || "").trim();
  if (!/^https:\/\//i.test(u)) return "";
  return `${MEDIA_ORIGIN}/inbox-thumb?token=${MEDIA_TOKEN}&u=${encodeURIComponent(u)}`;
}

async function handleInboxThumbProxy(req, res, targetUrlStr) {
  let parsed;
  try { parsed = new URL(targetUrlStr); } catch {
    res.writeHead(400); res.end("Bad URL"); return;
  }
  if (parsed.protocol !== "https:" || isBlockedThumbHost(parsed.hostname)) {
    res.writeHead(403); res.end("Forbidden URL"); return;
  }
  const cacheKey = parsed.toString();
  const cached = INBOX_THUMB_CACHE.get(cacheKey);
  if (cached) {
    INBOX_THUMB_CACHE.delete(cacheKey);
    INBOX_THUMB_CACHE.set(cacheKey, cached);
    res.writeHead(200, {
      "Content-Type": cached.contentType,
      "Content-Length": String(cached.buf.byteLength),
      "Cache-Control": "public, max-age=86400",
      "X-Cache": "L1-HIT",
      ...commonMediaHeaders,
    });
    if (req.method === "HEAD") { res.end(); return; }
    res.end(cached.buf);
    return;
  }
  const upstream = await fetch(cacheKey, {
    headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0 Safari/537.36" },
    redirect: "follow",
    signal: AbortSignal.timeout(10000),
  });
  if (!upstream.ok) {
    res.writeHead(upstream.status); res.end(); return;
  }
  const finalHost = (() => { try { return new URL(upstream.url).hostname; } catch { return ""; } })();
  if (finalHost && isBlockedThumbHost(finalHost)) {
    res.writeHead(403); res.end("Forbidden redirect"); return;
  }
  const ct = upstream.headers.get("content-type") || "image/jpeg";
  if (!ct.toLowerCase().startsWith("image/")) {
    res.writeHead(415); res.end("Not an image"); return;
  }
  const ab = await upstream.arrayBuffer();
  if (ab.byteLength > 10 * 1024 * 1024) {
    res.writeHead(413); res.end("Image too large"); return;
  }
  const buf = Buffer.from(ab);
  if (buf.byteLength <= 4 * 1024 * 1024) {
    const counter = { bytes: inboxThumbBytes };
    cacheLruSet(INBOX_THUMB_CACHE, cacheKey, { buf, contentType: ct }, buf.byteLength, INBOX_THUMB_MAX_ITEMS, INBOX_THUMB_MAX_BYTES, counter);
    inboxThumbBytes = counter.bytes;
  }
  res.writeHead(200, {
    "Content-Type": ct,
    "Content-Length": String(buf.byteLength),
    "Cache-Control": "public, max-age=86400",
    "X-Cache": "MISS",
    ...commonMediaHeaders,
  });
  if (req.method === "HEAD") { res.end(); return; }
  res.end(buf);
}

function readLocalInbox() {
  try {
    const arr = JSON.parse(fs.readFileSync(LOCAL_INBOX_PATH, "utf-8"));
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeLocalInbox(items) {
  fs.mkdirSync(path.dirname(LOCAL_INBOX_PATH), { recursive: true });
  fs.writeFileSync(LOCAL_INBOX_PATH, JSON.stringify(items.slice(0, 300), null, 2) + "\n", "utf-8");
}

function computeInboxCounts(items) {
  const counts = { pending: 0, ready: 0, approved: 0, rejected: 0, unread: 0 };
  for (const it of items) {
    if (counts[it.status] !== undefined) counts[it.status] += 1;
  }
  counts.unread = counts.pending + counts.ready;
  return counts;
}

function extractFirstUrl(text) {
  const m = String(text || "").match(/https?:\/\/[^\s"'<>，。；、）】]+/i);
  return m ? m[0].replace(/[.,;!?)）\]】]+$/, "") : "";
}

function detectPlatform(urlStr, rawText = "") {
  const u = (urlStr || "").toLowerCase();
  const r = (rawText || "").toLowerCase();
  if (u.includes("x.com/") || u.includes("twitter.com/")) return "x";
  if (u.includes("douyin.com") || u.includes("iesdouyin.com") || r.includes("抖音")) return "douyin";
  if (u.includes("xiaohongshu.com") || u.includes("xhslink.com") || r.includes("小红书")) return "xiaohongshu";
  if (u.includes("bilibili.com") || u.includes("b23.tv")) return "bilibili";
  return "web";
}

function cleanDouyinShare(text) {
  return String(text || "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/^\d+\.\d+\s*复制打开抖音[，,]?看看/i, "")
    .replace(/打开抖音.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function enrichXLocal(urlStr) {
  const m = urlStr.match(/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)/i);
  if (!m) return null;
  const [, user, id] = m;
  const r = await fetch(`https://api.fxtwitter.com/${user}/status/${id}`, {
    headers: { "User-Agent": "ai-creator-kit/1.4" },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) return null;
  const tw = (await r.json())?.tweet;
  if (!tw) return null;
  const fv = (tw.media?.videos || [])[0];
  const fp = (tw.media?.photos || [])[0];
  const text = String(tw.text || "").trim();
  const firstLine = text.split(/\r?\n/).find((l) => l.trim()) || text;
  const w = fv?.width || fp?.width;
  const h = fv?.height || fp?.height;
  let ratio = "";
  if (w && h) {
    const rv = w / h;
    ratio = rv > 1.55 ? "16:9" : rv > 1.15 ? "4:3" : rv < 0.68 ? "9:16" : rv < 0.88 ? "3:4" : "1:1";
  }
  return {
    author: tw.author?.name ? `${tw.author.name} (@${tw.author.screen_name || user})` : `@${user}`,
    title: firstLine.trim().slice(0, 48) || `@${tw.author?.screen_name || user} 的 X 帖子`,
    rawContent: text,
    notes: text.slice(0, 360),
    kind: fv ? "video" : fp ? "image" : "guide",
    ratio,
    thumbUrl: fv?.thumbnail_url || fp?.url || "",
    mediaUrl: fv?.url || fp?.url || "",
    status: "ready",
    enrichedBy: "local-fxtwitter",
    enrichedAt: new Date().toISOString(),
  };
}

async function enrichWebLocal(urlStr) {
  try {
    const r = await fetch(urlStr, {
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
        "Accept-Language": "zh-CN,zh;q=0.9",
      },
      signal: AbortSignal.timeout(8000),
    });
    const resolvedUrl = r.url || urlStr;
    const ct = (r.headers.get("content-type") || "").toLowerCase();
    if (!ct.includes("html")) return { resolvedUrl };
    const htmlText = (await r.text()).slice(0, 120000);
    const pick = (k) => {
      const re = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${k}["']`, "i");
      const m = htmlText.match(re);
      return m ? (m[1] || m[2] || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim() : "";
    };
    const ogTitle = pick("og:title");
    const ogDesc = pick("og:description");
    const ogImg = pick("og:image");
    const tagT = (htmlText.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || "";
    const title = (ogTitle || tagT).trim().slice(0, 64);
    return {
      resolvedUrl,
      title: title || undefined,
      rawContent: ogDesc || undefined,
      notes: ogDesc ? ogDesc.slice(0, 360) : undefined,
      thumbUrl: /^https:\/\//i.test(ogImg) ? ogImg : undefined,
      status: ogTitle ? "ready" : "pending",
      enrichedBy: ogTitle ? "local-og" : undefined,
      enrichedAt: ogTitle ? new Date().toISOString() : undefined,
    };
  } catch {
    return null;
  }
}

async function inboxWorkerFetch(cfg, method, route, body = null) {
  const headers = { Authorization: `Bearer ${cfg.token}` };
  let payload;
  if (body !== null) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const r = await fetch(`${cfg.workerUrl}${route}`, {
    method,
    headers,
    body: payload,
    signal: AbortSignal.timeout(15000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.ok === false) {
    throw new Error(d.error || `HTTP ${r.status}`);
  }
  return d;
}

function decorateInboxItem(it) {
  return {
    ...it,
    thumbProxyUrl: it.thumbUrl ? wrapInboxThumbUrl(it.thumbUrl) : "",
  };
}

async function getInboxState(statusFilter = "unread", limit = 60) {
  const cfg = readInboxConfig();
  if (cfg.configured) {
    const res = await inboxWorkerFetch(cfg, "GET", `/api/items?status=${encodeURIComponent(statusFilter)}&limit=${limit}`);
    return {
      mode: "cloud",
      configured: true,
      workerUrl: cfg.workerUrl,
      counts: res.counts || { pending: 0, ready: 0, approved: 0, rejected: 0, unread: 0 },
      items: (res.items || []).map(decorateInboxItem),
    };
  }
  const all = readLocalInbox();
  const counts = computeInboxCounts(all);
  let filtered = all;
  if (statusFilter === "unread") filtered = all.filter((x) => x.status === "pending" || x.status === "ready");
  else if (statusFilter !== "all") filtered = all.filter((x) => x.status === statusFilter);
  return {
    mode: "local",
    configured: false,
    workerUrl: "",
    counts,
    items: filtered.slice(0, limit).map(decorateInboxItem),
  };
}

const server = new McpServer({
  name: "ai-creator-kit-studio",
  version: "2.0.0",
});

server.registerResource(
  "creator-studio-ui",
  APP_URI,
  {
    title: "AI 创作套件工作台",
    description: "Apple / ChatGPT 风格自适应浅/深双主题 AI 创作工作台",
    mimeType: APP_MIME,
    _meta: APP_META,
  },
  async () => {
    const sig = getFileSig(HTML_PATH);
    if (HTML_CACHE.sig !== sig || !HTML_CACHE.html) {
      HTML_CACHE.html = fs.readFileSync(HTML_PATH, "utf-8");
      HTML_CACHE.sig = sig;
    }
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME,
          text: HTML_CACHE.html,
          _meta: APP_META,
        },
      ],
    };
  },
);

server.registerTool(
  "open_creator_studio",
  {
    title: "AI 创作套件",
    description: "打开「AI 创作套件」可视化工作台（灵感画廊直播视频、收集箱、创作工坊、自建录入与一键发布）。",
    inputSchema: {
      tab: z.enum(["gallery", "inbox", "craft", "realism", "mj", "publish", "manage"]).optional().describe("初始标签页（兼容旧版 realism/mj/publish）"),
      query: z.string().optional().describe("初始搜索词"),
      slug: z.string().optional().describe("打开后直接预览的灵感 slug"),
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "AI 创作套件", hideFloatingComposer: true },
          { type: "global", title: "AI 创作套件" },
        ],
      },
    },
  },
  async (args = {}) => {
    const { museData, customData } = loadLibrary();
    const museCount = (museData.prompts || []).length;
    const customCount = (customData.prompts || []).length;
    const payload = {
      tab: args.tab || "gallery",
      query: args.query || "",
      slug: args.slug || "",
      siteUrl: SITE_URL,
      museCount,
      customCount,
      totalCount: museCount + customCount,
    };
    return {
      content: [
        {
          type: "text",
          text: `已打开「AI 创作套件」工作台（共 ${payload.totalCount} 条：Muse ${museCount} 条 + 自建 ${customCount} 条；默认标签页：${payload.tab}）。`,
        },
      ],
      structuredContent: payload,
    };
  },
);

server.registerTool(
  "app_get_gallery_index",
  {
    title: "Get gallery index (app only)",
    description: "Returns compact gallery metadata without full prompt bodies.",
    inputSchema: {},
    _meta: { ui: { visibility: ["app"] } },
  },
  async () => {
    const index = getGalleryIndex();
    return {
      content: [{ type: "text", text: `Loaded ${index.total} gallery items.` }],
      structuredContent: index,
    };
  },
);

server.registerTool(
  "app_get_prompt_detail",
  {
    title: "Get prompt detail (app only)",
    description: "Returns full Chinese/English prompt text, notes, and source URLs for one slug.",
    inputSchema: {
      slug: z.string().min(1),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ slug }) => {
    const detail = getPromptDetail(slug);
    if (!detail) {
      return {
        isError: true,
        content: [{ type: "text", text: `未找到灵感 slug: ${slug}` }],
      };
    }
    return {
      content: [{ type: "text", text: detail.title }],
      structuredContent: detail,
    };
  },
);

server.registerTool(
  "app_get_studio_meta",
  {
    title: "Get studio metadata (app only)",
    description: "Returns plugin metadata, bundled skill paths, and structured realism craft templates.",
    inputSchema: {},
    _meta: { ui: { visibility: ["app"] } },
  },
  async () => {
    const updateState = await resolveEffectiveUpdateState();
    const meta = getStudioMeta(updateState);
    return {
      content: [{ type: "text", text: `${meta.pluginName} v${meta.version}` }],
      structuredContent: meta,
    };
  },
);

server.registerTool(
  "app_add_custom_item",
  {
    title: "Add custom inspiration (app only)",
    description: "Adds or updates a custom inspiration entry and rebuilds local gallery.html.",
    inputSchema: {
      slug: z.string().regex(/^[a-zA-Z0-9_-]+$/),
      title: z.string().min(1),
      kind: z.enum(["video", "image", "remake", "guide"]),
      ratio: z.string().optional(),
      model: z.string().optional(),
      tags: z.string().optional(),
      promptZh: z.string().optional(),
      notes: z.string().optional(),
      mediaUrl: z.string().optional(),
      sourceUrl: z.string().optional(),
      localVideo: z.string().optional(),
      remakeStatus: z.enum(["todo", "done"]).optional(),
      needsRef: z.boolean().optional(),
      update: z.boolean().optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async (args) => {
    const cmdArgs = [
      ADD_CUSTOM_PY,
      "--slug", args.slug.trim(),
      "--title", args.title.trim(),
      "--kind", args.kind,
    ];
    if (args.ratio) cmdArgs.push("--ratio", args.ratio.trim());
    if (args.model) cmdArgs.push("--model", args.model.trim());
    if (args.tags) cmdArgs.push("--tags", args.tags.trim());
    if (args.promptZh) cmdArgs.push("--prompt-zh", args.promptZh.trim());
    if (args.notes) cmdArgs.push("--notes", args.notes.trim());
    if (args.mediaUrl) cmdArgs.push("--media-url", args.mediaUrl.trim());
    if (args.sourceUrl) cmdArgs.push("--source-url", args.sourceUrl.trim());
    if (args.localVideo) cmdArgs.push("--local-video", args.localVideo.trim());
    if (args.remakeStatus) cmdArgs.push("--remake-status", args.remakeStatus);
    if (typeof args.needsRef === "boolean") cmdArgs.push("--needs-ref", args.needsRef ? "true" : "false");
    if (args.update) cmdArgs.push("--update");

    try {
      const { stdout, stderr } = await execFileAsync("python3", cmdArgs, { timeout: 60000 });
      invalidateGalleryCache();
      const meta = getStudioMeta();
      return {
        content: [{ type: "text", text: (stdout || "已保存自建灵感").trim() }],
        structuredContent: {
          ok: true,
          slug: args.slug.trim(),
          log: [stdout, stderr].filter(Boolean).join("\n").trim(),
          customCount: meta.customCount,
          totalCount: meta.totalCount,
        },
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: `保存失败：${err.stderr || err.message}` }],
      };
    }
  },
);

server.registerTool(
  "app_publish_gallery",
  {
    title: "Publish gallery to GitHub Pages (app only)",
    description: "Rebuilds or syncs upstream Muse prompts and pushes to GitHub Pages.",
    inputSchema: {
      syncUpstream: z.boolean().optional(),
      message: z.string().optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ syncUpstream = false, message } = {}) => {
    const repoDir = resolvePagesRepoDir();
    const hasPagesRepo = Boolean(repoDir && fs.existsSync(repoDir));
    const cmdArgs = hasPagesRepo
      ? [
          DEPLOY_PY,
          "--repo-dir",
          repoDir,
          syncUpstream ? "--sync" : "--rebuild",
          "--message",
          (message && message.trim()) || (syncUpstream ? "同步 Muse 提示词库" : "更新 AI 灵感画廊"),
        ]
      : (syncUpstream ? [SYNC_PY] : [SYNC_PY, "--rebuild-only"]);
    try {
      const { stdout, stderr } = await execFileAsync("python3", cmdArgs, { timeout: 120000 });
      invalidateGalleryCache();
      const index = getGalleryIndex();
      return {
        content: [
          {
            type: "text",
            text: hasPagesRepo
              ? `发布成功：${SITE_URL}`
              : "已更新本地画廊（未配置 AI_GALLERY_REPO_DIR，如需推送到自己的 GitHub Pages 请设置该环境变量）。",
          },
        ],
        structuredContent: {
          ok: true,
          siteUrl: SITE_URL,
          publishedRemote: hasPagesRepo,
          log: [stdout, stderr].filter(Boolean).join("\n").trim(),
          totalCount: index.total,
          customCount: index.customCount,
        },
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: `发布失败：${err.stderr || err.message}` }],
      };
    }
  },
);

server.registerTool(
  "app_check_plugin_update",
  {
    title: "Check and pull plugin updates from GitHub (app only)",
    description: "Safely checks juzi1234566/ai-creator-kit and runs git pull --ff-only when tracked files are clean.",
    inputSchema: {
      force: z.boolean().optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ force = true } = {}) => {
    const res = await checkAndPullPluginUpdate({ force, pluginRoot: PLUGIN_ROOT });
    pluginUpdateState = res;
    if (res.status === "updated") {
      invalidateGalleryCache();
    }
    const effective = await resolveEffectiveUpdateState();
    return {
      isError: !effective.ok && effective.status === "error",
      content: [{ type: "text", text: effective.summary }],
      structuredContent: effective,
    };
  },
);

server.registerTool(
  "app_prefetch_videos",
  {
    title: "Prefetch videos into local SSD cache (app only)",
    description: "Queues video slugs for silent single-concurrency background caching.",
    inputSchema: {
      slugs: z.array(z.string()).max(30),
      maxMb: z.number().min(1).max(120).optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ slugs = [], maxMb = 20 }) => {
    const maxBytes = maxMb * 1024 * 1024;
    let queued = 0;
    for (const s of slugs) {
      const found = findRawBySlug(s);
      if (!found || found.raw.kind !== "video") continue;
      const remoteUrl = String(found.raw.resultUrl || "").trim();
      if (enqueuePrefetch(s, remoteUrl, maxBytes)) queued += 1;
    }
    const stats = getCacheStats();
    return {
      content: [{ type: "text", text: `已排队 ${queued} 条视频后台缓存。` }],
      structuredContent: { ok: true, queued, ...stats },
    };
  },
);

server.registerTool(
  "app_get_cache_stats",
  {
    title: "Get local video cache stats (app only)",
    description: "Returns SSD video cache usage and queue state.",
    inputSchema: {},
    _meta: { ui: { visibility: ["app"] } },
  },
  async () => {
    const stats = getCacheStats();
    return {
      content: [{ type: "text", text: `本机已缓存 ${stats.cachedCount} 条（${stats.totalMb} MB）。` }],
      structuredContent: stats,
    };
  },
);

server.registerTool(
  "app_clear_video_cache",
  {
    title: "Clear local video cache (app only)",
    description: "Removes cached MP4 and partial files from local SSD cache directory.",
    inputSchema: {},
    _meta: { ui: { visibility: ["app"] } },
  },
  async () => {
    let removed = 0;
    let freedBytes = 0;
    prefetchQueue.length = 0;
    try {
      for (const f of fs.readdirSync(CACHE_DIR)) {
        if (!f.endsWith(".mp4") && !f.includes(".part.")) continue;
        const full = path.join(CACHE_DIR, f);
        try {
          const st = fs.statSync(full);
          fs.unlinkSync(full);
          removed += 1;
          freedBytes += st.size;
        } catch {}
      }
    } catch {}
    CACHED_VIDEO_SET.clear();
    CACHE_VER += 1;
    invalidateGalleryCache();
    const stats = getCacheStats();
    return {
      content: [{ type: "text", text: `已清理 ${removed} 个缓存文件，释放 ${Math.round((freedBytes / 1048576) * 10) / 10} MB。` }],
      structuredContent: { ok: true, removed, freedMb: Math.round((freedBytes / 1048576) * 10) / 10, ...stats },
    };
  },
);

server.registerTool(
  "app_get_inbox",
  {
    title: "Get inspiration inbox items (app only)",
    description: "Lists pending, ready, approved, or rejected items from Cloudflare Worker or local inbox.",
    inputSchema: {
      status: z.enum(["unread", "pending", "ready", "approved", "rejected", "all"]).optional(),
      limit: z.number().min(1).max(200).optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ status = "unread", limit = 60 } = {}) => {
    try {
      const data = await getInboxState(status, limit);
      return {
        content: [{ type: "text", text: `收集箱共有 ${data.counts.unread} 条待审灵感。` }],
        structuredContent: { ok: true, ...data },
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: `读取收集箱失败：${err.message}` }],
      };
    }
  },
);

server.registerTool(
  "app_capture_link",
  {
    title: "Capture link or share text into inbox (app only)",
    description: "Adds an X/Douyin/XHS/web link or share caption into the inspiration inbox.",
    inputSchema: {
      rawText: z.string().min(1),
      note: z.string().optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ rawText, note = "" }) => {
    const cleanRaw = rawText.trim();
    const cleanNote = note.trim();
    try {
      const cfg = readInboxConfig();
      if (cfg.configured) {
        const res = await inboxWorkerFetch(cfg, "POST", "/api/capture", { rawText: cleanRaw, note: cleanNote, device: "desktop-studio" });
        return {
          content: [{ type: "text", text: res.deduped ? "已在收集箱里，已更新备注。" : "已收进云端收集箱。" }],
          structuredContent: { ok: true, deduped: Boolean(res.deduped), item: decorateInboxItem(res.item || {}) },
        };
      }
      const extracted = extractFirstUrl(cleanRaw);
      const platform = detectPlatform(extracted, cleanRaw);
      const id = crypto.createHash("sha256").update(extracted || cleanRaw.slice(0, 200)).digest("hex").slice(0, 16);
      const all = readLocalInbox();
      const idx = all.findIndex((x) => x.id === id);
      if (idx >= 0) {
        if (cleanNote && cleanNote !== all[idx].note) {
          all[idx].note = all[idx].note ? `${all[idx].note}；${cleanNote}` : cleanNote;
          all[idx].updatedAt = new Date().toISOString();
          writeLocalInbox(all);
        }
        return {
          content: [{ type: "text", text: "已在本地收集箱里，已更新备注。" }],
          structuredContent: { ok: true, deduped: true, item: decorateInboxItem(all[idx]) },
        };
      }
      const now = new Date().toISOString();
      let item = {
        id,
        platform,
        url: extracted,
        rawText: cleanRaw.slice(0, 2000),
        rawContent: "",
        title: (platform === "douyin" ? cleanDouyinShare(cleanRaw) : cleanRaw.replace(/https?:\/\/\S+/gi, "")).trim().slice(0, 60) || `${platform} 灵感`,
        author: "",
        kind: platform === "douyin" || platform === "bilibili" ? "video" : "guide",
        ratio: platform === "douyin" ? "9:16" : "",
        modelName: "",
        tags: [],
        promptZh: "",
        notes: cleanNote ? `我的备注：${cleanNote}` : "",
        note: cleanNote,
        thumbUrl: "",
        mediaUrl: "",
        status: "pending",
        device: "desktop-studio-local",
        createdAt: now,
        updatedAt: now,
      };
      if (platform === "x" && extracted) {
        const ex = await enrichXLocal(extracted).catch(() => null);
        if (ex) item = { ...item, ...ex, notes: cleanNote ? `我的备注：${cleanNote}\n${ex.notes || ""}` : (ex.notes || "") };
      } else if (extracted) {
        const ex = await enrichWebLocal(extracted).catch(() => null);
        if (ex) {
          for (const [k, v] of Object.entries(ex)) {
            if (v !== undefined && v !== "") item[k] = v;
          }
        }
      }
      all.unshift(item);
      writeLocalInbox(all);
      return {
        content: [{ type: "text", text: "已收进本地收集箱。" }],
        structuredContent: { ok: true, deduped: false, item: decorateInboxItem(item) },
      };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: `收集失败：${err.message}` }] };
    }
  },
);

server.registerTool(
  "app_enrich_inbox",
  {
    title: "Enrich pending inbox items (app only)",
    description: "Fetches metadata for pending inbox items and marks them ready for review.",
    inputSchema: { id: z.string().optional() },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ id = "" } = {}) => {
    try {
      const cfg = readInboxConfig();
      if (cfg.configured) {
        if (fs.existsSync(INBOX_WORKER_PY)) {
          const args = [INBOX_WORKER_PY, "--all-unenriched"];
          if (id) args.push("--id", id);
          const { stdout } = await execFileAsync("python3", args, { timeout: 90000 });
          return { content: [{ type: "text", text: (stdout || "整理完成").trim() }], structuredContent: { ok: true, log: (stdout || "").trim() } };
        }
        const res = await inboxWorkerFetch(cfg, "GET", "/api/items?status=pending&limit=20");
        let n = 0;
        for (const it of res.items || []) {
          if (id && it.id !== id) continue;
          const ex = it.platform === "x" && it.url ? await enrichXLocal(it.url).catch(() => null) : it.url ? await enrichWebLocal(it.url).catch(() => null) : null;
          if (ex) {
            await inboxWorkerFetch(cfg, "POST", `/api/items/${it.id}/enrich`, { ...ex, status: "ready" });
            n += 1;
          }
        }
        return { content: [{ type: "text", text: `已整理 ${n} 条待处理灵感。` }], structuredContent: { ok: true, count: n } };
      }
      const all = readLocalInbox();
      let n = 0;
      for (let i = 0; i < all.length; i++) {
        const it = all[i];
        if (id && it.id !== id) continue;
        if (!id && it.status !== "pending") continue;
        const ex = it.platform === "x" && it.url ? await enrichXLocal(it.url).catch(() => null) : it.url ? await enrichWebLocal(it.url).catch(() => null) : null;
        all[i] = { ...it, ...(ex || {}), status: "ready", updatedAt: new Date().toISOString() };
        n += 1;
      }
      writeLocalInbox(all);
      return { content: [{ type: "text", text: `已整理 ${n} 条本地待处理灵感。` }], structuredContent: { ok: true, count: n } };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: `整理失败：${err.message}` }] };
    }
  },
);

server.registerTool(
  "app_approve_inbox_item",
  {
    title: "Approve inbox item into custom gallery (app only)",
    description: "Downloads cover thumbnail, calls add_custom.py, and marks inbox item approved.",
    inputSchema: {
      id: z.string().min(1),
      slug: z.string().min(1),
      title: z.string().min(1),
      kind: z.enum(["video", "image", "remake", "guide"]),
      ratio: z.string().optional(),
      model: z.string().optional(),
      tags: z.string().optional(),
      promptZh: z.string().optional(),
      notes: z.string().optional(),
      mediaUrl: z.string().optional(),
      sourceUrl: z.string().optional(),
      thumbUrl: z.string().optional(),
      localVideo: z.string().optional(),
      remakeStatus: z.enum(["todo", "done"]).optional(),
      needsRef: z.boolean().optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async (args) => {
    let tmpThumb = "";
    try {
      const safeSlug = args.slug.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || `inbox-${Date.now().toString(36)}`;
      if (args.thumbUrl && /^https:\/\//i.test(args.thumbUrl.trim())) {
        try {
          const parsed = new URL(args.thumbUrl.trim());
          if (!isBlockedThumbHost(parsed.hostname)) {
            const tr = await fetch(parsed.toString(), {
              headers: { "User-Agent": "Mozilla/5.0" },
              redirect: "follow",
              signal: AbortSignal.timeout(10000),
            });
            if (tr.ok) {
              const ct = (tr.headers.get("content-type") || "").toLowerCase();
              if (ct.startsWith("image/")) {
                const ext = ct.includes("png") ? ".png" : ct.includes("webp") ? ".webp" : ".jpg";
                const ab = await tr.arrayBuffer();
                if (ab.byteLength > 500 && ab.byteLength < 10 * 1024 * 1024) {
                  tmpThumb = path.join(os.tmpdir(), `ck-inbox-${safeSlug}-${Date.now()}${ext}`);
                  fs.writeFileSync(tmpThumb, Buffer.from(ab));
                }
              }
            }
          }
        } catch {}
      }

      let localVideoPath = args.localVideo ? args.localVideo.trim() : "";
      if (args.kind === "remake" && !localVideoPath && args.sourceUrl && /douyin\.com/i.test(args.sourceUrl)) {
        localVideoPath = await downloadDouyinVideoToLocal(args.sourceUrl.trim(), safeSlug);
      }

      const cmdArgs = [
        ADD_CUSTOM_PY,
        "--slug", safeSlug,
        "--title", args.title.trim(),
        "--kind", args.kind,
        "--update",
      ];
      if (args.ratio) cmdArgs.push("--ratio", args.ratio.trim());
      if (args.model) cmdArgs.push("--model", args.model.trim());
      if (args.tags) cmdArgs.push("--tags", args.tags.trim());
      if (args.promptZh) cmdArgs.push("--prompt-zh", args.promptZh.trim());
      if (args.notes) cmdArgs.push("--notes", args.notes.trim());
      if (args.mediaUrl) cmdArgs.push("--media-url", args.mediaUrl.trim());
      if (args.sourceUrl) cmdArgs.push("--source-url", args.sourceUrl.trim());
      if (localVideoPath) cmdArgs.push("--local-video", localVideoPath);
      if (args.remakeStatus) cmdArgs.push("--remake-status", args.remakeStatus);
      if (typeof args.needsRef === "boolean") cmdArgs.push("--needs-ref", args.needsRef ? "true" : "false");
      if (tmpThumb) cmdArgs.push("--thumb", tmpThumb);

      const { stdout } = await execFileAsync("python3", cmdArgs, { timeout: 60000 });
      invalidateGalleryCache();

      const cfg = readInboxConfig();
      if (cfg.configured) {
        await inboxWorkerFetch(cfg, "POST", `/api/items/${encodeURIComponent(args.id)}/status`, {
          status: "approved",
          approvedSlug: safeSlug,
        });
      } else {
        const all = readLocalInbox();
        const idx = all.findIndex((x) => x.id === args.id);
        if (idx >= 0) {
          all[idx].status = "approved";
          all[idx].approvedSlug = safeSlug;
          all[idx].updatedAt = new Date().toISOString();
          writeLocalInbox(all);
        }
      }

      const meta = getStudioMeta();
      return {
        content: [{ type: "text", text: `已批准收录「${args.title.trim()}」（slug: ${safeSlug}），已加入灵感库。` }],
        structuredContent: { ok: true, slug: safeSlug, log: (stdout || "").trim(), totalCount: meta.totalCount, customCount: meta.customCount },
      };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: `批准收录失败：${err.stderr || err.message}` }] };
    } finally {
      if (tmpThumb) { try { fs.unlinkSync(tmpThumb); } catch {} }
    }
  },
);

server.registerTool(
  "app_reject_inbox_item",
  {
    title: "Reject or delete inbox item (app only)",
    description: "Marks an inbox item rejected or permanently deletes it.",
    inputSchema: {
      id: z.string().min(1),
      hardDelete: z.boolean().optional(),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ id, hardDelete = false }) => {
    try {
      const cfg = readInboxConfig();
      if (cfg.configured) {
        if (hardDelete) {
          await inboxWorkerFetch(cfg, "DELETE", `/api/items/${encodeURIComponent(id)}`);
        } else {
          await inboxWorkerFetch(cfg, "POST", `/api/items/${encodeURIComponent(id)}/status`, { status: "rejected" });
        }
      } else {
        const all = readLocalInbox();
        if (hardDelete) {
          writeLocalInbox(all.filter((x) => x.id !== id));
        } else {
          const idx = all.findIndex((x) => x.id === id);
          if (idx >= 0) {
            all[idx].status = "rejected";
            all[idx].updatedAt = new Date().toISOString();
            writeLocalInbox(all);
          }
        }
      }
      return { content: [{ type: "text", text: hardDelete ? "已删除该条收集记录。" : "已移入「已忽略」。" }], structuredContent: { ok: true } };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: `操作失败：${err.message}` }] };
    }
  },
);

server.registerTool(
  "app_save_inbox_config",
  {
    title: "Save private Cloudflare inbox config (app only)",
    description: "Saves workerUrl and token to ~/.config/ai-creator-kit/inbox.json with mode 0600.",
    inputSchema: {
      workerUrl: z.string().min(1),
      token: z.string().min(1),
    },
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ workerUrl, token }) => {
    try {
      const saved = writeInboxConfig(workerUrl, token);
      const data = await getInboxState("unread", 60);
      return {
        content: [{ type: "text", text: `已连接云端收集箱（待审 ${data.counts.unread} 条）。` }],
        structuredContent: { ok: true, workerUrl: saved.workerUrl, counts: data.counts },
      };
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: `保存配置失败：${err.message}` }] };
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);

getGitHeadSha(PLUGIN_ROOT).then((sha) => {
  serverBootHead = sha;
}).catch(() => {});

const runBgUpdateCheck = () => {
  checkAndPullPluginUpdate({ force: false, pluginRoot: PLUGIN_ROOT })
    .then((res) => {
      pluginUpdateState = res;
      if (res.status === "updated") invalidateGalleryCache();
    })
    .catch(() => {});
};
const startupUpdateTimer = setTimeout(runBgUpdateCheck, 2000);
if (typeof startupUpdateTimer.unref === "function") startupUpdateTimer.unref();
const periodicUpdateTimer = setInterval(runBgUpdateCheck, PERIODIC_UPDATE_MS);
if (typeof periodicUpdateTimer.unref === "function") periodicUpdateTimer.unref();
