import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

// Zero-zod lightweight result schema compatible with @modelcontextprotocol/sdk safeParse()
const ANY_RESULT_SCHEMA = {
  safeParse: (data) => ({ success: true, data }),
};

const app = new App(
  { name: "ai-creator-kit-studio", version: "2.1.0" },
  {},
  { autoResize: true },
);

const SITE_DEFAULT = "https://juzi1234566.github.io/ai-prompt-gallery/";

const MJ_SLOTS = [
  {
    name: "Image",
    role: "画幅 / 清晰度 / 推理",
    owns: "Create (Image/Video)、Aspect ratio、Resolution (Draft/Standard/HD)、Thinking (Off/On)",
    drop: "选好画幅后，词尾不用再写 --ar；复杂多人/海报文字开 Thinking。",
  },
  {
    name: "Attachments +",
    role: "构图参考 / 定向改图",
    owns: "Use for inspiration (--iw) 与 Edit with prompt（取代 V7 Omni Reference）",
    drop: "inspiration 禁写改图口令（要正向描述）；Edit 只写改动的那一处。",
  },
  {
    name: "Styles +",
    role: "画风皮肤 / 情绪板",
    owns: "Style Reference (--sref) 与 Moodboards（底层为 --p，不可配 --sw / --sv）",
    drop: "删光画风流派词、大段色彩词与空泛氛围词，只留景别、动作与实景光源。",
  },
  {
    name: "Personalization +",
    role: "个人品味 / 浓淡音量",
    owns: "V8.2/V9 Profiles 与 Stylize (--s) 滑块（同时控制 Profile 和 Moodboard 浓度）",
    drop: "删光「大师摄影、8K、超写实、绝美光影」等空泛提质词。",
  },
  {
    name: "Settings",
    role: "底层去美颜与发散",
    owns: "Version 9、Speed、Raw、Chaos、Weird（隐藏词 --exp 甜点区 10–50）",
    drop: "切 Raw 后不用再写 --raw；写实/电影人像务必开 Raw。",
  },
];

const MJ_FIXES = [
  ["画面乱、色调打架", "文字和 Styles / Moodboard 抢方向盘", "文字砍短一半，删光颜色与情绪词；Stylize 降到 50–100"],
  ["风格味道不够浓", "只靠文字硬堆，没拉权重", "Moodboard 拉高 Stylize (250–500)；--sref 加 --sw 250–400"],
  ["人脸有塑料美颜味", "没关默认商业美化滤镜", "Settings 开 Raw + 加 --no plastic skin, hdr"],
  ["改图把原人重画变脸", "误用 Use for inspiration 或重写整图", "切 Edit with prompt / Select 圈选，只写改动点"],
  ["图生视频人脸融化变形", "Animate 默认 Motion 在 High", "人像/静谧片必须手动切到 Motion: Low，动作写克制微动"],
  ["构图位置乱、字拼错", "未启用 V9 推理规划", "点 Rerun (Thinking)，并用前/中/后景分区 + 英文双引号"],
];

// Unified 1.5-stroke rounded monochrome SVG icons (zero emojis)
const ICON_PATHS = {
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
  spark: '<path d="M12 3c0 4.5 2.5 7 9 9-6.5 2-9 4.5-9 9 0-4.5-2.5-7-9-9 6.5-2 9-4.5 9-9Z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M8 5v14M16 5v14M3 10h5M16 10h5M3 14h5M16 14h5"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  inbox: '<path d="M4 13l2.2-6.6A2 2 0 0 1 8.1 5h7.8a2 2 0 0 1 1.9 1.4L20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5Z"/><path d="M4 13h4.5a1 1 0 0 1 .9.55l.7 1.4a1 1 0 0 0 .9.55h2a1 1 0 0 0 .9-.55l.7-1.4a1 1 0 0 1 .9-.55H20"/>',
  wand: '<path d="m14.5 4.5 5 5M4 20 17.5 6.5a1.8 1.8 0 0 0-2.5-2.5L1.5 17.5 4 20Z"/><path d="M19 14v3M17.5 15.5h3M9 3v2M8 4h2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  play: '<path d="M7 5.5v13l11-6.5-11-6.5Z"/>',
  pause: '<rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/>',
  volume: '<path d="M11 6 6.5 9.5H4v5h2.5L11 18V6Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M11 6 6.5 9.5H4v5h2.5L11 18V6Z"/><path d="m16 9 5 6M21 9l-5 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path d="m14.5 6-6 6 6 6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  send: '<path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4 20-7Z"/>',
  attach: '<path d="m21 11.5-8.6 8.6a5 5 0 0 1-7.1-7.1l9.2-9.2a3.3 3.3 0 1 1 4.7 4.7l-9.2 9.2a1.7 1.7 0 1 1-2.4-2.4l8.5-8.5"/>',
  external: '<path d="M14 5h5v5M19 5l-9 9"/><path d="M19 14v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
  cloud: '<path d="M17.5 19H7a4.5 4.5 0 0 1-.8-8.9A5.5 5.5 0 0 1 17 8.5a4 4 0 0 1 .5 10.5Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="m21 15-5-5L5 20"/>',
};

function ico(name, cls = "ck-ico") {
  const span = document.createElement("span");
  span.style.display = "inline-flex";
  span.style.alignItems = "center";
  span.style.justifyContent = "center";
  span.style.flexShrink = "0";
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ICON_PATHS.spark}</svg>`;
  return span.firstChild;
}

function logoNode() {
  const wrap = document.createElement("span");
  wrap.style.display = "inline-flex";
  wrap.style.flexShrink = "0";
  wrap.innerHTML = `<svg class="ck-brand-logo" viewBox="0 0 128 128" fill="none" aria-hidden="true"><rect width="128" height="128" rx="30" fill="#111111"/><rect x="1" y="1" width="126" height="126" rx="29" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="2"/><path d="M29 48V39C29 33.477 33.477 29 39 29H48" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/><path d="M80 29H89C94.523 29 99 33.477 99 39V48" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/><path d="M99 80V89C99 94.523 94.523 99 89 99H80" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/><path d="M48 99H39C33.477 99 29 94.523 29 89V80" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/><path d="M64 43C64 56 69.5 64 85 64C69.5 64 64 72 64 85C64 72 58.5 64 43 64C58.5 64 64 56 64 43Z" fill="#FFFFFF"/></svg>`;
  return wrap.firstChild;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "value") node.value = String(v);
    else if (k === "checked") node.checked = Boolean(v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const ch of list) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.appendChild(typeof ch === "string" || typeof ch === "number" ? document.createTextNode(String(ch)) : ch);
  }
  return node;
}

function isSafeUrl(u) {
  return typeof u === "string" && /^https?:\/\//i.test(u.trim());
}

function normTab(tab) {
  if (tab === "realism" || tab === "mj" || tab === "publish") return { tab: "craft", craftSub: tab };
  if (tab === "craft" || tab === "inbox" || tab === "manage" || tab === "gallery") return { tab, craftSub: null };
  return { tab: "gallery", craftSub: null };
}

// Persistent app state (survives view switches & updates)
const DETAIL_CACHE = new Map();
const state = {
  loading: true,
  tab: "gallery",
  gallerySub: "inspiration", // inspiration | remake | guide
  craftSub: "realism",       // realism | mj | publish
  sideOpen: window.innerWidth >= 780,
  isNarrow: window.innerWidth < 780,
  filterOpen: false,
  inboxCfgOpen: false,
  cmdOpen: false,
  cmdQuery: "",
  cmdIdx: 0,

  q: "",
  source: "all",   // all | muse | custom
  kind: "all",     // all | video | image
  ref: "all",      // all | text | ref
  topic: "all",
  remakeFilter: "all", // all | todo | done

  gallery: null,
  itemsBySlug: new Map(),
  meta: null,
  caps: {},
  siteUrl: SITE_DEFAULT,
  cacheStats: null,

  // Inbox state
  inboxLoaded: false,
  inboxBusy: false,
  inboxFilter: "unread",
  inboxItems: [],
  inboxCounts: { pending: 0, ready: 0, approved: 0, rejected: 0, unread: 0 },
  inboxMode: "local",
  inboxConfigured: false,
  inboxWorkerUrl: "",
  inboxDraftUrl: "",
  inboxApproveId: "",
  inboxApproveDrafts: {},
  inboxCfgDraft: { workerUrl: "", token: "" },

  // Realism builder state (zero full-page rebuilds)
  realism: {
    sceneId: "",
    patchIds: new Set(),
    subject: "",
    outfit: "",
    action: "",
    extra: "",
  },

  // Manage add form (persisted across UI updates)
  addForm: {
    slug: "",
    title: "",
    kind: "video",
    ratio: "9:16",
    model: "",
    tags: "",
    promptZh: "",
    notes: "",
    mediaUrl: "",
    sourceUrl: "",
    localVideo: "",
    remakeStatus: "todo",
    needsRef: false,
  },
  addBusy: false,
  pubBusy: false,
  pubMsg: "",
  updateBusy: false,
  updateMsg: "",
  updateBannerDismissed: false,
  updateToastShownKey: "",

  // Modal state (persistent shell for flicker-free stepping)
  modalList: [],
  modalSlug: "",
  modalItem: null,
  modalLoading: false,
  modalLang: "zh",
  modalRate: 1,
  modalMuted: true,
  modalPaused: false,
  modalVideoEl: null,
};

let lastMasonryCols = 0;
let toastTimer = null;
let searchDebounce = null;
let modalPrefetchTimer = null;
let modalShellEls = null;

function showToast(msg) {
  let node = document.getElementById("ck-toast");
  if (!node) {
    node = el("div", { id: "ck-toast", class: "ck-toast" });
    document.body.appendChild(node);
  }
  node.textContent = msg;
  node.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.style.display = "none"; }, 2000);
}

function copyText(text, label = "已复制") {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text, label) {
  try {
    const ta = el("textarea", { value: text, style: "position:fixed;left:-9999px;top:0;opacity:0" });
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(label);
  } catch {
    showToast("复制失败，请手动选中复制");
  }
}

function applyTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

function safeOpenUrl(url) {
  if (!isSafeUrl(url)) return;
  try {
    if (typeof app.openLink === "function") {
      app.openLink({ url }).catch(() => window.open(url, "_blank", "noopener"));
    } else {
      window.open(url, "_blank", "noopener");
    }
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

async function sendToChat(text, okLabel = "已发送到当前对话") {
  try {
    await app.sendMessage({ role: "user", content: [{ type: "text", text }] });
    showToast(okLabel);
  } catch {
    copyText(text, "无法直发，已改为复制");
  }
}

async function attachToNextMessage(text, okLabel = "已挂到下条消息") {
  try {
    await app.updateModelContext({ content: [{ type: "text", text }] });
    showToast(okLabel);
  } catch {
    copyText(text, "挂载失败，已改为复制");
  }
}

async function openFileInAuxPane(absPath) {
  const uri = "file://" + encodeURI(absPath);
  try {
    const res = await app.request(
      {
        method: "com.google.antigravity/toggle-aux-pane",
        params: { tabType: "fileView", uri },
      },
      ANY_RESULT_SCHEMA,
    );
    if (res?.isError) showToast("当前界面无法直接展开文件");
  } catch {
    showToast("请在插件目录查看对应 SKILL.md");
  }
}

function formatAiLine(it) {
  if (it.kind === "remake" && it.remakeStatus !== "done") {
    return `帮我拉片拆解并复刻这条爆款视频：《${it.title}》(slug: ${it.slug} | 状态: 待拆解 | 比例: ${it.ratio || "9:16"}${it.localVideoPath ? ` | 本机视频: ${it.localVideoPath}` : ""}${it.sourceUrl ? ` | 原链接: ${it.sourceUrl}` : ""})`;
  }
  if (it.kind === "guide") {
    return `帮我套用这条创作方法：《${it.title}》(slug: ${it.slug} | 类型: 创作方法)`;
  }
  const kindLabel = it.kind === "image" ? "图片" : it.kind === "remake" ? "复刻" : "视频";
  const srcLabel = it.source === "custom" ? "自建" : "Muse";
  return `帮我按这条参考灵感改写中文提示词：《${it.title}》(slug: ${it.slug} | 类型: ${kindLabel} | 来源: ${srcLabel}${it.ratio ? ` | 比例: ${it.ratio}` : ""})`;
}

function prepareGalleryItems(items) {
  state.itemsBySlug.clear();
  for (const it of items || []) {
    it._hay = [
      it.title,
      it.titleEn,
      it.slug,
      it.topicZh,
      it.model,
      it.notes,
      ...(Array.isArray(it.tags) ? it.tags : []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    state.itemsBySlug.set(it.slug, it);
  }
}

function activeFilterCount() {
  let n = 0;
  if (state.gallerySub === "inspiration") {
    if (state.source !== "all") n += 1;
    if (state.kind !== "all") n += 1;
    if (state.ref !== "all") n += 1;
    if (state.topic !== "all") n += 1;
  } else if (state.gallerySub === "remake") {
    if (state.remakeFilter !== "all") n += 1;
  }
  return n;
}

function getFilteredItems() {
  const all = state.gallery?.items || [];
  const q = state.q.trim().toLowerCase();
  const out = [];
  for (let i = 0; i < all.length; i++) {
    const it = all[i];
    if (state.gallerySub === "remake") {
      if (it.kind !== "remake") continue;
      if (state.remakeFilter === "todo" && it.remakeStatus === "done") continue;
      if (state.remakeFilter === "done" && it.remakeStatus !== "done") continue;
    } else if (state.gallerySub === "guide") {
      if (it.kind !== "guide") continue;
    } else {
      if (it.kind === "remake" || it.kind === "guide") continue;
      if (state.source !== "all" && it.source !== state.source) continue;
      if (state.kind !== "all" && it.kind !== state.kind) continue;
      if (state.ref === "text" && it.needsRef) continue;
      if (state.ref === "ref" && !it.needsRef) continue;
      if (state.topic !== "all" && it.topic !== state.topic) continue;
    }
    if (q && !it._hay.includes(q)) continue;
    out.push(it);
  }
  return out;
}

function getMasonryCols() {
  const mainEl = document.getElementById("ck-body");
  const avail = (mainEl ? mainEl.clientWidth : window.innerWidth) - 32;
  if (avail >= 1220) return 5;
  if (avail >= 920) return 4;
  if (avail >= 640) return 3;
  return 2;
}

function updateUnreadBadges() {
  const unread = state.inboxCounts?.unread || 0;
  document.querySelectorAll("[data-ck-inbox-badge]").forEach((node) => {
    node.textContent = unread > 0 ? String(unread) : "";
    node.style.display = unread > 0 ? "inline-flex" : "none";
  });
}

function updateFilterDot() {
  const dot = document.getElementById("ck-filter-dot");
  if (!dot) return;
  dot.style.display = activeFilterCount() > 0 ? "block" : "none";
}

function toggleSidebar(force) {
  state.sideOpen = typeof force === "boolean" ? force : !state.sideOpen;
  const shell = document.getElementById("ck-shell");
  if (shell) shell.classList.toggle("is-side-open", state.sideOpen);
  if (state.tab === "gallery" && state.gallerySub !== "guide") {
    setTimeout(() => {
      const cols = getMasonryCols();
      if (cols !== lastMasonryCols) renderGalleryResults();
    }, 200);
  }
}

function closePopovers() {
  state.filterOpen = false;
  state.inboxCfgOpen = false;
  const existing = document.getElementById("ck-popover-root");
  if (existing) existing.innerHTML = "";
}

function renderFilterPopover() {
  const host = document.getElementById("ck-popover-root");
  if (!host) return;
  host.innerHTML = "";
  if (!state.filterOpen || state.tab !== "gallery") return;

  const topics = (state.gallery?.topics || []).filter((t) => {
    if (state.source !== "all" && t.source !== state.source) return false;
    return t.count > 0;
  });

  const makePill = (label, active, onClick) =>
    el("button", { class: `ck-chip-btn ${active ? "is-active" : ""}`, text: label, onclick: onClick });

  const pop = el("div", { class: "ck-popover ck-scroll", onclick: (e) => e.stopPropagation() }, [
    el("div", { class: "ck-pop-head" }, [
      el("span", { class: "ck-pop-title", text: state.gallerySub === "remake" ? "筛选爆款复刻" : "筛选灵感库" }),
      el("button", {
        class: "ck-btn-sm",
        text: "重置",
        onclick: () => {
          state.source = "all";
          state.kind = "all";
          state.ref = "all";
          state.topic = "all";
          state.remakeFilter = "all";
          updateFilterDot();
          renderFilterPopover();
          renderGalleryResults();
        },
      }),
    ]),
  ]);

  if (state.gallerySub === "remake") {
    pop.appendChild(el("div", { class: "ck-pop-sec" }, [
      el("div", { class: "ck-pop-label", text: "拆解状态" }),
      el("div", { class: "ck-pill-row" }, [
        makePill("全部", state.remakeFilter === "all", () => { state.remakeFilter = "all"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill(`待拆解 (${state.gallery?.remakesTodo || 0})`, state.remakeFilter === "todo", () => { state.remakeFilter = "todo"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill(`已拆解 (${state.gallery?.remakesDone || 0})`, state.remakeFilter === "done", () => { state.remakeFilter = "done"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
      ]),
    ]));
  } else {
    pop.appendChild(el("div", { class: "ck-pop-sec" }, [
      el("div", { class: "ck-pop-label", text: "来源" }),
      el("div", { class: "ck-pill-row" }, [
        makePill("全部", state.source === "all", () => { state.source = "all"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill(`Muse (${state.gallery?.museCount || 0})`, state.source === "muse", () => { state.source = "muse"; state.topic = "all"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill(`自建 (${state.gallery?.customCount || 0})`, state.source === "custom", () => { state.source = "custom"; state.topic = "all"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
      ]),
    ]));
    pop.appendChild(el("div", { class: "ck-pop-sec" }, [
      el("div", { class: "ck-pop-label", text: "类型" }),
      el("div", { class: "ck-pill-row" }, [
        makePill("全部", state.kind === "all", () => { state.kind = "all"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill(`视频 (${state.gallery?.videos || 0})`, state.kind === "video", () => { state.kind = "video"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill(`图片 (${state.gallery?.images || 0})`, state.kind === "image", () => { state.kind = "image"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
      ]),
    ]));
    pop.appendChild(el("div", { class: "ck-pop-sec" }, [
      el("div", { class: "ck-pop-label", text: "参考垫图" }),
      el("div", { class: "ck-pill-row" }, [
        makePill("不限", state.ref === "all", () => { state.ref = "all"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill("纯文生", state.ref === "text", () => { state.ref = "text"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
        makePill("需垫图", state.ref === "ref", () => { state.ref = "ref"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
      ]),
    ]));
    if (topics.length > 0) {
      pop.appendChild(el("div", { class: "ck-pop-sec" }, [
        el("div", { class: "ck-pop-label", text: "专题分类" }),
        el("div", { class: "ck-pill-row" }, [
          makePill("全部专题", state.topic === "all", () => { state.topic = "all"; updateFilterDot(); renderFilterPopover(); renderGalleryResults(); }),
          ...topics.map((t) => makePill(`${t.name} ${t.count}`, state.topic === t.slug, () => {
            state.topic = t.slug;
            updateFilterDot();
            renderFilterPopover();
            renderGalleryResults();
          })),
        ]),
      ]));
    }
  }
  host.appendChild(pop);
}

function renderInboxCfgPopover() {
  const host = document.getElementById("ck-popover-root");
  if (!host) return;
  host.innerHTML = "";
  if (!state.inboxCfgOpen || state.tab !== "inbox") return;

  const urlIn = el("input", {
    class: "ck-input",
    placeholder: "https://your-worker.workers.dev",
    value: state.inboxCfgDraft.workerUrl || state.inboxWorkerUrl || "",
    oninput: (e) => { state.inboxCfgDraft.workerUrl = e.target.value; },
  });
  const tokIn = el("input", {
    class: "ck-input",
    type: "password",
    placeholder: "访问口令（仅存本机 0600）",
    value: state.inboxCfgDraft.token || "",
    oninput: (e) => { state.inboxCfgDraft.token = e.target.value; },
  });
  const pop = el("div", { class: "ck-popover", onclick: (e) => e.stopPropagation() }, [
    el("div", { class: "ck-pop-head" }, [
      el("span", { class: "ck-pop-title", text: "云端收集箱设置" }),
      el("span", { class: `ck-tag ${state.inboxConfigured ? "is-ok" : ""}`, text: state.inboxConfigured ? "已连接" : "仅本机" }),
    ]),
    el("p", { class: "ck-muted", style: "margin-bottom:10px;", text: "连接私有 Cloudflare Worker 后可同步手机快捷指令收集的链接。" }),
    el("div", { class: "ck-field", style: "margin-bottom:8px;" }, [el("label", { text: "Worker 地址" }), urlIn]),
    el("div", { class: "ck-field", style: "margin-bottom:10px;" }, [el("label", { text: "访问口令" }), tokIn]),
    el("div", { class: "ck-row" }, [
      el("button", {
        class: "ck-btn-primary ck-btn-sm",
        text: "保存并连接",
        onclick: async () => {
          const workerUrl = urlIn.value.trim();
          const token = tokIn.value.trim();
          if (!workerUrl || !token) { showToast("请填完整地址与口令"); return; }
          try {
            const res = await app.callServerTool({ name: "app_save_inbox_config", arguments: { workerUrl, token } });
            if (res?.isError) { showToast(res.content?.[0]?.text || "连接失败"); return; }
            showToast("云端收集箱已连接");
            state.inboxCfgOpen = false;
            host.innerHTML = "";
            await loadInboxData(true);
          } catch (err) {
            showToast(`连接失败：${err.message}`);
          }
        },
      }),
      el("button", { class: "ck-btn-sm", text: "取消", onclick: closePopovers }),
    ]),
  ]);
  host.appendChild(pop);
}

// Surgical gallery grid updater (zero shell rebuild, zero search focus loss)
function renderGalleryResults() {
  const container = document.getElementById("ck-gallery-results");
  if (!container) return;
  const items = getFilteredItems();
  state.modalList = items;

  const activeBar = document.getElementById("ck-active-bar");
  if (activeBar) {
    activeBar.innerHTML = "";
    const chips = [];
    if (state.gallerySub === "inspiration") {
      if (state.source !== "all") chips.push([state.source === "muse" ? "Muse" : "自建", () => { state.source = "all"; }]);
      if (state.kind !== "all") chips.push([state.kind === "video" ? "视频" : "图片", () => { state.kind = "all"; }]);
      if (state.ref !== "all") chips.push([state.ref === "text" ? "纯文生" : "需垫图", () => { state.ref = "all"; }]);
      if (state.topic !== "all") {
        const t = (state.gallery?.topics || []).find((x) => x.slug === state.topic);
        chips.push([t ? t.name : state.topic, () => { state.topic = "all"; }]);
      }
    } else if (state.gallerySub === "remake" && state.remakeFilter !== "all") {
      chips.push([state.remakeFilter === "todo" ? "待拆解" : "已拆解", () => { state.remakeFilter = "all"; }]);
    }
    if (state.q.trim()) chips.push([`搜索: ${state.q.trim()}`, () => { state.q = ""; const s = document.getElementById("ck-search"); if (s) s.value = ""; }]);

    if (chips.length > 0) {
      activeBar.style.display = "flex";
      for (const [label, clearFn] of chips) {
        activeBar.appendChild(el("button", {
          class: "ck-chip-btn",
          onclick: () => { clearFn(); updateFilterDot(); renderFilterPopover(); renderGalleryResults(); },
        }, [el("span", { text: label }), ico("close", "ck-ico-sm")]));
      }
      activeBar.appendChild(el("button", {
        class: "ck-btn-sm",
        text: "清空",
        onclick: () => {
          state.source = "all"; state.kind = "all"; state.ref = "all"; state.topic = "all"; state.remakeFilter = "all"; state.q = "";
          const s = document.getElementById("ck-search"); if (s) s.value = "";
          updateFilterDot(); renderFilterPopover(); renderGalleryResults();
        },
      }));
      activeBar.appendChild(el("span", { class: "ck-count-hint", text: `共 ${items.length} 条` }));
    } else {
      activeBar.style.display = "none";
    }
  }

  container.innerHTML = "";
  if (items.length === 0) {
    container.appendChild(el("div", { class: "ck-empty" }, [
      ico("search", "ck-ico-lg"),
      el("div", { text: state.gallerySub === "remake" ? "暂无匹配的爆款复刻条目" : state.gallerySub === "guide" ? "暂无匹配的创作方法" : "没有找到匹配的灵感" }),
      el("button", {
        class: "ck-btn-soft ck-btn-sm",
        text: "重置筛选",
        onclick: () => {
          state.q = ""; state.source = "all"; state.kind = "all"; state.ref = "all"; state.topic = "all"; state.remakeFilter = "all";
          const s = document.getElementById("ck-search"); if (s) s.value = "";
          updateFilterDot(); renderFilterPopover(); renderGalleryResults();
        },
      }),
    ]));
    return;
  }

  if (state.gallerySub === "guide") {
    const grid = el("div", { class: "ck-guide-grid" });
    const frag = document.createDocumentFragment();
    for (const it of items) {
      frag.appendChild(el("article", {
        class: "ck-guide-card",
        tabindex: "0",
        onclick: () => openDetail(it.slug, items),
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(it.slug, items); } },
      }, [
        el("div", { class: "ck-guide-meta" }, [
          el("span", { class: "ck-tag", text: it.topicZh || "创作方法" }),
          it.len > 0 ? el("span", { text: `${it.len} 字` }) : null,
        ]),
        el("div", { class: "ck-guide-title", text: it.title }),
        it.notes ? el("div", { class: "ck-guide-notes", text: it.notes }) : null,
      ]));
    }
    grid.appendChild(frag);
    container.appendChild(grid);
    return;
  }

  const cols = getMasonryCols();
  lastMasonryCols = cols;
  const colHeights = new Array(cols).fill(0);
  const colNodes = Array.from({ length: cols }, () => el("div", { class: "ck-mcol" }));
  const colFrags = Array.from({ length: cols }, () => document.createDocumentFragment());

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const ratio = it.w > 0 && it.h > 0 ? Math.max(0.45, Math.min(2.2, it.h / it.w)) : 1.25;
    let minIdx = 0;
    for (let c = 1; c < cols; c++) {
      if (colHeights[c] < colHeights[minIdx]) minIdx = c;
    }
    colHeights[minIdx] += ratio + 0.08;

    const padPct = (ratio * 100).toFixed(2);
    const media = el("div", { class: "ck-card-media", style: `padding-top:${padPct}%;` });
    const imgSrc = it.thumbUrl || it.remoteThumbUrl;
    if (imgSrc) {
      const img = el("img", {
        class: "ck-card-img",
        src: imgSrc,
        alt: it.title,
        decoding: "async",
        loading: i < 12 ? "eager" : "lazy",
        fetchpriority: i < 12 ? "high" : "auto",
      });
      if (it.remoteThumbUrl && it.remoteThumbUrl !== imgSrc) {
        img.dataset.fallbackSrc = it.remoteThumbUrl;
      }
      media.appendChild(img);
    } else {
      media.appendChild(el("div", { class: "ck-card-ph", text: it.title }));
    }

    if (it.kind === "video" || it.kind === "remake") {
      media.appendChild(el("span", { class: "ck-card-badge" }, [
        it.cached ? el("span", { class: "ck-dot-ok", title: "已本机缓存" }) : null,
        ico("play", "ck-ico-sm"),
        it.kind === "remake" ? el("span", { text: it.remakeStatus === "done" ? "已拆" : "待拆" }) : null,
      ]));
    }

    media.appendChild(el("div", { class: "ck-card-scrim" }, [
      el("div", { class: "ck-card-title", text: it.title }),
      el("div", { class: "ck-card-sub", text: [it.topicZh, it.ratio, it.model].filter(Boolean).join(" · ") }),
    ]));

    const card = el("article", {
      class: "ck-card",
      tabindex: "0",
      "data-slug": it.slug,
      onclick: () => openDetail(it.slug, items),
      onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(it.slug, items); } },
    }, [media]);
    colFrags[minIdx].appendChild(card);
  }

  const masonry = el("div", { class: "ck-masonry" });
  for (let c = 0; c < cols; c++) {
    colNodes[c].appendChild(colFrags[c]);
    masonry.appendChild(colNodes[c]);
  }
  container.appendChild(masonry);
}

// --- Views ---

function buildGalleryView() {
  const body = el("div", { id: "ck-body", class: "ck-body ck-scroll is-tight" }, [
    el("div", { id: "ck-active-bar", class: "ck-active-bar", style: "display:none;" }),
    el("div", { id: "ck-gallery-results" }),
  ]);
  queueMicrotask(() => {
    updateFilterDot();
    if (state.loading) {
      const box = document.getElementById("ck-gallery-results");
      if (box) {
        box.innerHTML = "";
        const sk = el("div", { class: "ck-skeleton-grid" });
        for (let i = 0; i < 10; i++) sk.appendChild(el("div", { class: "ck-skeleton", style: `height:${170 + (i % 3) * 55}px;` }));
        box.appendChild(sk);
      }
    } else {
      renderGalleryResults();
    }
  });
  return body;
}

function buildInboxView() {
  const body = el("div", { id: "ck-body", class: "ck-body ck-scroll" });
  const wrap = el("div", { class: "ck-container" });

  const capInput = el("input", {
    class: "ck-capture-input",
    placeholder: "粘贴抖音 / 小红书 / X / 网页链接或口令，回车收进收集箱…",
    value: state.inboxDraftUrl,
    oninput: (e) => { state.inboxDraftUrl = e.target.value; },
  });
  const submitCapture = async () => {
    const rawText = capInput.value.trim();
    if (!rawText) { showToast("先粘贴链接或分享文案"); return; }
    try {
      const res = await app.callServerTool({ name: "app_capture_link", arguments: { rawText } });
      if (res?.isError) { showToast(res.content?.[0]?.text || "收录失败"); return; }
      state.inboxDraftUrl = "";
      capInput.value = "";
      showToast(res?.structuredContent?.deduped ? "已在收集箱里" : "已收进收集箱");
      await loadInboxData(true);
    } catch (err) {
      showToast(`收录失败：${err.message}`);
    }
  };
  capInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); submitCapture(); }
  });

  wrap.appendChild(el("div", { class: "ck-capture-bar" }, [
    ico("plus", "ck-ico"),
    capInput,
    el("button", { class: "ck-btn-primary ck-btn-sm", text: "收录", onclick: submitCapture }),
  ]));

  const list = el("div", { class: "ck-inbox-list", id: "ck-inbox-list" });
  if (!state.inboxLoaded) {
    list.appendChild(el("div", { class: "ck-empty", text: "正在读取收集箱…" }));
  } else if (state.inboxItems.length === 0) {
    list.appendChild(el("div", { class: "ck-empty" }, [
      ico("inbox", "ck-ico-lg"),
      el("div", { text: state.inboxFilter === "unread" ? "收集箱已清空" : "该分类下暂无记录" }),
    ]));
  } else {
    for (const it of state.inboxItems) {
      const isOpen = state.inboxApproveId === it.id;
      const card = el("article", { class: "ck-inbox-card" });
      const thumbNode = it.thumbProxyUrl || it.thumbUrl
        ? el("img", { class: "ck-inbox-thumb", src: it.thumbProxyUrl || it.thumbUrl, alt: "", loading: "lazy" })
        : el("div", { class: "ck-inbox-thumb-ph" }, [ico(it.platform === "douyin" ? "film" : "file", "ck-ico")]);

      card.appendChild(el("div", { class: "ck-inbox-row" }, [
        thumbNode,
        el("div", { class: "ck-inbox-body" }, [
          el("div", { class: "ck-row" }, [
            el("span", { class: "ck-tag", text: it.platform || "web" }),
            el("span", { class: `ck-tag ${it.status === "ready" ? "is-ok" : it.status === "approved" ? "is-strong" : ""}`, text: it.status === "pending" ? "待拉取" : it.status === "ready" ? "待审" : it.status === "approved" ? "已收录" : "已忽略" }),
            it.author ? el("span", { class: "ck-hint", text: it.author }) : null,
          ]),
          el("div", { class: "ck-inbox-title", text: it.title || it.rawText || it.url || "未命名灵感" }),
          it.url ? el("div", { class: "ck-inbox-url", text: it.url }) : null,
          el("div", { class: "ck-row", style: "margin-top:4px;" }, [
            it.status !== "approved"
              ? el("button", {
                  class: isOpen ? "ck-btn-soft ck-btn-sm" : "ck-btn-primary ck-btn-sm",
                  text: isOpen ? "收起" : "收录进画廊",
                  onclick: () => {
                    state.inboxApproveId = isOpen ? "" : it.id;
                    if (!isOpen && !state.inboxApproveDrafts[it.id]) {
                      state.inboxApproveDrafts[it.id] = {
                        slug: `${it.platform || "ref"}-${String(it.id).slice(0, 8)}`.toLowerCase().replace(/[^a-z0-9_-]/g, "-"),
                        title: it.title || "未命名灵感",
                        kind: it.kind || (it.platform === "douyin" ? "remake" : "guide"),
                        ratio: it.ratio || (it.platform === "douyin" ? "9:16" : ""),
                        tags: Array.isArray(it.tags) ? it.tags.join(",") : "",
                        promptZh: it.promptZh || "",
                        notes: it.notes || "",
                      };
                    }
                    renderMainOnly();
                  },
                })
              : null,
            isSafeUrl(it.url) ? el("button", { class: "ck-btn-outline ck-btn-sm", onclick: () => safeOpenUrl(it.url) }, [ico("external", "ck-ico-sm"), el("span", { text: "原链接" })]) : null,
            it.status !== "rejected"
              ? el("button", {
                  class: "ck-btn-sm ck-btn-danger-ghost",
                  text: "忽略",
                  onclick: async () => {
                    await app.callServerTool({ name: "app_reject_inbox_item", arguments: { id: it.id, hardDelete: false } });
                    showToast("已移入已忽略");
                    await loadInboxData(true);
                  },
                })
              : el("button", {
                  class: "ck-btn-sm ck-btn-danger-ghost",
                  text: "彻底删除",
                  onclick: async () => {
                    await app.callServerTool({ name: "app_reject_inbox_item", arguments: { id: it.id, hardDelete: true } });
                    showToast("已删除");
                    await loadInboxData(true);
                  },
                }),
          ]),
        ]),
      ]));

      if (isOpen) {
        const d = state.inboxApproveDrafts[it.id];
        card.appendChild(el("div", { class: "ck-approve-panel" }, [
          el("div", { class: "ck-field-grid" }, [
            el("div", { class: "ck-field" }, [
              el("label", { text: "标题" }),
              el("input", { class: "ck-input", value: d.title, oninput: (e) => { d.title = e.target.value; } }),
            ]),
            el("div", { class: "ck-field" }, [
              el("label", { text: "Slug（英文/数字/-）" }),
              el("input", { class: "ck-input", value: d.slug, oninput: (e) => { d.slug = e.target.value; } }),
            ]),
            el("div", { class: "ck-field" }, [
              el("label", { text: "类型" }),
              el("select", { class: "ck-select", onchange: (e) => { d.kind = e.target.value; } }, [
                el("option", { value: "video", text: "视频灵感", selected: d.kind === "video" }),
                el("option", { value: "image", text: "图片灵感", selected: d.kind === "image" }),
                el("option", { value: "remake", text: "爆款复刻", selected: d.kind === "remake" }),
                el("option", { value: "guide", text: "创作方法", selected: d.kind === "guide" }),
              ]),
            ]),
            el("div", { class: "ck-field" }, [
              el("label", { text: "比例" }),
              el("input", { class: "ck-input", value: d.ratio, placeholder: "9:16 / 16:9 / 3:4", oninput: (e) => { d.ratio = e.target.value; } }),
            ]),
            el("div", { class: "ck-field is-full" }, [
              el("label", { text: "中文提示词（可留空后续让 AI 补）" }),
              el("textarea", { class: "ck-textarea", value: d.promptZh, oninput: (e) => { d.promptZh = e.target.value; } }),
            ]),
          ]),
          el("div", { class: "ck-row" }, [
            el("button", {
              class: "ck-btn-primary ck-btn-sm",
              text: "确认收录",
              onclick: async () => {
                if (!d.slug.trim() || !d.title.trim()) { showToast("标题和 Slug 不能为空"); return; }
                const res = await app.callServerTool({
                  name: "app_approve_inbox_item",
                  arguments: {
                    id: it.id,
                    slug: d.slug.trim(),
                    title: d.title.trim(),
                    kind: d.kind,
                    ratio: d.ratio.trim(),
                    tags: d.tags.trim(),
                    promptZh: d.promptZh.trim(),
                    notes: d.notes.trim(),
                    mediaUrl: it.mediaUrl || "",
                    sourceUrl: it.url || "",
                    thumbUrl: it.thumbUrl || "",
                    remakeStatus: d.kind === "remake" && !d.promptZh.trim() ? "todo" : "done",
                  },
                });
                if (res?.isError) { showToast(res.content?.[0]?.text || "收录失败"); return; }
                state.inboxApproveId = "";
                delete state.inboxApproveDrafts[it.id];
                showToast("已收录进灵感库");
                await Promise.all([reloadGalleryIndex(), loadInboxData(true)]);
              },
            }),
            el("button", { class: "ck-btn-sm", text: "取消", onclick: () => { state.inboxApproveId = ""; renderMainOnly(); } }),
          ]),
        ]));
      }
      list.appendChild(card);
    }
  }
  wrap.appendChild(list);
  body.appendChild(wrap);
  return body;
}

function buildRealismPrompt() {
  const scenes = state.meta?.realismScenes || [];
  const patches = state.meta?.realismPatches || [];
  const scene = scenes.find((s) => s.id === state.realism.sceneId) || scenes[0];
  const parts = [];
  if (scene?.template) parts.push(scene.template);
  const subBits = [
    state.realism.subject.trim() ? `主体：${state.realism.subject.trim()}` : "",
    state.realism.outfit.trim() ? `穿搭：${state.realism.outfit.trim()}` : "",
    state.realism.action.trim() ? `动作神态：${state.realism.action.trim()}` : "",
    state.realism.extra.trim() ? `补充细节：${state.realism.extra.trim()}` : "",
  ].filter(Boolean);
  if (subBits.length) parts.push(subBits.join("；"));
  for (const p of patches) {
    if (state.realism.patchIds.has(p.id) && p.snippet) parts.push(p.snippet);
  }
  return parts.join("\n\n").trim() || "请先选择左侧场景或填写主体描述。";
}

function updateRealismOutputOnly() {
  const out = document.getElementById("ck-realism-out");
  if (out) out.textContent = buildRealismPrompt();
}

function buildCraftView() {
  const body = el("div", { id: "ck-body", class: "ck-body ck-scroll" });
  const wrap = el("div", { class: "ck-container" });

  if (state.craftSub === "mj") {
    wrap.appendChild(el("div", { class: "ck-two-col" }, [
      el("section", { class: "ck-surface" }, [
        el("h2", { class: "ck-h1", text: "Midjourney V9 面板槽位分工" }),
        el("p", { class: "ck-muted", style: "margin-bottom:12px;", text: "能交给面板槽位的参数，不在提示词里重复写。" }),
        el("div", { style: "display:flex;flex-direction:column;gap:8px;" }, MJ_SLOTS.map((s) =>
          el("div", { class: "ck-slot-item" }, [
            el("div", { class: "ck-slot-head" }, [
              el("span", { class: "ck-slot-name", text: s.name }),
              el("span", { class: "ck-tag", text: s.role }),
            ]),
            el("div", { class: "ck-muted", text: s.owns }),
            el("div", { class: "ck-hint", text: `减法：${s.drop}` }),
          ]),
        )),
      ]),
      el("section", { class: "ck-surface" }, [
        el("h2", { class: "ck-h1", text: "废片秒修对照" }),
        el("p", { class: "ck-muted", style: "margin-bottom:12px;", text: "点击任意一条复制诊断修复口令。" }),
        el("div", { style: "display:flex;flex-direction:column;gap:7px;" }, MJ_FIXES.map(([symptom, cause, fix]) =>
          el("button", {
            class: "ck-fix-btn",
            onclick: () => copyText(`问题：${symptom}\n原因：${cause}\n修复：${fix}`, "已复制修复建议"),
          }, [
            el("div", { style: "display:flex;flex-direction:column;gap:2px;" }, [
              el("span", { style: "font-size:13px;font-weight:600;color:var(--fg);", text: symptom }),
              el("span", { class: "ck-hint", text: `原因：${cause}` }),
              el("span", { class: "ck-muted", text: `修复：${fix}` }),
            ]),
            ico("copy", "ck-ico-sm"),
          ]),
        )),
      ]),
    ]));
  } else if (state.craftSub === "publish") {
    const specs = state.meta?.publishSpecs || [];
    const prepPrompt = "请帮我为这条成片准备多平台发布包：自动裁齐小红书、抖音、B 站、视频号、X 封面并检查安全区，各拟 2 个标题、简介与标签，然后通过 ChatCut 免费辅助上传（默认停在发布前让我确认）。";
    wrap.appendChild(el("div", { class: "ck-surface" }, [
      el("h2", { class: "ck-h1", text: "多平台封面规格与发布规范" }),
      el("div", { class: "ck-notice-bar", style: "margin:10px 0 12px;" }, [
        ico("info", "ck-ico"),
        el("span", { text: "当前规则：AI 生成内容默认如实勾选「AI 生成声明」；国内 5 端通过 ChatCut 免费辅助上传，默认停在发布前由你最终确认，未经当次明确授权绝不自动点发布。" }),
      ]),
      el("div", { class: "ck-row" }, [
        el("button", { class: "ck-btn-primary ck-btn-sm", onclick: () => sendToChat(prepPrompt) }, [ico("send", "ck-ico-sm"), el("span", { text: "发给 AI 准备发布包" })]),
        el("button", { class: "ck-btn-soft ck-btn-sm", onclick: () => copyText(prepPrompt, "已复制发布口令") }, [ico("copy", "ck-ico-sm"), el("span", { text: "复制口令" })]),
      ]),
      el("div", { class: "ck-pub-grid" }, specs.map((sp) =>
        el("article", { class: "ck-surface-soft", style: "display:flex;flex-direction:column;gap:7px;" }, [
          el("div", { class: "ck-row", style: "justify-content:space-between;" }, [
            el("span", { style: "font-size:14px;font-weight:600;", text: sp.platform }),
            el("button", {
              class: "ck-btn-icon-sm",
              title: "复制本平台规范",
              onclick: () => copyText(`${sp.platform}｜${sp.ratio}\n安全区：${sp.safeZone}\n封面：${sp.coverTip}\n文案：${sp.copyTip}\n通道：${sp.channel}`, `已复制 ${sp.platform} 规范`),
            }, [ico("copy", "ck-ico-sm")]),
          ]),
          el("span", { class: "ck-tag", text: sp.ratio }),
          el("div", { class: "ck-hint", text: `安全区：${sp.safeZone}` }),
          el("div", { class: "ck-muted", text: `封面：${sp.coverTip}` }),
          el("div", { class: "ck-muted", text: `文案：${sp.copyTip}` }),
          el("div", { class: "ck-hint", style: "margin-top:auto;", text: `通道：${sp.channel}` }),
        ]),
      )),
    ]));
  } else {
    // Realism builder — surgical class/text updates, zero DOM teardown!
    const scenes = state.meta?.realismScenes || [];
    const patches = state.meta?.realismPatches || [];
    if (!state.realism.sceneId && scenes[0]?.id) state.realism.sceneId = scenes[0].id;

    const sceneGrid = el("div", { class: "ck-choice-grid" });
    for (const s of scenes) {
      const btn = el("button", {
        class: `ck-choice ${state.realism.sceneId === s.id ? "is-selected" : ""}`,
        "data-scene-id": s.id,
        onclick: () => {
          state.realism.sceneId = s.id;
          sceneGrid.querySelectorAll("[data-scene-id]").forEach((n) => n.classList.toggle("is-selected", n.getAttribute("data-scene-id") === s.id));
          updateRealismOutputOnly();
        },
      }, [
        el("span", { class: "ck-choice-title", text: s.name }),
        el("span", { class: "ck-choice-desc", text: s.desc || s.ratio || "" }),
      ]);
      sceneGrid.appendChild(btn);
    }

    const patchGrid = el("div", { class: "ck-choice-grid" });
    for (const p of patches) {
      const btn = el("button", {
        class: `ck-choice ${state.realism.patchIds.has(p.id) ? "is-selected" : ""}`,
        "data-patch-id": p.id,
        onclick: () => {
          if (state.realism.patchIds.has(p.id)) state.realism.patchIds.delete(p.id);
          else state.realism.patchIds.add(p.id);
          btn.classList.toggle("is-selected", state.realism.patchIds.has(p.id));
          updateRealismOutputOnly();
        },
      }, [
        el("span", { class: "ck-choice-title", text: p.name }),
        el("span", { class: "ck-choice-desc", text: p.desc || "" }),
      ]);
      patchGrid.appendChild(btn);
    }

    const makeInput = (key, label, ph, full = false) => {
      const inp = el("input", {
        class: "ck-input",
        value: state.realism[key],
        placeholder: ph,
        oninput: (e) => { state.realism[key] = e.target.value; updateRealismOutputOnly(); },
      });
      return el("div", { class: `ck-field ${full ? "is-full" : ""}` }, [el("label", { text: label }), inp]);
    };

    wrap.appendChild(el("div", { class: "ck-realism-grid" }, [
      el("div", { style: "display:flex;flex-direction:column;gap:12px;" }, [
        el("section", { class: "ck-surface" }, [
          el("h2", { class: "ck-h2", text: "1. 选择日常场景底板" }),
          sceneGrid,
        ]),
        el("section", { class: "ck-surface" }, [
          el("h2", { class: "ck-h2", text: "2. 主体与动作" }),
          el("div", { class: "ck-field-grid" }, [
            makeInput("subject", "人物主体", "例如：25 岁东亚女生，自然碎发"),
            makeInput("outfit", "穿搭质感", "例如：米白色针织开衫，棉麻纹理"),
            makeInput("action", "动作与神态", "例如：侧身低头笑看手机，轻微抓拍感", true),
            makeInput("extra", "补充环境细节", "例如：桌面冰美式水珠、远处路人微虚", true),
          ]),
        ]),
        el("section", { class: "ck-surface" }, [
          el("h2", { class: "ck-h2", text: "3. 叠加写实 2.0 补丁（可多选）" }),
          patchGrid,
        ]),
      ]),
      el("aside", { class: "ck-surface ck-sticky-card" }, [
        el("div", { class: "ck-row", style: "justify-content:space-between;" }, [
          el("h2", { class: "ck-h2", style: "margin:0;", text: "实时中文提示词" }),
          el("button", {
            class: "ck-btn-sm",
            text: "重置",
            onclick: () => {
              state.realism.patchIds.clear();
              state.realism.subject = "";
              state.realism.outfit = "";
              state.realism.action = "";
              state.realism.extra = "";
              state.realism.sceneId = scenes[0]?.id || "";
              renderMainOnly();
            },
          }),
        ]),
        el("pre", { id: "ck-realism-out", class: "ck-pre-out ck-scroll", text: buildRealismPrompt() }),
        el("div", { class: "ck-row" }, [
          el("button", {
            class: "ck-btn-primary ck-btn-sm",
            style: "flex:1;",
            onclick: () => sendToChat(`请用这段写实人像提示词帮我生成一张图：\n\n${buildRealismPrompt()}`),
          }, [ico("send", "ck-ico-sm"), el("span", { text: "发给 AI 生图" })]),
          el("button", {
            class: "ck-btn-soft ck-btn-sm",
            onclick: () => attachToNextMessage(buildRealismPrompt()),
          }, [ico("attach", "ck-ico-sm"), el("span", { text: "挂载" })]),
          el("button", {
            class: "ck-btn-outline ck-btn-sm",
            onclick: () => copyText(buildRealismPrompt(), "已复制写实提示词"),
          }, [ico("copy", "ck-ico-sm"), el("span", { text: "复制" })]),
        ]),
      ]),
    ]));
  }

  body.appendChild(wrap);
  return body;
}

function buildManageView() {
  const body = el("div", { id: "ck-body", class: "ck-body ck-scroll" });
  const wrap = el("div", { class: "ck-container", style: "display:flex;flex-direction:column;gap:14px;" });
  const stats = state.cacheStats || state.gallery?.cacheStats || { cachedCount: 0, totalMb: 0, queuedCount: 0 };

  // Software auto-update card
  const pu = state.meta?.pluginUpdate || {};
  const statusMap = {
    up_to_date: { cls: "is-ok", label: "已是最新" },
    updated: { cls: pu.needsRestart ? "is-warn" : "is-ok", label: pu.needsRestart ? "已更新 · 待重启" : "已自动更新" },
    dirty: { cls: "is-warn", label: "本地有改动 · 已跳过" },
    error: { cls: "is-warn", label: "检查失败" },
    not_git: { cls: "is-muted", label: "非 git 安装" },
    disabled: { cls: "is-muted", label: "已关闭自动更新" },
    throttled: { cls: "is-ok", label: "已开启自动更新" },
    idle: { cls: "is-muted", label: "待检查" },
  };
  const stBadge = statusMap[pu.status] || statusMap.idle;
  const checkedText = pu.checkedAt ? new Date(pu.checkedAt).toLocaleString("zh-CN", { hour12: false }) : "尚未检查";
  const repoSwitchCmd = "帮我把 ~/.gemini/config/plugins/ai-creator-kit 切换为 git clone https://github.com/juzi1234566/ai-creator-kit 安装（旧目录先备份），开启自动更新。";

  wrap.appendChild(el("section", { class: "ck-surface" }, [
    el("div", { class: "ck-row", style: "justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;" }, [
      el("div", { class: "ck-row", style: "gap:8px;" }, [
        el("h2", { class: "ck-h1", style: "margin:0;", text: "软件自动更新" }),
        el("span", { class: "ck-tag", text: `v${state.meta?.version || "2.1.0"}` }),
      ]),
      el("span", { class: `ck-status-pill ${stBadge.cls}`, text: stBadge.label }),
    ]),
    el("p", {
      class: "ck-muted",
      style: "margin-bottom:10px;",
      text: state.updateMsg || pu.summary || "通过 git clone 安装后，每次开新对话或打开工作台都会在后台静默检查并拉取最新版本。",
    }),
    el("div", { class: "ck-row", style: "flex-wrap:wrap;gap:8px;" }, [
      el("button", {
        class: "ck-btn-primary ck-btn-sm",
        disabled: state.updateBusy,
        onclick: async () => {
          state.updateBusy = true;
          state.updateMsg = "正在向 GitHub 检查最新版本…";
          renderMainOnly();
          try {
            const res = await app.callServerTool({ name: "app_check_plugin_update", arguments: { force: true } });
            const sc = res?.structuredContent;
            state.updateMsg = sc?.summary || res?.content?.[0]?.text || "检查完成";
            if (sc?.status === "updated") {
              state.updateBannerDismissed = false;
              await reloadGalleryIndex();
            }
            const metaRes = await app.callServerTool({ name: "app_get_studio_meta", arguments: {} });
            if (metaRes?.structuredContent) state.meta = metaRes.structuredContent;
            showToast(sc?.status === "updated" ? "已拉取最新版本" : state.updateMsg);
          } catch (err) {
            state.updateMsg = `检查更新异常：${err.message}`;
            showToast(state.updateMsg);
          } finally {
            state.updateBusy = false;
            renderApp();
          }
        },
      }, [ico("refresh", "ck-ico-sm"), el("span", { text: state.updateBusy ? "检查中…" : "立即检查并拉取更新" })]),
      pu.status === "not_git"
        ? el("button", {
            class: "ck-btn-soft ck-btn-sm",
            onclick: () => copyText(repoSwitchCmd, "已复制一键切换自动更新口令"),
          }, [ico("copy", "ck-ico-sm"), el("span", { text: "复制一键切换自动更新口令" })])
        : null,
      pu.status === "dirty"
        ? el("button", {
            class: "ck-btn-soft ck-btn-sm",
            onclick: () => copyText("git -C ~/.gemini/config/plugins/ai-creator-kit status", "已复制查看本地改动命令"),
          }, [ico("copy", "ck-ico-sm"), el("span", { text: "复制查看本地改动命令" })])
        : null,
      el("span", { class: "ck-hint", style: "margin-left:auto;", text: `上次检查：${checkedText}` }),
    ]),
  ]));

  // Stats + Cache + Publish
  wrap.appendChild(el("section", { class: "ck-surface" }, [
    el("h2", { class: "ck-h1", text: "存储与同步" }),
    el("p", { class: "ck-muted", style: "margin-bottom:12px;", text: "本机视频 SSD 缓存上限 1.5 GB（LRU 自动淘汰）；静态缩略图常驻内存秒开。" }),
    el("div", { class: "ck-stat-row", style: "margin-bottom:12px;" }, [
      el("div", { class: "ck-stat-box" }, [
        el("div", { class: "ck-stat-label", text: "灵感库总量" }),
        el("div", { class: "ck-stat-val", text: String(state.gallery?.total || 0) }),
      ]),
      el("div", { class: "ck-stat-box" }, [
        el("div", { class: "ck-stat-label", text: "已缓存视频" }),
        el("div", { class: "ck-stat-val", id: "ck-stat-cached", text: `${stats.cachedCount || 0} 条` }),
      ]),
      el("div", { class: "ck-stat-box" }, [
        el("div", { class: "ck-stat-label", text: "占用空间" }),
        el("div", { class: "ck-stat-val", id: "ck-stat-mb", text: `${stats.totalMb || 0} MB` }),
      ]),
    ]),
    el("div", { class: "ck-row" }, [
      el("button", {
        class: "ck-btn-primary ck-btn-sm",
        disabled: state.pubBusy,
        onclick: async () => {
          state.pubBusy = true;
          state.pubMsg = "正在构建并推送到 GitHub Pages…";
          renderMainOnly();
          try {
            const res = await app.callServerTool({ name: "app_publish_gallery", arguments: { syncUpstream: false } });
            state.pubMsg = res?.isError ? (res.content?.[0]?.text || "发布失败") : "已同步到公开画廊";
            showToast(state.pubMsg);
            await reloadGalleryIndex();
          } catch (err) {
            state.pubMsg = `发布失败：${err.message}`;
          } finally {
            state.pubBusy = false;
            renderMainOnly();
          }
        },
      }, [ico("cloud", "ck-ico-sm"), el("span", { text: state.pubBusy ? "发布中…" : "发布到 GitHub Pages" })]),
      el("button", {
        class: "ck-btn-soft ck-btn-sm",
        onclick: () => safeOpenUrl(state.siteUrl),
      }, [ico("external", "ck-ico-sm"), el("span", { text: "打开公开站" })]),
      el("button", {
        class: "ck-btn-outline ck-btn-sm ck-btn-danger-ghost",
        onclick: async () => {
          const res = await app.callServerTool({ name: "app_clear_video_cache", arguments: {} });
          if (res?.structuredContent) state.cacheStats = res.structuredContent;
          showToast(res?.content?.[0]?.text || "已清理缓存");
          await reloadGalleryIndex();
          renderMainOnly();
        },
      }, [ico("trash", "ck-ico-sm"), el("span", { text: "清理视频缓存" })]),
      state.pubMsg ? el("span", { class: "ck-hint", text: state.pubMsg }) : null,
    ]),
  ]));

  // Add custom item (persisted state.addForm)
  const f = state.addForm;
  const fInput = (key, label, ph, full = false) =>
    el("div", { class: `ck-field ${full ? "is-full" : ""}` }, [
      el("label", { text: label }),
      el("input", { class: "ck-input", value: f[key], placeholder: ph, oninput: (e) => { f[key] = e.target.value; } }),
    ]);

  wrap.appendChild(el("section", { class: "ck-surface" }, [
    el("h2", { class: "ck-h1", text: "新增自建灵感" }),
    el("p", { class: "ck-muted", style: "margin-bottom:12px;", text: "所有字段已自动保存草稿，切换页面不会丢失。" }),
    el("div", { class: "ck-field-grid" }, [
      fInput("title", "标题 *", "例如：晨光窗边生活抓拍"),
      fInput("slug", "Slug *", "英文/数字/-，如 morning-window-01"),
      el("div", { class: "ck-field" }, [
        el("label", { text: "类型" }),
        el("select", { class: "ck-select", onchange: (e) => { f.kind = e.target.value; } }, [
          el("option", { value: "video", text: "视频", selected: f.kind === "video" }),
          el("option", { value: "image", text: "图片", selected: f.kind === "image" }),
          el("option", { value: "remake", text: "爆款复刻", selected: f.kind === "remake" }),
          el("option", { value: "guide", text: "创作方法", selected: f.kind === "guide" }),
        ]),
      ]),
      fInput("ratio", "比例", "9:16 / 16:9 / 3:4"),
      fInput("model", "模型", "如 Seedance 2.0 / GPT Image"),
      fInput("tags", "标签（逗号分隔）", "写实,人像,生活感"),
      fInput("mediaUrl", "直连媒体 URL", "https://...", true),
      fInput("sourceUrl", "原帖链接", "https://...", true),
      el("div", { class: "ck-field is-full" }, [
        el("label", { text: "中文提示词" }),
        el("textarea", { class: "ck-textarea", value: f.promptZh, placeholder: "填写中文提示词…", oninput: (e) => { f.promptZh = e.target.value; } }),
      ]),
      el("div", { class: "ck-field is-full" }, [
        el("label", { text: "备注" }),
        el("input", { class: "ck-input", value: f.notes, placeholder: "亮点说明或踩坑记录", oninput: (e) => { f.notes = e.target.value; } }),
      ]),
    ]),
    el("div", { class: "ck-row", style: "margin-top:12px;" }, [
      el("button", {
        class: "ck-btn-primary ck-btn-sm",
        disabled: state.addBusy,
        onclick: async () => {
          if (!f.slug.trim() || !f.title.trim()) { showToast("请填写标题和 Slug"); return; }
          state.addBusy = true;
          try {
            const res = await app.callServerTool({
              name: "app_add_custom_item",
              arguments: {
                slug: f.slug.trim(),
                title: f.title.trim(),
                kind: f.kind,
                ratio: f.ratio.trim() || undefined,
                model: f.model.trim() || undefined,
                tags: f.tags.trim() || undefined,
                promptZh: f.promptZh.trim() || undefined,
                notes: f.notes.trim() || undefined,
                mediaUrl: f.mediaUrl.trim() || undefined,
                sourceUrl: f.sourceUrl.trim() || undefined,
                needsRef: Boolean(f.needsRef),
                update: true,
              },
            });
            if (res?.isError) { showToast(res.content?.[0]?.text || "保存失败"); return; }
            showToast("已保存自建灵感");
            state.addForm = { ...state.addForm, slug: "", title: "", tags: "", promptZh: "", notes: "", mediaUrl: "", sourceUrl: "" };
            await reloadGalleryIndex();
            renderMainOnly();
          } catch (err) {
            showToast(`保存失败：${err.message}`);
          } finally {
            state.addBusy = false;
          }
        },
      }, [ico("check", "ck-ico-sm"), el("span", { text: "保存到灵感库" })]),
      el("label", { class: "ck-row ck-hint", style: "cursor:pointer;" }, [
        el("input", { type: "checkbox", checked: f.needsRef, onchange: (e) => { f.needsRef = e.target.checked; } }),
        el("span", { text: "需参考垫图" }),
      ]),
    ]),
  ]));

  // Core skills directory
  const skills = state.meta?.skills || [];
  wrap.appendChild(el("section", { class: "ck-surface" }, [
    el("h2", { class: "ck-h1", text: "核心创作技能" }),
    el("div", { class: "ck-skill-list" }, skills.map((sk) =>
      el("div", { class: "ck-skill-row" }, [
        el("div", { class: "ck-skill-info" }, [
          el("div", { class: "ck-row" }, [
            el("span", { class: "ck-skill-name", text: sk.name }),
            el("span", { class: "ck-tag", text: sk.layer }),
          ]),
          el("div", { class: "ck-skill-desc", text: sk.summary }),
        ]),
        el("button", { class: "ck-btn-outline ck-btn-sm", onclick: () => openFileInAuxPane(sk.skillPath) }, [
          ico("file", "ck-ico-sm"),
          el("span", { text: "查看 SKILL" }),
        ]),
      ]),
    )),
  ]));

  body.appendChild(wrap);
  return body;
}

// --- Apple Quick-Look Modal (Persistent shell, zero flicker on ArrowLeft/ArrowRight) ---

function releaseModalVideo() {
  if (!state.modalVideoEl) return;
  try {
    state.modalVideoEl.pause();
    state.modalVideoEl.removeAttribute("src");
    state.modalVideoEl.load();
  } catch {}
  state.modalVideoEl = null;
}

function closeModal() {
  clearTimeout(modalPrefetchTimer);
  releaseModalVideo();
  state.modalSlug = "";
  state.modalItem = null;
  state.modalLoading = false;
  const host = document.getElementById("ck-modal-root");
  if (host) host.innerHTML = "";
  modalShellEls = null;
}

function ensureModalShell() {
  const host = document.getElementById("ck-modal-root");
  if (!host) return null;
  if (modalShellEls && host.contains(modalShellEls.scrim)) return modalShellEls;

  const stage = el("div", { class: "ck-modal-stage" });
  const prevBtn = el("button", { class: "ck-modal-nav is-prev", title: "上一条 (←)", onclick: () => stepModal(-1) }, [ico("left", "ck-ico-lg")]);
  const nextBtn = el("button", { class: "ck-modal-nav is-next", title: "下一条 (→)", onclick: () => stepModal(1) }, [ico("right", "ck-ico-lg")]);
  const titleEl = el("h3", { class: "ck-modal-title" });
  const metaEl = el("div", { class: "ck-modal-meta" });
  const scrollEl = el("div", { class: "ck-modal-scroll ck-scroll" });
  const footEl = el("div", { class: "ck-modal-foot" });
  const closeBtn = el("button", { class: "ck-btn-icon-sm", title: "关闭 (Esc)", onclick: closeModal }, [ico("close", "ck-ico")]);

  const card = el("div", { class: "ck-modal-card", onclick: (e) => e.stopPropagation() }, [
    stage,
    el("div", { class: "ck-modal-side" }, [
      el("div", { class: "ck-modal-head" }, [
        el("div", { class: "ck-modal-title-wrap" }, [titleEl, metaEl]),
        closeBtn,
      ]),
      scrollEl,
      footEl,
    ]),
  ]);
  const scrim = el("div", { class: "ck-modal-scrim", onclick: closeModal }, [card]);
  host.innerHTML = "";
  host.appendChild(scrim);
  modalShellEls = { scrim, stage, prevBtn, nextBtn, titleEl, metaEl, scrollEl, footEl };
  return modalShellEls;
}

function updateModalContent() {
  const s = ensureModalShell();
  if (!s) return;
  const it = state.modalItem;
  if (!it) return;

  releaseModalVideo();
  s.stage.innerHTML = "";
  const idx = state.modalList.findIndex((x) => x.slug === it.slug);
  const canStep = state.modalList.length > 1 && idx >= 0;

  if ((it.kind === "video" || it.kind === "remake") && it.mediaUrl) {
    const vid = el("video", {
      class: "ck-modal-media",
      src: it.mediaUrl,
      poster: it.thumbUrl || it.remoteThumbUrl || undefined,
      autoplay: true,
      loop: true,
      playsinline: true,
      muted: state.modalMuted,
    });
    vid.muted = state.modalMuted;
    vid.playbackRate = state.modalRate;
    vid.addEventListener("play", () => { state.modalPaused = false; syncPlayBtn(); });
    vid.addEventListener("pause", () => { state.modalPaused = true; syncPlayBtn(); });
    state.modalVideoEl = vid;
    s.stage.appendChild(vid);

    const playBtn = el("button", {
      title: "播放/暂停 (Space)",
      onclick: () => {
        if (vid.paused) vid.play().catch(() => {});
        else vid.pause();
      },
    });
    const syncPlayBtn = () => {
      playBtn.innerHTML = "";
      playBtn.appendChild(ico(vid.paused ? "play" : "pause", "ck-ico-sm"));
    };
    syncPlayBtn();

    const muteBtn = el("button", {
      title: "静音切换",
      onclick: () => {
        state.modalMuted = !state.modalMuted;
        vid.muted = state.modalMuted;
        muteBtn.innerHTML = "";
        muteBtn.appendChild(ico(state.modalMuted ? "mute" : "volume", "ck-ico-sm"));
      },
    }, [ico(state.modalMuted ? "mute" : "volume", "ck-ico-sm")]);

    const rateBtns = [0.5, 1, 1.5].map((r) =>
      el("button", {
        class: state.modalRate === r ? "is-active" : "",
        text: `${r}x`,
        onclick: () => {
          state.modalRate = r;
          vid.playbackRate = r;
          rateBtns.forEach((b, bi) => b.classList.toggle("is-active", [0.5, 1, 1.5][bi] === r));
        },
      }),
    );

    s.stage.appendChild(el("div", { class: "ck-modal-controls" }, [
      playBtn,
      muteBtn,
      el("span", { style: "flex:1;" }),
      ...rateBtns,
    ]));
  } else if (it.thumbUrl || it.remoteThumbUrl) {
    const img = el("img", { class: "ck-modal-media", src: it.thumbUrl || it.remoteThumbUrl, alt: it.title });
    if (it.remoteThumbUrl && it.remoteThumbUrl !== img.src) img.dataset.fallbackSrc = it.remoteThumbUrl;
    s.stage.appendChild(img);
  } else {
    s.stage.appendChild(el("div", { class: "ck-card-ph", text: it.title }));
  }

  if (canStep) {
    s.stage.appendChild(s.prevBtn);
    s.stage.appendChild(s.nextBtn);
  }

  s.titleEl.textContent = it.title || it.slug;
  s.metaEl.innerHTML = "";
  const badges = [
    el("span", { class: "ck-tag", text: it.source === "custom" ? "自建" : "Muse" }),
    it.topicZh ? el("span", { class: "ck-tag", text: it.topicZh }) : null,
    it.ratio ? el("span", { class: "ck-tag", text: it.ratio }) : null,
    it.model ? el("span", { class: "ck-tag", text: it.model }) : null,
    it.cached ? el("span", { class: "ck-tag is-ok" }, [el("span", { class: "ck-dot-ok" }), el("span", { text: "本机秒播" })]) : null,
    canStep ? el("span", { class: "ck-tag", text: `${idx + 1} / ${state.modalList.length}` }) : null,
  ].filter(Boolean);
  for (const b of badges) s.metaEl.appendChild(b);

  s.scrollEl.innerHTML = "";
  if (state.modalLoading && !it.promptZh && !it.promptEn) {
    s.scrollEl.appendChild(el("div", { class: "ck-hint", text: "正在读取完整提示词…" }));
  } else {
    const hasZh = Boolean(it.promptZh);
    const hasEn = Boolean(it.promptEn);
    if (hasZh && hasEn) {
      s.scrollEl.appendChild(el("div", { class: "ck-seg", style: "align-self:flex-start;" }, [
        el("button", { class: `ck-seg-btn ${state.modalLang === "zh" ? "is-active" : ""}`, text: "中文", onclick: () => { state.modalLang = "zh"; updateModalContent(); } }),
        el("button", { class: `ck-seg-btn ${state.modalLang === "en" ? "is-active" : ""}`, text: "English", onclick: () => { state.modalLang = "en"; updateModalContent(); } }),
      ]));
    }
    const promptText = state.modalLang === "en" && hasEn ? it.promptEn : (it.promptZh || it.promptEn || "");
    if (promptText) s.scrollEl.appendChild(el("div", { class: "ck-prompt-box", text: promptText }));
    else s.scrollEl.appendChild(el("div", { class: "ck-muted", text: "暂无提示词正文，点击下方按钮可让 AI 拉片反推或整理。" }));
    if (it.notes) {
      s.scrollEl.appendChild(el("div", { class: "ck-surface-soft" }, [
        el("div", { class: "ck-pop-label", text: "备注" }),
        el("div", { class: "ck-muted", style: "white-space:pre-wrap;", text: it.notes }),
      ]));
    }
  }

  s.footEl.innerHTML = "";
  const aiLine = formatAiLine(it);
  const ctaLabel = it.kind === "remake" && it.remakeStatus !== "done"
    ? "发给 AI 拉片复刻"
    : it.kind === "guide" ? "发给 AI 套用" : "发给 AI 改写";
  s.footEl.appendChild(el("button", {
    class: "ck-btn-primary ck-btn-sm",
    onclick: () => sendToChat(aiLine),
  }, [ico("send", "ck-ico-sm"), el("span", { text: ctaLabel })]));
  s.footEl.appendChild(el("button", {
    class: "ck-btn-soft ck-btn-sm",
    onclick: () => attachToNextMessage(aiLine),
  }, [ico("attach", "ck-ico-sm"), el("span", { text: "挂载" })]));
  const copySrc = (state.modalLang === "en" && it.promptEn ? it.promptEn : it.promptZh || it.promptEn || aiLine);
  s.footEl.appendChild(el("button", {
    class: "ck-btn-outline ck-btn-sm",
    onclick: () => copyText(copySrc, "已复制提示词"),
  }, [ico("copy", "ck-ico-sm"), el("span", { text: "复制" })]));
  if (isSafeUrl(it.sourceUrl || it.urlZh)) {
    s.footEl.appendChild(el("button", {
      class: "ck-btn-outline ck-btn-sm",
      onclick: () => safeOpenUrl(it.sourceUrl || it.urlZh),
    }, [ico("external", "ck-ico-sm"), el("span", { text: "原帖" })]));
  }
}

function prefetchNeighbors(slug) {
  const list = state.modalList || [];
  const idx = list.findIndex((x) => x.slug === slug);
  if (idx < 0) return;
  const targets = [list[idx + 1], list[idx - 1]].filter(Boolean);
  for (const t of targets) {
    if (!DETAIL_CACHE.has(t.slug)) {
      app.callServerTool({ name: "app_get_prompt_detail", arguments: { slug: t.slug } })
        .then((res) => { if (res?.structuredContent) DETAIL_CACHE.set(t.slug, res.structuredContent); })
        .catch(() => {});
    }
  }
  const vidSlugs = targets.filter((t) => t.kind === "video" && !t.cached).map((t) => t.slug);
  if (vidSlugs.length > 0) {
    app.callServerTool({ name: "app_prefetch_videos", arguments: { slugs: vidSlugs, maxMb: 25 } }).catch(() => {});
  }
}

function stepModal(delta) {
  if (!state.modalSlug || state.modalList.length <= 1) return;
  const idx = state.modalList.findIndex((x) => x.slug === state.modalSlug);
  if (idx < 0) return;
  const next = state.modalList[(idx + delta + state.modalList.length) % state.modalList.length];
  if (next) openDetail(next.slug, state.modalList);
}

async function openDetail(slug, list = null) {
  if (list) state.modalList = list;
  else if (!state.modalList.some((x) => x.slug === slug)) state.modalList = getFilteredItems();

  state.modalSlug = slug;
  const cached = DETAIL_CACHE.get(slug);
  if (cached) {
    state.modalItem = cached;
    state.modalLoading = false;
    updateModalContent();
  } else {
    state.modalItem = state.itemsBySlug.get(slug) || { slug, title: slug };
    state.modalLoading = true;
    updateModalContent();
    try {
      const res = await app.callServerTool({ name: "app_get_prompt_detail", arguments: { slug } });
      if (res?.structuredContent) {
        DETAIL_CACHE.set(slug, res.structuredContent);
        if (state.modalSlug === slug) {
          state.modalItem = res.structuredContent;
          state.modalLoading = false;
          updateModalContent();
        }
      }
    } catch {
      if (state.modalSlug === slug) {
        state.modalLoading = false;
        updateModalContent();
      }
    }
  }
  clearTimeout(modalPrefetchTimer);
  modalPrefetchTimer = setTimeout(() => prefetchNeighbors(slug), 180);
}

// --- Command Palette (Cmd+K / '/') ---

function buildCmdResults(query) {
  const q = query.trim().toLowerCase();
  const hits = [];
  const actions = [
    { kind: "action", icon: "grid", title: "切换到 灵感库", sub: "视图", run: () => switchTab("gallery") },
    { kind: "action", icon: "film", title: "查看 爆款复刻", sub: "灵感库", run: () => { state.gallerySub = "remake"; switchTab("gallery"); } },
    { kind: "action", icon: "book", title: "查看 创作方法", sub: "灵感库", run: () => { state.gallerySub = "guide"; switchTab("gallery"); } },
    { kind: "action", icon: "inbox", title: "切换到 收集箱", sub: "视图", run: () => switchTab("inbox") },
    { kind: "action", icon: "wand", title: "打开 写实人像拼词", sub: "创作工坊", run: () => { state.craftSub = "realism"; switchTab("craft"); } },
    { kind: "action", icon: "spark", title: "打开 MJ V9 速查", sub: "创作工坊", run: () => { state.craftSub = "mj"; switchTab("craft"); } },
    { kind: "action", icon: "cloud", title: "打开 多平台发布规格", sub: "创作工坊", run: () => { state.craftSub = "publish"; switchTab("craft"); } },
    { kind: "action", icon: "settings", title: "打开 设置与同步", sub: "管理", run: () => switchTab("manage") },
  ];
  for (const a of actions) {
    if (!q || a.title.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q)) hits.push(a);
  }
  const items = state.gallery?.items || [];
  let count = 0;
  for (let i = 0; i < items.length && count < 18; i++) {
    const it = items[i];
    if (q && !it._hay.includes(q)) continue;
    hits.push({
      kind: "item",
      icon: it.kind === "image" ? "image" : it.kind === "guide" ? "book" : "film",
      title: it.title,
      sub: it.topicZh || it.kind,
      run: () => { openDetail(it.slug, items); },
    });
    count += 1;
  }
  return hits;
}

function renderCmdPalette() {
  const host = document.getElementById("ck-cmd-root");
  if (!host) return;
  host.innerHTML = "";
  if (!state.cmdOpen) return;

  const listEl = el("div", { class: "ck-cmd-list ck-scroll" });
  const inputEl = el("input", {
    class: "ck-cmd-input",
    placeholder: "搜索灵感、复刻、创作方法或快捷跳转…",
    value: state.cmdQuery,
  });

  let curHits = [];
  const paintList = () => {
    curHits = buildCmdResults(state.cmdQuery);
    if (state.cmdIdx >= curHits.length) state.cmdIdx = 0;
    listEl.innerHTML = "";
    if (curHits.length === 0) {
      listEl.appendChild(el("div", { class: "ck-empty", style: "padding:24px;", text: "没有匹配结果" }));
      return;
    }
    curHits.forEach((h, i) => {
      listEl.appendChild(el("button", {
        class: `ck-cmd-row ${i === state.cmdIdx ? "is-focus" : ""}`,
        onmousemove: () => {
          if (state.cmdIdx === i) return;
          state.cmdIdx = i;
          listEl.querySelectorAll(".ck-cmd-row").forEach((r, ri) => r.classList.toggle("is-focus", ri === i));
        },
        onclick: () => { closeCmd(); h.run(); },
      }, [
        ico(h.icon, "ck-ico-sm"),
        el("span", { class: "ck-cmd-row-title", text: h.title }),
        el("span", { class: "ck-cmd-row-sub", text: h.sub }),
      ]));
    });
  };

  inputEl.addEventListener("input", (e) => { state.cmdQuery = e.target.value; state.cmdIdx = 0; paintList(); });
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); state.cmdIdx = (state.cmdIdx + 1) % Math.max(1, curHits.length); paintList(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); state.cmdIdx = (state.cmdIdx - 1 + curHits.length) % Math.max(1, curHits.length); paintList(); }
    else if (e.key === "Enter" && curHits[state.cmdIdx]) { e.preventDefault(); const fn = curHits[state.cmdIdx].run; closeCmd(); fn(); }
    else if (e.key === "Escape") { e.preventDefault(); closeCmd(); }
  });

  const scrim = el("div", { class: "ck-cmd-scrim", onclick: (e) => { if (e.target === scrim) closeCmd(); } }, [
    el("div", { class: "ck-cmd-box" }, [
      el("div", { class: "ck-cmd-head" }, [ico("search", "ck-ico"), inputEl, el("span", { class: "ck-kbd", text: "Esc" })]),
      listEl,
    ]),
  ]);
  host.appendChild(scrim);
  paintList();
  queueMicrotask(() => inputEl.focus());
}

function openCmd() {
  closePopovers();
  state.cmdOpen = true;
  state.cmdQuery = "";
  state.cmdIdx = 0;
  renderCmdPalette();
}

function closeCmd() {
  state.cmdOpen = false;
  renderCmdPalette();
}

// --- Shell & Navigation ---

function switchTab(nextTab) {
  closePopovers();
  const n = normTab(nextTab);
  state.tab = n.tab;
  if (n.craftSub) state.craftSub = n.craftSub;
  if (state.isNarrow) state.sideOpen = false;
  renderApp();
  if (state.tab === "inbox" && !state.inboxLoaded) loadInboxData(true);
}

function buildTopbar() {
  const bar = el("header", { class: "ck-topbar" });
  bar.appendChild(el("button", {
    class: "ck-btn-icon",
    title: "展开/收起侧栏",
    onclick: () => toggleSidebar(),
  }, [ico("sidebar", "ck-ico")]));

  if (state.tab === "gallery") {
    bar.appendChild(el("div", { class: "ck-seg" }, [
      el("button", {
        class: `ck-seg-btn ${state.gallerySub === "inspiration" ? "is-active" : ""}`,
        text: "灵感",
        onclick: () => { state.gallerySub = "inspiration"; closePopovers(); renderApp(); },
      }),
      el("button", {
        class: `ck-seg-btn ${state.gallerySub === "remake" ? "is-active" : ""}`,
        text: "复刻",
        onclick: () => { state.gallerySub = "remake"; closePopovers(); renderApp(); },
      }),
      el("button", {
        class: `ck-seg-btn ${state.gallerySub === "guide" ? "is-active" : ""}`,
        text: "方法",
        onclick: () => { state.gallerySub = "guide"; closePopovers(); renderApp(); },
      }),
    ]));
    bar.appendChild(el("div", { class: "ck-topbar-spacer" }));
    const searchInput = el("input", {
      id: "ck-search",
      class: "ck-search-input",
      placeholder: "搜索…",
      value: state.q,
      oninput: (e) => {
        state.q = e.target.value;
        clearBtn.style.display = state.q ? "inline-flex" : "none";
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(renderGalleryResults, 60);
      },
    });
    const clearBtn = el("button", {
      class: "ck-search-clear",
      style: `display:${state.q ? "inline-flex" : "none"};`,
      title: "清空搜索",
      onclick: () => { state.q = ""; searchInput.value = ""; clearBtn.style.display = "none"; renderGalleryResults(); },
    }, [ico("close", "ck-ico-sm")]);
    bar.appendChild(el("div", { class: "ck-search-wrap" }, [
      el("span", { class: "ck-search-ico" }, [ico("search", "ck-ico-sm")]),
      searchInput,
      clearBtn,
    ]));
    if (state.gallerySub !== "guide") {
      bar.appendChild(el("button", {
        class: "ck-btn-icon",
        title: "筛选",
        onclick: (e) => {
          e.stopPropagation();
          state.inboxCfgOpen = false;
          state.filterOpen = !state.filterOpen;
          renderFilterPopover();
        },
      }, [
        ico("filter", "ck-ico"),
        el("span", { id: "ck-filter-dot", class: "ck-filter-dot", style: `display:${activeFilterCount() > 0 ? "block" : "none"};` }),
      ]));
    }
  } else if (state.tab === "inbox") {
    bar.appendChild(el("div", { class: "ck-seg" }, [
      ["unread", "待审"],
      ["approved", "已收录"],
      ["rejected", "已忽略"],
      ["all", "全部"],
    ].map(([k, lbl]) => el("button", {
      class: `ck-seg-btn ${state.inboxFilter === k ? "is-active" : ""}`,
      text: lbl,
      onclick: () => { state.inboxFilter = k; loadInboxData(true); renderApp(); },
    }))));
    bar.appendChild(el("div", { class: "ck-topbar-spacer" }));
    bar.appendChild(el("button", {
      class: "ck-btn-icon",
      title: "拉取待处理元信息",
      onclick: async () => {
        showToast("正在拉取元信息…");
        const res = await app.callServerTool({ name: "app_enrich_inbox", arguments: {} });
        showToast(res?.content?.[0]?.text || "拉取完成");
        await loadInboxData(true);
      },
    }, [ico("refresh", "ck-ico")]));
    bar.appendChild(el("button", {
      class: "ck-btn-icon",
      title: "云端 Worker 设置",
      onclick: (e) => {
        e.stopPropagation();
        state.filterOpen = false;
        state.inboxCfgOpen = !state.inboxCfgOpen;
        renderInboxCfgPopover();
      },
    }, [ico("settings", "ck-ico")]));
  } else if (state.tab === "craft") {
    bar.appendChild(el("div", { class: "ck-seg" }, [
      ["realism", "写实人像"],
      ["mj", "MJ V9 速查"],
      ["publish", "多平台发布"],
    ].map(([k, lbl]) => el("button", {
      class: `ck-seg-btn ${state.craftSub === k ? "is-active" : ""}`,
      text: lbl,
      onclick: () => { state.craftSub = k; renderApp(); },
    }))));
    bar.appendChild(el("div", { class: "ck-topbar-spacer" }));
  } else {
    bar.appendChild(el("span", { class: "ck-topbar-title", text: "设置与同步" }));
    bar.appendChild(el("div", { class: "ck-topbar-spacer" }));
  }

  return bar;
}

function buildSidebar() {
  const unread = state.inboxCounts?.unread || 0;
  const navBtn = (tabId, iconName, label, badge = null) =>
    el("button", {
      class: `ck-nav-item ${state.tab === tabId ? "is-active" : ""}`,
      onclick: () => switchTab(tabId),
    }, [
      ico(iconName, "ck-ico"),
      el("span", { text: label }),
      badge,
    ]);

  return el("aside", { class: "ck-sidebar" }, [
    el("div", { class: "ck-brand" }, [
      logoNode(),
      el("span", { class: "ck-brand-title", text: "AI 创作套件" }),
      el("span", { class: "ck-brand-ver", text: state.meta?.version || "2.1.0" }),
    ]),
    el("nav", { class: "ck-nav" }, [
      navBtn("gallery", "grid", "灵感库", el("span", { class: "ck-nav-badge is-muted", text: state.gallery?.total ? String(state.gallery.total) : "" })),
      navBtn("inbox", "inbox", "收集箱", el("span", {
        class: "ck-nav-badge",
        "data-ck-inbox-badge": "1",
        style: `display:${unread > 0 ? "inline-flex" : "none"};`,
        text: unread > 0 ? String(unread) : "",
      })),
      navBtn("craft", "wand", "创作工坊"),
    ]),
    el("div", { class: "ck-side-foot" }, [
      navBtn("manage", "settings", "设置与同步", (() => {
        const pu = state.meta?.pluginUpdate;
        const showDot = Boolean(pu?.needsRestart || pu?.status === "error" || pu?.status === "dirty");
        return showDot ? el("span", { class: "ck-nav-dot", title: pu.summary || "更新提示" }) : null;
      })()),
      el("button", { class: "ck-cmd-trigger", onclick: openCmd }, [
        ico("search", "ck-ico-sm"),
        el("span", { text: "快速检索" }),
        el("span", { class: "ck-kbd", text: "⌘K" }),
      ]),
    ]),
  ]);
}

function buildUpdateBanner() {
  const pu = state.meta?.pluginUpdate;
  if (!pu?.needsRestart || state.updateBannerDismissed) return null;
  const ver = pu.version || state.meta?.version || "";
  return el("div", { id: "ck-update-banner", class: "ck-update-banner", role: "status" }, [
    ico("refresh", "ck-ico-sm"),
    el("span", {
      class: "ck-update-banner-text",
      text: `已自动更新到 v${ver}，重启 Antigravity 即可启用最新后端`,
    }),
    el("button", {
      class: "ck-btn-icon-sm",
      title: "关闭提示",
      onclick: () => {
        state.updateBannerDismissed = true;
        const bn = document.getElementById("ck-update-banner");
        if (bn) bn.remove();
      },
    }, [ico("close", "ck-ico-sm")]),
  ]);
}

function renderMainOnly() {
  const main = document.getElementById("ck-main");
  if (!main) { renderApp(); return; }
  const oldBody = document.getElementById("ck-body");
  let nextBody;
  if (state.tab === "inbox") nextBody = buildInboxView();
  else if (state.tab === "craft") nextBody = buildCraftView();
  else if (state.tab === "manage") nextBody = buildManageView();
  else nextBody = buildGalleryView();
  if (oldBody) main.replaceChild(nextBody, oldBody);
  else main.appendChild(nextBody);
}

function renderApp() {
  const root = document.getElementById("root");
  if (!root) return;

  const shell = el("div", {
    id: "ck-shell",
    class: `ck-shell ${state.isNarrow ? "is-narrow" : ""} ${state.sideOpen ? "is-side-open" : ""}`,
  }, [
    el("div", { class: "ck-side-scrim", onclick: () => toggleSidebar(false) }),
    buildSidebar(),
    el("div", { id: "ck-main", class: "ck-main" }, [
      buildTopbar(),
      buildUpdateBanner(),
      state.tab === "inbox" ? buildInboxView()
        : state.tab === "craft" ? buildCraftView()
        : state.tab === "manage" ? buildManageView()
        : buildGalleryView(),
    ]),
  ]);

  root.innerHTML = "";
  root.appendChild(shell);
  if (!document.getElementById("ck-popover-root")) document.body.appendChild(el("div", { id: "ck-popover-root" }));
  if (!document.getElementById("ck-modal-root")) document.body.appendChild(el("div", { id: "ck-modal-root" }));
  if (!document.getElementById("ck-cmd-root")) document.body.appendChild(el("div", { id: "ck-cmd-root" }));
  updateUnreadBadges();
  if (state.filterOpen) renderFilterPopover();
  if (state.inboxCfgOpen) renderInboxCfgPopover();
  if (state.cmdOpen) renderCmdPalette();
  if (state.modalSlug && state.modalItem) updateModalContent();
}

// --- Data loading (Non-blocking startup!) ---

async function reloadGalleryIndex() {
  const res = await app.callServerTool({ name: "app_get_gallery_index", arguments: {} });
  if (res?.structuredContent) {
    state.gallery = res.structuredContent;
    prepareGalleryItems(res.structuredContent.items || []);
    if (res.structuredContent.siteUrl) state.siteUrl = res.structuredContent.siteUrl;
    if (res.structuredContent.cacheStats) state.cacheStats = res.structuredContent.cacheStats;
    DETAIL_CACHE.clear();
  }
}

async function loadInboxData(rerenderIfActive = false) {
  if (state.inboxBusy) return;
  state.inboxBusy = true;
  try {
    const res = await app.callServerTool({
      name: "app_get_inbox",
      arguments: { status: state.inboxFilter, limit: 80 },
    });
    if (res?.structuredContent?.ok) {
      const sc = res.structuredContent;
      state.inboxItems = sc.items || [];
      state.inboxCounts = sc.counts || state.inboxCounts;
      state.inboxMode = sc.mode || "local";
      state.inboxConfigured = Boolean(sc.configured);
      state.inboxWorkerUrl = sc.workerUrl || "";
      state.inboxLoaded = true;
      updateUnreadBadges();
      if (rerenderIfActive && state.tab === "inbox") renderMainOnly();
    }
  } catch {
    state.inboxLoaded = true;
  } finally {
    state.inboxBusy = false;
  }
}

async function loadAllData() {
  const [idxRes, metaRes] = await Promise.all([
    app.callServerTool({ name: "app_get_gallery_index", arguments: {} }),
    app.callServerTool({ name: "app_get_studio_meta", arguments: {} }),
  ]);
  if (idxRes?.structuredContent) {
    state.gallery = idxRes.structuredContent;
    prepareGalleryItems(idxRes.structuredContent.items || []);
    if (idxRes.structuredContent.siteUrl) state.siteUrl = idxRes.structuredContent.siteUrl;
    if (idxRes.structuredContent.cacheStats) state.cacheStats = idxRes.structuredContent.cacheStats;
  }
  if (metaRes?.structuredContent) {
    state.meta = metaRes.structuredContent;
  }
  state.loading = false;
  renderApp();
  const pu = state.meta?.pluginUpdate;
  if (pu?.status === "updated" && !pu.needsRestart && pu.to && state.updateToastShownKey !== pu.to) {
    state.updateToastShownKey = pu.to;
    showToast(`已自动更新到 v${pu.version || state.meta?.version || ""} 并立即生效`);
  }
  // Fire inbox fetch asynchronously in background so startup never blocks on Worker network
  loadInboxData(true);
}

// --- Global Listeners ---

// CSP-safe capture-phase image fallback handler (no inline onerror)
document.addEventListener("error", (e) => {
  const target = e.target;
  if (target && target.tagName === "IMG" && target.dataset.fallbackSrc) {
    const next = target.dataset.fallbackSrc;
    delete target.dataset.fallbackSrc;
    target.src = next;
  }
}, true);

document.addEventListener("click", () => {
  if (state.filterOpen || state.inboxCfgOpen) closePopovers();
});

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const narrow = window.innerWidth < 780;
    if (narrow !== state.isNarrow) {
      state.isNarrow = narrow;
      state.sideOpen = !narrow;
      const shell = document.getElementById("ck-shell");
      if (shell) {
        shell.classList.toggle("is-narrow", narrow);
        shell.classList.toggle("is-side-open", state.sideOpen);
      }
    }
    if (state.tab === "gallery" && state.gallerySub !== "guide" && !state.loading) {
      const cols = getMasonryCols();
      if (cols !== lastMasonryCols) renderGalleryResults();
    }
  }, 120);
});

document.addEventListener("keydown", (e) => {
  const tag = (document.activeElement && document.activeElement.tagName) || "";
  const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (state.cmdOpen) closeCmd();
    else openCmd();
    return;
  }
  if (!inInput && !state.modalSlug && !state.cmdOpen && e.key === "/") {
    e.preventDefault();
    openCmd();
    return;
  }
  if (e.key === "Escape") {
    if (state.cmdOpen) { closeCmd(); return; }
    if (state.modalSlug) { closeModal(); return; }
    if (state.filterOpen || state.inboxCfgOpen) { closePopovers(); return; }
  }
  if (!state.modalSlug || inInput) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); stepModal(-1); }
  else if (e.key === "ArrowRight") { e.preventDefault(); stepModal(1); }
  else if (e.key === " " && state.modalVideoEl) {
    e.preventDefault();
    if (state.modalVideoEl.paused) state.modalVideoEl.play().catch(() => {});
    else state.modalVideoEl.pause();
  }
});

// Initial paint
renderApp();

// Register host callbacks BEFORE connect()
app.ontoolinput = ({ arguments: args }) => {
  if (args?.tab) {
    const n = normTab(args.tab);
    state.tab = n.tab;
    if (n.craftSub) state.craftSub = n.craftSub;
  }
  if (typeof args?.query === "string") state.q = args.query;
};
app.ontoolresult = (result) => {
  const sc = result?.structuredContent;
  if (sc?.tab) {
    const n = normTab(sc.tab);
    state.tab = n.tab;
    if (n.craftSub) state.craftSub = n.craftSub;
  }
  if (typeof sc?.query === "string" && sc.query) state.q = sc.query;
  if (sc?.slug) queueMicrotask(() => openDetail(sc.slug));
  if (!state.loading) renderApp();
};
app.onhostcontextchanged = (ctx) => applyTheme(ctx);

await app.connect();
applyTheme(app.getHostContext());
state.caps = app.getHostCapabilities() || {};

try {
  await loadAllData();
} catch (err) {
  state.loading = false;
  renderApp();
  showToast(`加载数据失败：${err.message}`);
}
