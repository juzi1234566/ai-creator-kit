#!/usr/bin/env python3
"""Sync awesome-muse-prompts JSON + thumbnails + merge custom_prompts.json + build cinema gallery.html."""

from __future__ import annotations

import argparse
import json
import re
import struct
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent.parent
RES_DIR = SKILL_ROOT / "resources"
THUMBS_DIR = RES_DIR / "thumbs"
PROMPTS_JSON = RES_DIR / "prompts.json"
CUSTOM_JSON = RES_DIR / "custom_prompts.json"
GALLERY_HTML = RES_DIR / "gallery.html"

RAW_BASE = "https://raw.githubusercontent.com/museaigen/awesome-muse-prompts/main"
PROMPTS_URL = f"{RAW_BASE}/data/prompts.json"
HEADERS = {"User-Agent": "Mozilla/5.0"}

TOPIC_ZH_FALLBACK = {
    "fashion-closeup-video": "时尚特写",
    "selfie-vlog-video": "自拍Vlog",
    "boyfriend-pov-video": "男友POV",
    "80s-90s-retro-video": "80/90年代怀旧",
    "cinematic-story-drama": "电影剧情短片",
    "transitions-outfit-change": "转场与换装",
    "documentary-landscapes": "纪实风景",
    "dance-choreography": "舞蹈编排",
    "ancient-chinese-aesthetics": "古风东方美学",
    "untagged_other": "其他精选",
    "custom-video": "自建·视频灵感",
    "custom-image": "自建·图片风格",
    "custom-remake": "自建·爆款复刻",
    "custom-craft": "自建·创作方法",
}

REF_RE = re.compile(
    r"((?<!无需)(?<!不需要)(?<!不用)(?<!无)参考图|首帧|大头照|三视图|输入图像|输入图片|@图片|first\s+frame|"
    r"(?<!no\s)reference\s+image|input\s+image|identity\s+lock|我和30年后的自己|保留人物容貌|保持其相似度|图\s*1|图\s*2)",
    re.I,
)
AGENT_NOTE_RE = re.compile(r"(生成后放大检查|验收逐项核对|交付说明|再交付)", re.I)


def detect_ext(data: bytes) -> str:
    if data[:2] == b"\xff\xd8":
        return ".jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return ""


def parse_ratio_fallback(ratio: str) -> tuple[int, int]:
    m = re.match(r"^\s*(\d+(?:\.\d+)?)\s*[:xX/]\s*(\d+(?:\.\d+)?)\s*$", ratio or "")
    if m:
        rw, rh = float(m.group(1)), float(m.group(2))
        if rw > 0 and rh > 0:
            if rw >= rh:
                return (1200, max(300, int(round(1200 * rh / rw))))
            return (max(300, int(round(1200 * rw / rh))), 1200)
    return (900, 1200)


def _jpeg_size(data: bytes) -> tuple[int, int] | None:
    if len(data) < 4 or data[0:2] != b"\xff\xd8":
        return None
    i = 2
    sof_markers = {
        0xC0, 0xC1, 0xC2, 0xC3,
        0xC5, 0xC6, 0xC7,
        0xC9, 0xCA, 0xCB,
        0xCD, 0xCE, 0xCF,
    }
    n = len(data)
    while i < n:
        while i < n and data[i] != 0xFF:
            i += 1
        while i < n and data[i] == 0xFF:
            i += 1
        if i >= n:
            break
        marker = data[i]
        i += 1
        if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
            continue
        if i + 2 > n:
            break
        seg_len = struct.unpack(">H", data[i:i + 2])[0]
        if seg_len < 2 or i + seg_len > n:
            break
        if marker in sof_markers and seg_len >= 7:
            h, w = struct.unpack(">HH", data[i + 3:i + 7])
            if w > 0 and h > 0:
                return (w, h)
        i += seg_len
    return None


def _png_size(data: bytes) -> tuple[int, int] | None:
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR":
        w, h = struct.unpack(">II", data[16:24])
        if w > 0 and h > 0:
            return (w, h)
    return None


def _webp_size(data: bytes) -> tuple[int, int] | None:
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return None
    chunk = data[12:16]
    if chunk == b"VP8X" and len(data) >= 30:
        w = 1 + int.from_bytes(data[24:27], "little")
        h = 1 + int.from_bytes(data[27:30], "little")
        if w > 0 and h > 0:
            return (w, h)
    if chunk == b"VP8L" and len(data) >= 25 and data[20] == 0x2F:
        b0, b1, b2, b3 = data[21], data[22], data[23], data[24]
        w = 1 + (((b1 & 0x3F) << 8) | b0)
        h = 1 + (((b3 & 0x0F) << 10) | (b2 << 2) | ((b1 & 0xC0) >> 6))
        if w > 0 and h > 0:
            return (w, h)
    if chunk == b"VP8 " and len(data) >= 30 and data[23:26] == b"\x9d\x01\x2a":
        w, h = struct.unpack("<HH", data[26:30])
        w &= 0x3FFF
        h &= 0x3FFF
        if w > 0 and h > 0:
            return (w, h)
    return None


def get_image_size(path: Path | None, ratio_hint: str = "") -> tuple[int, int, bool]:
    """Return (w, h, exact_flag) using pure Python header parsing."""
    if path and path.exists():
        try:
            data = path.read_bytes()
            sz = _jpeg_size(data) or _png_size(data) or _webp_size(data)
            if sz:
                return (sz[0], sz[1], True)
        except Exception:
            pass
    w, h = parse_ratio_fallback(ratio_hint)
    return (w, h, False)


def fetch_bytes(url: str, timeout: int = 20) -> bytes:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def find_cached_thumb(slug: str) -> str:
    for ext in (".jpg", ".png", ".webp"):
        p = THUMBS_DIR / f"{slug}{ext}"
        if p.exists() and p.stat().st_size > 1000:
            return p.name
    return ""


def download_thumb(item: dict, force_refresh: bool = False) -> tuple[str, str, str]:
    slug = item["slug"]
    cached = find_cached_thumb(slug)
    if cached and not force_refresh:
        return slug, cached, "cached"
    cands = []
    cu = item.get("coverUrl") or ""
    if cu:
        cands.append(cu)
    lt = (item.get("localThumb") or "").lstrip("/")
    if lt:
        cands.append(f"{RAW_BASE}/{lt}")
    last_err = "no url"
    for u in cands:
        try:
            b = fetch_bytes(u, timeout=20)
            ext = detect_ext(b)
            if ext and len(b) > 1000:
                fname = f"{slug}{ext}"
                target = THUMBS_DIR / fname
                target.write_bytes(b)
                for old_ext in (".jpg", ".png", ".webp"):
                    if old_ext != ext:
                        old_p = THUMBS_DIR / f"{slug}{old_ext}"
                        if old_p.exists():
                            old_p.unlink()
                return slug, fname, "downloaded"
        except Exception as e:
            last_err = str(e)
    if cached:
        return slug, cached, f"kept-cached ({last_err})"
    return slug, "", f"FAIL: {last_err}"


def load_custom_data() -> dict:
    if not CUSTOM_JSON.exists():
        return {"updatedAt": "", "topics": [], "prompts": []}
    try:
        return json.loads(CUSTOM_JSON.read_text(encoding="utf-8"))
    except Exception as e:
        print(f"Warning: failed to read {CUSTOM_JSON}: {e}")
        return {"updatedAt": "", "topics": [], "prompts": []}


def resolve_custom_thumb(x: dict) -> str:
    lt = (x.get("localThumb") or "").strip()
    if lt:
        name = Path(lt).name
        if (THUMBS_DIR / name).exists():
            return name
    slug = x.get("slug") or ""
    for prefix in (f"custom_{slug}", slug):
        for ext in (".jpg", ".png", ".webp"):
            p = THUMBS_DIR / f"{prefix}{ext}"
            if p.exists():
                return p.name
    return ""


HTML_TEMPLATE = r"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<link rel="dns-prefetch" href="https://img.museaigen.com" />
<link rel="preconnect" href="https://img.museaigen.com" crossorigin />
<link rel="dns-prefetch" href="https://video.twimg.com" />
<link rel="preconnect" href="https://video.twimg.com" crossorigin />
<title>AI 灵感画廊 · 视频 / 图片 / 创作方法</title>
<meta name="description" content="电影级暗色瀑布流 AI 视频与生图灵感画廊，支持直连播片、0.5x 慢放拉片、灵感篮多选打包给 AI 与自建灵感持续扩充。" />
<style>
  :root {
    --bg: #08090c;
    --bg-elev: #111318;
    --bg-elev2: #181b22;
    --stage: #050608;
    --border: rgba(255, 255, 255, 0.08);
    --border-strong: rgba(255, 255, 255, 0.16);
    --text: #f2f4f8;
    --muted: #8f96a3;
    --muted-2: #646b78;
    --accent: #f5b942;
    --accent-soft: rgba(245, 185, 66, 0.14);
    --ok: #34d399;
    --warn: #fb923c;
    --video: #38bdf8;
    --guide: #c084fc;
    --radius: 14px;
    --topbar-h: 56px;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
    overflow-x: hidden;
  }
  button, input, a { font-family: inherit; }
  [hidden] { display: none !important; }

  /* ---------- Sticky Single-Row Top Bar (56px) ---------- */
  .topbar {
    position: sticky;
    top: 0;
    z-index: 40;
    height: var(--topbar-h);
    background: rgba(8, 9, 12, 0.86);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--border);
  }
  .topbar-inner {
    max-width: 1920px;
    height: 100%;
    margin: 0 auto;
    padding: 0 18px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    cursor: pointer;
    user-select: none;
  }
  .brand-mark {
    width: 22px;
    height: 22px;
    border-radius: 6px;
    background: linear-gradient(135deg, #f5b942 0%, #f97316 100%);
    box-shadow: 0 0 16px rgba(245, 185, 66, 0.25);
    display: grid;
    place-items: center;
    color: #0b0c0f;
    font-size: 12px;
    font-weight: 900;
  }
  .brand-title {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.2px;
    white-space: nowrap;
  }
  .brand-count {
    font-size: 11px;
    font-weight: 600;
    color: var(--muted);
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid var(--border);
    padding: 1px 6px;
    border-radius: 999px;
  }

  .search-box {
    position: relative;
    flex: 1 1 200px;
    max-width: 440px;
    min-width: 110px;
  }
  .search-box svg {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    width: 14px;
    height: 14px;
    color: var(--muted-2);
    pointer-events: none;
  }
  .search-box input {
    width: 100%;
    height: 34px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--text);
    font-size: 13px;
    padding: 0 30px 0 32px;
    outline: none;
    transition: border-color .15s, background .15s;
  }
  .search-box input::placeholder { color: var(--muted-2); }
  .search-box input:focus {
    border-color: rgba(245, 185, 66, 0.6);
    background: rgba(255, 255, 255, 0.08);
  }
  .search-clear {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 22px;
    height: 22px;
    border: 0;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: var(--muted);
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  .search-clear:hover { color: #fff; background: rgba(255, 255, 255, 0.16); }

  .top-controls {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .seg {
    display: inline-flex;
    align-items: center;
    padding: 2px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.045);
    border: 1px solid var(--border);
  }
  .seg button {
    border: 0;
    background: transparent;
    color: var(--muted);
    font-size: 12px;
    padding: 4px 10px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    transition: color .14s, background .14s;
  }
  .seg button:hover { color: var(--text); }
  .seg button.active {
    background: rgba(255, 255, 255, 0.13);
    color: #fff;
    font-weight: 600;
  }

  .nav-btn {
    height: 32px;
    padding: 0 11px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.045);
    color: #d6dae2;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    transition: border-color .14s, background .14s, color .14s;
  }
  .nav-btn:hover { border-color: var(--border-strong); color: #fff; }
  .nav-btn.open { border-color: rgba(245, 185, 66, 0.55); color: var(--accent); background: var(--accent-soft); }
  .nav-btn.basket-has {
    border-color: rgba(245, 185, 66, 0.65);
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .filter-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }

  /* Lightweight expandable filter drawer */
  .filter-drawer {
    position: fixed;
    top: calc(var(--topbar-h) + 6px);
    right: 18px;
    z-index: 45;
    width: min(420px, calc(100vw - 24px));
    background: rgba(17, 19, 24, 0.97);
    backdrop-filter: blur(18px);
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    padding: 14px 16px;
    box-shadow: 0 20px 54px rgba(0, 0, 0, 0.65);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .fd-group { display: flex; flex-direction: column; gap: 6px; }
  .fd-label { font-size: 11px; color: var(--muted); letter-spacing: 0.3px; }
  .fd-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .fd-chip {
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.04);
    color: #c9cfd9;
    font-size: 12px;
    padding: 4px 10px;
    border-radius: 999px;
    cursor: pointer;
  }
  .fd-chip:hover { border-color: var(--border-strong); color: #fff; }
  .fd-chip.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #111;
    font-weight: 600;
  }
  .fd-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 8px;
    border-top: 1px solid var(--border);
    gap: 10px;
  }
  .fd-reset {
    border: 0;
    background: transparent;
    color: var(--muted);
    font-size: 12px;
    cursor: pointer;
    text-decoration: underline;
    padding: 0;
  }
  .fd-reset:hover { color: #fff; }

  /* ---------- Non-Sticky Horizontal Topic Bar ---------- */
  .topic-strip {
    max-width: 1920px;
    margin: 0 auto;
    padding: 12px 18px 4px;
    display: flex;
    align-items: center;
    gap: 7px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .topic-strip::-webkit-scrollbar { display: none; }
  .t-chip {
    flex-shrink: 0;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.03);
    color: #b4bac6;
    font-size: 12px;
    padding: 5px 12px;
    border-radius: 999px;
    cursor: pointer;
    transition: all .14s;
    white-space: nowrap;
  }
  .t-chip:hover { border-color: var(--border-strong); color: var(--text); }
  .t-chip.active {
    background: #f2f4f8;
    border-color: #f2f4f8;
    color: #0b0c0f;
    font-weight: 600;
  }
  .t-chip .cnt {
    opacity: 0.6;
    font-size: 11px;
    margin-left: 3px;
  }

  /* ---------- Main Masonry Canvas ---------- */
  main {
    max-width: 1920px;
    margin: 0 auto;
    padding: 10px 18px 64px;
  }
  .result-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
    font-size: 12px;
    color: var(--muted-2);
  }
  .active-tag-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: var(--accent-soft);
    color: var(--accent);
    border: 1px solid rgba(245, 185, 66, 0.35);
    border-radius: 999px;
    padding: 2px 9px;
    font-size: 11px;
    cursor: pointer;
  }

  .masonry {
    display: flex;
    align-items: flex-start;
    gap: 14px;
  }
  .masonry-col {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .card {
    display: flex;
    flex-direction: column;
    cursor: pointer;
    min-width: 0;
  }
  .media-wrap {
    position: relative;
    width: 100%;
    border-radius: var(--radius);
    overflow: hidden;
    background: #12141a;
    border: 1px solid rgba(255, 255, 255, 0.05);
    transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
  }
  .card:hover .media-wrap {
    transform: translateY(-2px);
    border-color: rgba(255, 255, 255, 0.16);
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);
  }
  .media-wrap img,
  .media-wrap video.hover-vid {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .media-wrap video.hover-vid {
    z-index: 2;
    opacity: 0;
    transition: opacity .2s ease;
    pointer-events: none;
  }
  .media-wrap video.hover-vid.ready { opacity: 1; }

  .hover-loading {
    position: absolute;
    left: 10px;
    bottom: 10px;
    z-index: 3;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.25);
    border-top-color: #fff;
    animation: spin .7s linear infinite;
    pointer-events: none;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* Minimal corner indicators (never cover faces) */
  .play-pill {
    position: absolute;
    right: 8px;
    bottom: 8px;
    z-index: 4;
    padding: 3px 7px;
    border-radius: 7px;
    background: rgba(8, 9, 12, 0.62);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: rgba(255, 255, 255, 0.92);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.2px;
    pointer-events: none;
  }
  .guide-pill {
    position: absolute;
    right: 8px;
    bottom: 8px;
    z-index: 4;
    padding: 3px 7px;
    border-radius: 7px;
    background: rgba(126, 34, 206, 0.68);
    backdrop-filter: blur(8px);
    color: #fff;
    font-size: 10px;
    font-weight: 600;
    pointer-events: none;
  }
  .guide-card-face {
    width: 100%;
    height: 100%;
    background: linear-gradient(150deg, #1b1528 0%, #11131a 60%, #181a24 100%);
    padding: 18px 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .guide-card-face .g-label {
    font-size: 11px;
    color: var(--guide);
    font-weight: 600;
  }
  .guide-card-face .g-excerpt {
    font-size: 12.5px;
    color: #d6dae2;
    line-height: 1.55;
    display: -webkit-box;
    -webkit-line-clamp: 5;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .card-add {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 5;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.22);
    background: rgba(8, 9, 12, 0.68);
    backdrop-filter: blur(8px);
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    line-height: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
    opacity: 0;
    transform: scale(0.92);
    transition: opacity .15s, transform .15s, background .15s, border-color .15s;
  }
  .card:hover .card-add,
  .card-add.saved,
  .card-add:focus-visible {
    opacity: 1;
    transform: scale(1);
  }
  .card-add.saved {
    background: var(--accent);
    border-color: var(--accent);
    color: #111;
    font-size: 13px;
    font-weight: 800;
  }
  @media (hover: none) {
    .card-add { opacity: 0.88; transform: scale(1); }
  }

  .card-meta {
    padding: 8px 3px 2px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .card-title {
    font-size: 13px;
    font-weight: 600;
    color: #eceff5;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .card-sub {
    font-size: 11px;
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dot.pure { background: var(--ok); }
  .dot.ref { background: var(--warn); }
  .dot.custom { background: var(--accent); }

  /* Empty state */
  .empty {
    margin: 48px auto;
    max-width: 520px;
    text-align: center;
    padding: 40px 28px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.025);
    border: 1px dashed var(--border-strong);
  }
  .empty-icon { font-size: 32px; margin-bottom: 10px; }
  .empty h3 { margin: 0 0 8px; font-size: 17px; color: var(--text); }
  .empty p { margin: 0; font-size: 13.5px; color: var(--muted); line-height: 1.65; }
  .empty .hint-cmd {
    margin-top: 14px;
    display: inline-block;
    padding: 8px 14px;
    border-radius: 10px;
    background: var(--accent-soft);
    border: 1px solid rgba(245, 185, 66, 0.35);
    color: var(--accent);
    font-size: 13px;
    font-weight: 500;
  }

  /* ---------- Cinema Split Modal ---------- */
  dialog.cinema {
    border: 1px solid var(--border-strong);
    border-radius: 18px;
    background: var(--bg-elev);
    color: var(--text);
    padding: 0;
    width: min(1160px, calc(100vw - 44px));
    max-width: calc(100vw - 44px);
    height: min(820px, calc(100vh - 44px));
    max-height: calc(100vh - 44px);
    box-shadow: 0 32px 96px rgba(0, 0, 0, 0.85);
    overflow: hidden;
  }
  dialog.cinema::backdrop {
    background: rgba(4, 5, 7, 0.84);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }
  .modal-grid {
    display: grid;
    grid-template-columns: minmax(340px, 1.15fr) minmax(320px, 0.95fr);
    height: 100%;
    overflow: hidden;
  }
  .modal-grid.text-only { grid-template-columns: 1fr; }

  .stage {
    position: relative;
    background: var(--stage);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-right: 1px solid var(--border);
  }
  .stage-viewport {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 14px;
    overflow: hidden;
  }
  .stage-viewport video,
  .stage-viewport img {
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    border-radius: 10px;
    object-fit: contain;
    background: #000;
  }
  .stage-viewport img.zoomable { cursor: zoom-in; }

  .stage-spinner {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    pointer-events: none;
    z-index: 4;
  }
  .spinner-ring {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.16);
    border-top-color: var(--accent);
    animation: spin .8s linear infinite;
  }
  .unmute-pill {
    position: absolute;
    top: 22px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 6;
    border: 1px solid rgba(245, 185, 66, 0.5);
    background: rgba(8, 9, 12, 0.82);
    backdrop-filter: blur(8px);
    color: var(--accent);
    font-size: 12px;
    font-weight: 600;
    padding: 6px 12px;
    border-radius: 999px;
    cursor: pointer;
  }
  .vid-err-banner {
    position: absolute;
    left: 18px;
    right: 18px;
    bottom: 18px;
    z-index: 6;
    background: rgba(20, 22, 29, 0.92);
    border: 1px solid rgba(251, 146, 60, 0.45);
    color: #fdba74;
    padding: 10px 12px;
    border-radius: 10px;
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .vid-err-banner a { color: var(--accent); font-weight: 600; text-decoration: none; white-space: nowrap; }

  .stage-bar {
    flex-shrink: 0;
    min-height: 44px;
    padding: 6px 14px;
    border-top: 1px solid var(--border);
    background: rgba(12, 14, 19, 0.9);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 12px;
  }
  .stage-bar-group {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .sb-btn {
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.05);
    color: #d0d5df;
    font-size: 11.5px;
    padding: 4px 9px;
    border-radius: 7px;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .sb-btn:hover { border-color: var(--border-strong); color: #fff; }
  .sb-btn.active {
    background: var(--accent-soft);
    border-color: rgba(245, 185, 66, 0.55);
    color: var(--accent);
    font-weight: 600;
  }

  .nav-arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 7;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(8, 9, 12, 0.62);
    backdrop-filter: blur(8px);
    color: #fff;
    font-size: 22px;
    line-height: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: background .15s, border-color .15s;
  }
  .nav-arrow:hover { background: rgba(24, 27, 34, 0.9); border-color: rgba(255, 255, 255, 0.35); }
  .nav-arrow.prev { left: 10px; }
  .nav-arrow.next { right: 10px; }

  /* Right workbench */
  .workbench {
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
    min-height: 0;
  }
  .wb-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }
  .wb-title {
    margin: 0;
    font-size: 19px;
    font-weight: 700;
    line-height: 1.3;
  }
  .wb-meta {
    margin-top: 5px;
    font-size: 12px;
    color: var(--muted);
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  .close-btn {
    flex-shrink: 0;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.04);
    color: var(--muted);
    width: 30px;
    height: 30px;
    border-radius: 50%;
    font-size: 16px;
    line-height: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .close-btn:hover { color: #fff; border-color: var(--border-strong); }

  .note-box {
    font-size: 12.5px;
    line-height: 1.55;
    padding: 9px 12px;
    border-radius: 10px;
  }
  .note-box.ok {
    background: rgba(52, 211, 153, 0.1);
    border: 1px solid rgba(52, 211, 153, 0.3);
    color: #6ee7b7;
  }
  .note-box.warn {
    background: rgba(251, 146, 60, 0.1);
    border: 1px solid rgba(251, 146, 60, 0.32);
    color: #fdba74;
  }
  .note-box.craft {
    background: rgba(192, 132, 252, 0.1);
    border: 1px solid rgba(192, 132, 252, 0.32);
    color: #e9d5ff;
    white-space: pre-wrap;
  }

  .action-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .btn {
    border: 1px solid var(--border);
    background: var(--bg-elev2);
    color: var(--text);
    border-radius: 9px;
    padding: 8px 13px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: border-color .14s, background .14s, transform .1s;
    white-space: nowrap;
  }
  .btn:hover { border-color: var(--border-strong); background: #20242e; }
  .btn.primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #0e0f13;
    font-weight: 700;
  }
  .btn.primary:hover { background: #f8c45c; border-color: #f8c45c; }
  .btn.saved {
    background: var(--accent-soft);
    border-color: rgba(245, 185, 66, 0.55);
    color: var(--accent);
    font-weight: 600;
  }
  .btn.sm {
    padding: 5px 10px;
    font-size: 12px;
    border-radius: 8px;
    color: #c8ced8;
  }
  .btn.sm.active-lang {
    border-color: rgba(245, 185, 66, 0.65);
    color: var(--accent);
    background: var(--accent-soft);
  }

  .prompt-area {
    flex: 1 1 auto;
    min-height: 180px;
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    background: #0b0d12;
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 15px 16px;
    font-size: 13.5px;
    line-height: 1.75;
    color: #e6e9f0;
    font-family: ui-monospace, SFMono-Regular, Menlo, "PingFang SC", monospace;
    overflow-y: auto;
  }
  .wb-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 2px;
  }
  .wb-tag {
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.03);
    color: #b5bcc8;
    font-size: 11.5px;
    padding: 3px 9px;
    border-radius: 999px;
    cursor: pointer;
  }
  .wb-tag:hover { border-color: var(--accent); color: var(--accent); }
  .kb-hint {
    font-size: 11px;
    color: var(--muted-2);
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  /* ---------- Basket Modal ---------- */
  dialog.basket {
    border: 1px solid var(--border-strong);
    border-radius: 16px;
    background: var(--bg-elev);
    color: var(--text);
    padding: 0;
    width: min(580px, calc(100vw - 32px));
    max-height: calc(100vh - 64px);
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.8);
  }
  dialog.basket::backdrop {
    background: rgba(4, 5, 7, 0.78);
    backdrop-filter: blur(6px);
  }
  .bk-head {
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .bk-head h3 { margin: 0; font-size: 16px; }
  .bk-list {
    padding: 12px 20px;
    max-height: 50vh;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .bk-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid var(--border);
  }
  .bk-thumb {
    width: 48px;
    height: 48px;
    border-radius: 7px;
    object-fit: cover;
    background: #1a1d24;
    flex-shrink: 0;
  }
  .bk-info { flex: 1 1 auto; min-width: 0; }
  .bk-title {
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
  }
  .bk-title:hover { color: var(--accent); }
  .bk-sub { font-size: 11px; color: var(--muted); }
  .bk-foot {
    padding: 14px 20px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%) translateY(10px);
    background: #f2f4f8;
    color: #0a0c10;
    font-weight: 700;
    padding: 9px 18px;
    border-radius: 999px;
    font-size: 13px;
    opacity: 0;
    pointer-events: none;
    transition: opacity .2s, transform .2s;
    z-index: 120;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
  }
  .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

  footer {
    max-width: 1920px;
    margin: 0 auto;
    padding: 12px 18px 28px;
    font-size: 11.5px;
    color: var(--muted-2);
    border-top: 1px solid rgba(255, 255, 255, 0.05);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
  }

  @media (max-width: 1020px) {
    .seg-source { display: none; }
  }
  @media (max-width: 780px) {
    :root { --topbar-h: auto; }
    .topbar { height: auto; }
    .topbar-inner {
      flex-wrap: wrap;
      padding: 8px 12px;
      gap: 8px;
    }
    .search-box { order: 3; flex: 1 1 100%; max-width: none; }
    .seg-source { display: inline-flex; }
    .top-controls { width: 100%; order: 2; justify-content: space-between; overflow-x: auto; scrollbar-width: none; }
    .top-controls::-webkit-scrollbar { display: none; }
    .brand { flex: 1; }
    .filter-drawer { top: 126px; right: 12px; }
    .topic-strip { padding: 10px 12px 2px; }
    main { padding: 8px 12px 48px; }
    .masonry { gap: 10px; }
    .masonry-col { gap: 12px; }
    dialog.cinema {
      width: calc(100vw - 14px);
      max-width: calc(100vw - 14px);
      height: calc(100vh - 20px);
      max-height: calc(100vh - 20px);
      border-radius: 14px;
    }
    .modal-grid {
      grid-template-columns: 1fr;
      grid-template-rows: minmax(220px, 46vh) 1fr;
      overflow-y: auto;
    }
    .stage { border-right: 0; border-bottom: 1px solid var(--border); }
    .workbench { padding: 14px 14px 18px; }
    .kb-hint { display: none; }
  }
</style>
</head>
<body>

<header class="topbar">
  <div class="topbar-inner">
    <div class="brand" id="brand-home" title="回到全部灵感">
      <div class="brand-mark">✦</div>
      <span class="brand-title">灵感画廊</span>
      <span class="brand-count" id="total-badge">0</span>
    </div>

    <div class="search-box">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="7"></circle>
        <path d="M20 20l-3.5-3.5" stroke-linecap="round"></path>
      </svg>
      <input id="search" type="search" placeholder="搜风格、场景、标签或词（按 / 聚焦）" autocomplete="off" />
      <button class="search-clear" id="search-clear" type="button" hidden aria-label="清空搜索">×</button>
    </div>

    <div class="top-controls">
      <div class="seg seg-source" id="seg-source" role="tablist" aria-label="来源"></div>
      <div class="seg" id="seg-kind" role="tablist" aria-label="类型"></div>
      <button class="nav-btn" id="btn-filter" type="button">
        <span>筛选</span>
        <span class="filter-dot" id="filter-dot" hidden></span>
      </button>
      <button class="nav-btn" id="btn-basket" type="button">
        <span>灵感篮</span>
        <span id="basket-count">0</span>
      </button>
    </div>
  </div>
</header>

<div class="filter-drawer" id="filter-drawer" hidden>
  <div class="fd-group" id="fd-source-mobile">
    <span class="fd-label">来源</span>
    <div class="fd-chips" id="chips-source-drawer"></div>
  </div>
  <div class="fd-group">
    <span class="fd-label">垫图依赖</span>
    <div class="fd-chips" id="chips-ref"></div>
  </div>
  <div class="fd-group">
    <span class="fd-label">画幅比例</span>
    <div class="fd-chips" id="chips-ratio"></div>
  </div>
  <div class="fd-group">
    <span class="fd-label">排序方式</span>
    <div class="fd-chips" id="chips-sort"></div>
  </div>
  <div class="fd-row">
    <label style="display:flex;align-items:center;gap:7px;font-size:12px;color:#cfd5df;cursor:pointer;">
      <input type="checkbox" id="toggle-hover-play" />
      <span>桌面端悬停预览（较耗带宽，默认关）</span>
    </label>
    <button class="fd-reset" id="btn-reset-filters" type="button">重置筛选</button>
  </div>
</div>

<nav class="topic-strip" id="topic-strip" aria-label="专题分类"></nav>

<main>
  <div class="result-bar">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
      <span id="count-text"></span>
      <button class="active-tag-pill" id="active-query-pill" type="button" hidden></button>
    </div>
    <span id="meta-updated"></span>
  </div>
  <div class="masonry" id="masonry"></div>
  <div class="empty" id="empty" hidden></div>
</main>

<footer>
  <span>Muse 词库来源：awesome-muse-prompts（MIT 协议）· 视频直连官方源流式播放，不占仓库体积</span>
  <span id="footer-stats"></span>
</footer>

<dialog class="cinema" id="modal" aria-label="灵感详情预览">
  <div class="modal-grid" id="modal-grid">
    <div class="stage" id="modal-stage">
      <button class="nav-arrow prev" id="m-prev" type="button" aria-label="上一条">‹</button>
      <button class="nav-arrow next" id="m-next" type="button" aria-label="下一条">›</button>
      <div class="stage-viewport" id="stage-viewport">
        <video id="m-video" controls loop playsinline preload="auto" referrerpolicy="no-referrer" hidden></video>
        <img id="m-img" src="" alt="" hidden />
        <div class="stage-spinner" id="stage-spinner" hidden><div class="spinner-ring"></div><span style="font-size:12px;color:#cfd5df;">视频缓冲中…</span></div>
        <button class="unmute-pill" id="unmute-pill" type="button" hidden>🔇 点击开启声音</button>
        <div class="vid-err-banner" id="vid-err" hidden>
          <span>视频流暂时无法加载（可能网络/代理波动），已回退封面图。</span>
          <a id="vid-err-link" href="#" target="_blank" rel="noopener">新窗口打开原片 ↗</a>
        </div>
      </div>
      <div class="stage-bar" id="stage-bar">
        <div class="stage-bar-group" id="speed-group">
          <span style="color:var(--muted-2);font-size:11px;">倍速</span>
          <button class="sb-btn" data-rate="0.5" type="button">0.5x</button>
          <button class="sb-btn active" data-rate="1" type="button">1x</button>
          <button class="sb-btn" data-rate="1.5" type="button">1.5x</button>
          <button class="sb-btn" id="btn-mute" type="button">静音</button>
        </div>
        <div class="stage-bar-group">
          <a class="sb-btn" id="m-open-media" href="#" target="_blank" rel="noopener">↗ 新窗打开</a>
          <a class="sb-btn" id="m-dl-media" href="#" target="_blank" rel="noopener" download>↓ 下载原片</a>
        </div>
      </div>
    </div>

    <div class="workbench">
      <div class="wb-head">
        <div style="min-width:0;">
          <h2 class="wb-title" id="m-title"></h2>
          <div class="wb-meta" id="m-meta"></div>
        </div>
        <button class="close-btn" id="m-close" type="button" aria-label="关闭">×</button>
      </div>

      <div id="m-notes" class="note-box craft" hidden></div>
      <div id="m-flag"></div>

      <div class="action-row">
        <button class="btn primary" id="m-copy-ai" type="button">🤖 复制给 AI 改写</button>
        <button class="btn" id="m-copy-raw" type="button">📋 复制原词</button>
        <button class="btn" id="m-basket" type="button">+ 灵感篮</button>
      </div>

      <div class="action-row">
        <button class="btn sm active-lang" id="m-lang-zh" type="button">中文原词</button>
        <button class="btn sm" id="m-lang-en" type="button">English</button>
        <a class="btn sm" id="m-watch" href="#" target="_blank" rel="noopener">Muse 官网页 ↗</a>
        <a class="btn sm" id="m-src" href="#" target="_blank" rel="noopener">X 原帖 ↗</a>
      </div>

      <pre class="prompt-area" id="prompt-box"></pre>

      <div class="wb-tags" id="m-tags"></div>

      <div class="kb-hint">
        <span>← / → 切换</span>
        <span>Space 播放/暂停</span>
        <span>Esc 关闭</span>
      </div>
    </div>
  </div>
</dialog>

<dialog class="basket" id="basket-modal" aria-label="灵感篮">
  <div class="bk-head">
    <h3 id="bk-title">灵感篮（0）</h3>
    <button class="close-btn" id="bk-close" type="button" aria-label="关闭">×</button>
  </div>
  <div class="bk-list" id="bk-list"></div>
  <div class="bk-foot">
    <button class="btn sm" id="bk-clear" type="button">清空</button>
    <button class="btn primary" id="bk-copy-all" type="button">🤖 一键打包全部发给 AI</button>
  </div>
</dialog>

<div class="toast" id="toast"></div>

<script>
const DATA = __PAYLOAD_JSON__;
const BASKET_KEY = 'ai_prompt_gallery_basket_v1';
const HOVER_PREF_KEY = 'ai_prompt_gallery_hover_v1';
const CAN_HOVER = window.matchMedia && window.matchMedia('(hover: hover)').matches;

const state = {
  source: 'all', // all | muse | custom
  kind: 'all',   // all | video | image | guide
  topic: 'all',
  ref: 'all',    // all | pure | ref
  ratio: 'all',
  sort: 'default', // default | short
  q: '',
  hoverPlay: CAN_HOVER && localStorage.getItem(HOVER_PREF_KEY) === '1',
};

let filteredItems = [];
let currentColCount = 0;
let activeIndex = -1;
let activeItem = null;
let activeLang = 'zh';
let basket = loadBasket();
let hoverTimer = null;
let activeHoverEl = null; // { card, video, spinner }
let modalVidReqId = 0;
let idlePrefetchAbort = null;

function loadBasket() {
  try {
    const raw = JSON.parse(localStorage.getItem(BASKET_KEY) || '[]');
    if (Array.isArray(raw)) {
      const valid = new Set(DATA.items.map(it => it.slug));
      return raw.filter(s => typeof s === 'string' && valid.has(s));
    }
  } catch (e) {}
  return [];
}
function saveBasket() {
  try { localStorage.setItem(BASKET_KEY, JSON.stringify(basket)); } catch (e) {}
  updateBasketUI();
}
function isSafeUrl(u) {
  return typeof u === 'string' && (/^https?:\/\//i.test(u) || u.startsWith('./thumbs/'));
}
function kindZh(k) {
  if (k === 'image') return '图片';
  if (k === 'remake') return '复刻';
  if (k === 'guide') return '创作';
  return '视频';
}
function sourceZh(s) {
  return s === 'custom' ? '自建' : 'Muse';
}
function getRatioNum(it) {
  const w = Number(it.w) || 900;
  const h = Number(it.h) || 1200;
  return Math.min(2.1, Math.max(0.48, w / h));
}
function getColCount() {
  const vw = window.innerWidth;
  if (vw >= 1520) return 5;
  if (vw >= 1180) return 4;
  if (vw >= 820) return 3;
  return 2;
}

const elTotalBadge = document.getElementById('total-badge');
const elSearch = document.getElementById('search');
const elSearchClear = document.getElementById('search-clear');
const elFilterBtn = document.getElementById('btn-filter');
const elFilterDot = document.getElementById('filter-dot');
const elFilterDrawer = document.getElementById('filter-drawer');
const elBasketBtn = document.getElementById('btn-basket');
const elBasketCount = document.getElementById('basket-count');
const elToggleHover = document.getElementById('toggle-hover-play');
const elMasonry = document.getElementById('masonry');
const elEmpty = document.getElementById('empty');
const elCountText = document.getElementById('count-text');
const elQueryPill = document.getElementById('active-query-pill');

elTotalBadge.textContent = String(DATA.total);
elToggleHover.checked = state.hoverPlay;
const updatedDate = (DATA.updatedAt || '').slice(0, 10) || '';
document.getElementById('meta-updated').textContent = updatedDate ? ('更新 ' + updatedDate) : '';
document.getElementById('footer-stats').textContent =
  '共 ' + DATA.total + ' 条 · 视频 ' + DATA.videos + ' · 图片 ' + DATA.images +
  (DATA.guides ? (' · 创作 ' + DATA.guides) : '') +
  ' · 自建 ' + DATA.customCount;

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}

function copyText(text, msg) {
  const okMsg = msg || '已复制到剪贴板';
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => showToast(okMsg)).catch(() => fallbackCopy(text, okMsg));
  } else {
    fallbackCopy(text, okMsg);
  }
}
function fallbackCopy(text, okMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(okMsg);
  } catch (e) {
    showToast('复制失败，请手动选中文本复制');
  }
  ta.remove();
}

function formatAiRefLine(it) {
  return '帮我参考这条灵感改写提示词：《' + it.title + '》(slug: ' + it.slug +
    ' | 来源: ' + sourceZh(it.source) +
    ' | 类型: ' + kindZh(it.kind) +
    ' | 比例: ' + (it.ratio || '未标') + ')';
}

/* ---------- Hover Preview Cleanup (max 1 active video globally) ---------- */
function clearHoverVideo() {
  if (hoverTimer) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }
  if (activeHoverEl) {
    const { video, spinner } = activeHoverEl;
    if (video) {
      try { video.pause(); } catch (e) {}
      video.removeAttribute('src');
      try { video.load(); } catch (e) {}
      video.remove();
    }
    if (spinner) spinner.remove();
    activeHoverEl = null;
  }
}
window.addEventListener('scroll', () => {
  if (activeHoverEl || hoverTimer) clearHoverVideo();
}, { passive: true });

function scheduleHoverVideo(card, wrap, it) {
  if (!CAN_HOVER || !state.hoverPlay || it.kind !== 'video' || !isSafeUrl(it.mediaUrl)) return;
  if (modal.open) return;
  clearHoverVideo();
  hoverTimer = setTimeout(() => {
    hoverTimer = null;
    if (modal.open || !document.body.contains(wrap)) return;
    const spinner = document.createElement('div');
    spinner.className = 'hover-loading';
    wrap.appendChild(spinner);

    const v = document.createElement('video');
    v.className = 'hover-vid';
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.setAttribute('referrerpolicy', 'no-referrer');
    v.preload = 'metadata';

    v.addEventListener('canplay', () => {
      if (activeHoverEl && activeHoverEl.video === v) {
        v.classList.add('ready');
        spinner.remove();
      }
    }, { once: true });
    v.addEventListener('playing', () => {
      if (activeHoverEl && activeHoverEl.video === v) {
        v.classList.add('ready');
        spinner.remove();
      }
    }, { once: true });
    v.addEventListener('error', () => {
      if (activeHoverEl && activeHoverEl.video === v) clearHoverVideo();
    }, { once: true });

    activeHoverEl = { card, video: v, spinner };
    wrap.appendChild(v);
    v.src = it.mediaUrl;
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }, 450);
}

/* ---------- Controls & Filters ---------- */
function mkBtn(cls, label, isActive, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls + (isActive ? ' active' : '');
  b.textContent = label;
  b.onclick = onClick;
  return b;
}

function renderHeaderControls() {
  const srcOpts = [
    ['all', '全部'],
    ['muse', 'Muse'],
    ['custom', '自建 (' + DATA.customCount + ')'],
  ];
  const segSrc = document.getElementById('seg-source');
  segSrc.innerHTML = '';
  srcOpts.forEach(([v, l]) => {
    segSrc.appendChild(mkBtn('', l, state.source === v, () => {
      state.source = v;
      state.topic = 'all';
      renderAll();
    }));
  });

  const drawerSrc = document.getElementById('chips-source-drawer');
  drawerSrc.innerHTML = '';
  srcOpts.forEach(([v, l]) => {
    drawerSrc.appendChild(mkBtn('fd-chip', l, state.source === v, () => {
      state.source = v;
      state.topic = 'all';
      renderAll();
    }));
  });

  const kindOpts = [
    ['all', '全部'],
    ['video', '视频'],
    ['image', '图片'],
  ];
  if (DATA.remakes > 0) kindOpts.push(['remake', '复刻']);
  if (DATA.guides > 0) kindOpts.push(['guide', '创作']);
  const segKind = document.getElementById('seg-kind');
  segKind.innerHTML = '';
  kindOpts.forEach(([v, l]) => {
    segKind.appendChild(mkBtn('', l, state.kind === v, () => {
      state.kind = v;
      renderAll();
    }));
  });

  const chipsRef = document.getElementById('chips-ref');
  chipsRef.innerHTML = '';
  [['all', '全部依赖'], ['pure', '纯文生'], ['ref', '需垫图']].forEach(([v, l]) => {
    chipsRef.appendChild(mkBtn('fd-chip', l, state.ref === v, () => { state.ref = v; renderAll(); }));
  });

  const chipsRatio = document.getElementById('chips-ratio');
  chipsRatio.innerHTML = '';
  ['all', '9:16', '16:9', '3:4', '4:3', '1:1'].forEach(v => {
    chipsRatio.appendChild(mkBtn('fd-chip', v === 'all' ? '全部' : v, state.ratio === v, () => { state.ratio = v; renderAll(); }));
  });

  const chipsSort = document.getElementById('chips-sort');
  chipsSort.innerHTML = '';
  [['default', '默认顺序'], ['short', '短词优先']].forEach(([v, l]) => {
    chipsSort.appendChild(mkBtn('fd-chip', l, state.sort === v, () => { state.sort = v; renderAll(); }));
  });

  const hasExtraFilter = state.ref !== 'all' || state.ratio !== 'all' || state.sort !== 'default';
  elFilterDot.hidden = !hasExtraFilter;
}

function renderTopicStrip() {
  const strip = document.getElementById('topic-strip');
  strip.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 't-chip' + (state.topic === 'all' ? ' active' : '');
  allBtn.textContent = '全部专题';
  allBtn.onclick = () => { state.topic = 'all'; renderAll(); };
  strip.appendChild(allBtn);

  const visibleTopics = DATA.topics.filter(t => {
    if (state.source === 'custom') return t.source === 'custom';
    if (state.source === 'muse') return t.source === 'muse';
    return true;
  });
  visibleTopics.forEach(t => {
    if (t.count === 0 && t.source === 'custom' && state.source !== 'custom') return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 't-chip' + (state.topic === t.slug ? ' active' : '');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = t.name;
    const cntSpan = document.createElement('span');
    cntSpan.className = 'cnt';
    cntSpan.textContent = ' ' + t.count;
    b.appendChild(nameSpan);
    b.appendChild(cntSpan);
    b.onclick = () => { state.topic = t.slug; renderAll(); };
    strip.appendChild(b);
  });
}

function getFiltered() {
  const terms = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let res = DATA.items.filter(it => {
    if (state.source !== 'all' && it.source !== state.source) return false;
    if (state.kind !== 'all' && it.kind !== state.kind) return false;
    if (state.topic !== 'all' && it.topic !== state.topic) return false;
    if (state.ref === 'pure' && it.needsRef) return false;
    if (state.ref === 'ref' && !it.needsRef) return false;
    if (state.ratio !== 'all' && it.ratio !== state.ratio) return false;
    if (terms.length) {
      const hay = [
        it.slug, it.title, it.titleEn, it.topicZh, it.model,
        (it.tags || []).join(' '), it.notes || '', it.promptZh || '', it.promptEn || ''
      ].join(' ').toLowerCase();
      if (!terms.every(t => hay.includes(t))) return false;
    }
    return true;
  });
  if (state.sort === 'short') {
    res = res.slice().sort((a, b) => (a.len || 99999) - (b.len || 99999));
  }
  return res;
}

/* ---------- Masonry Rendering ---------- */
function renderEmptyState() {
  elEmpty.innerHTML = '';
  elEmpty.hidden = false;
  if (state.source === 'custom' && DATA.customCount === 0 && !state.q.trim()) {
    const icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.textContent = '🗂️';
    const h3 = document.createElement('h3');
    h3.textContent = '「自建灵感」还没有收录条目';
    const p = document.createElement('p');
    p.textContent = '这里专门留给你持续沉淀刷到的好视频、Midjourney 风格图、电影色调和创作方法复盘。';
    const cmd = document.createElement('div');
    cmd.className = 'hint-cmd';
    cmd.textContent = '在对话里直接跟我说：“把这条视频/图片/创作方法收进灵感站”';
    elEmpty.append(icon, h3, p, cmd);
  } else {
    const icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.textContent = '🔎';
    const h3 = document.createElement('h3');
    h3.textContent = '没有找到匹配的灵感';
    const p = document.createElement('p');
    p.textContent = '试试换个关键词，或者重置筛选条件。';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn primary';
    btn.style.marginTop = '14px';
    btn.textContent = '重置全部筛选';
    btn.onclick = resetAllFilters;
    elEmpty.append(icon, h3, p, btn);
  }
}

function renderMasonry(forceColCount) {
  clearHoverVideo();
  filteredItems = getFiltered();
  elCountText.textContent = '显示 ' + filteredItems.length + ' / ' + DATA.total + ' 条';
  if (state.q.trim()) {
    elQueryPill.hidden = false;
    elQueryPill.textContent = '关键词：' + state.q.trim() + ' ×';
  } else {
    elQueryPill.hidden = true;
  }

  elMasonry.innerHTML = '';
  if (!filteredItems.length) {
    renderEmptyState();
    return;
  }
  elEmpty.hidden = true;

  const cols = forceColCount || getColCount();
  currentColCount = cols;
  const colEls = [];
  const colHeights = new Array(cols).fill(0);
  for (let i = 0; i < cols; i++) {
    const c = document.createElement('div');
    c.className = 'masonry-col';
    elMasonry.appendChild(c);
    colEls.push(c);
  }

  const basketSet = new Set(basket);
  filteredItems.forEach((it, idx) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.onclick = () => openModalByIndex(idx);

    const wrap = document.createElement('div');
    wrap.className = 'media-wrap';
    const r = it.kind === 'guide' && !it.thumb ? 1.25 : getRatioNum(it);
    wrap.style.aspectRatio = String(r.toFixed(4));

    if (it.thumb && isSafeUrl(it.thumb)) {
      const img = document.createElement('img');
      img.loading = idx < 12 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.src = it.thumb;
      img.alt = it.title;
      wrap.appendChild(img);
    } else if (it.kind === 'guide') {
      const face = document.createElement('div');
      face.className = 'guide-card-face';
      const lbl = document.createElement('div');
      lbl.className = 'g-label';
      lbl.textContent = '创作方法 · 笔记';
      const exc = document.createElement('div');
      exc.className = 'g-excerpt';
      exc.textContent = it.notes || it.promptZh || it.title;
      face.append(lbl, exc);
      wrap.appendChild(face);
    }

    if (it.kind === 'video') {
      const pill = document.createElement('span');
      pill.className = 'play-pill';
      pill.textContent = it.ratio ? ('▶ ' + it.ratio) : '▶';
      wrap.appendChild(pill);
      card.addEventListener('mouseenter', () => scheduleHoverVideo(card, wrap, it));
      card.addEventListener('mouseleave', clearHoverVideo);
    } else if (it.kind === 'remake') {
      const pill = document.createElement('span');
      pill.className = 'guide-pill';
      pill.textContent = it.remakeStatus === 'done' ? '复刻 · 已反推' : '复刻 · 待拆解';
      wrap.appendChild(pill);
    } else if (it.kind === 'guide' && it.thumb) {
      const pill = document.createElement('span');
      pill.className = 'guide-pill';
      pill.textContent = '创作';
      wrap.appendChild(pill);
    }

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'card-add' + (basketSet.has(it.slug) ? ' saved' : '');
    addBtn.dataset.slug = it.slug;
    addBtn.title = basketSet.has(it.slug) ? '从灵感篮移除' : '加入灵感篮';
    addBtn.textContent = basketSet.has(it.slug) ? '✓' : '+';
    addBtn.onclick = (e) => {
      e.stopPropagation();
      toggleBasket(it.slug);
    };
    wrap.appendChild(addBtn);

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const titleEl = document.createElement('div');
    titleEl.className = 'card-title';
    titleEl.textContent = it.title;

    const subEl = document.createElement('div');
    subEl.className = 'card-sub';
    const dot = document.createElement('span');
    dot.className = 'dot ' + (it.source === 'custom' ? 'custom' : (it.needsRef ? 'ref' : 'pure'));
    const subText = document.createElement('span');
    const tail = it.source === 'custom' ? '自建' : (it.kind === 'guide' ? '笔记' : (it.needsRef ? '需垫图' : '纯文生'));
    subText.textContent = it.topicZh + ' · ' + tail;
    subEl.append(dot, subText);

    meta.append(titleEl, subEl);
    card.append(wrap, meta);

    // Shortest column placement
    let minIdx = 0;
    for (let i = 1; i < cols; i++) {
      if (colHeights[i] < colHeights[minIdx]) minIdx = i;
    }
    colEls[minIdx].appendChild(card);
    colHeights[minIdx] += (1 / r) + 0.18;
  });
}

function renderAll() {
  renderHeaderControls();
  renderTopicStrip();
  renderMasonry();
  updateBasketUI();
}

function resetAllFilters() {
  state.source = 'all';
  state.kind = 'all';
  state.topic = 'all';
  state.ref = 'all';
  state.ratio = 'all';
  state.sort = 'default';
  state.q = '';
  elSearch.value = '';
  elSearchClear.hidden = true;
  renderAll();
}

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const nextCols = getColCount();
    if (nextCols !== currentColCount) renderMasonry(nextCols);
  }, 150);
});

/* ---------- Basket Logic ---------- */
function toggleBasket(slug) {
  const idx = basket.indexOf(slug);
  if (idx >= 0) {
    basket.splice(idx, 1);
    showToast('已从灵感篮移除');
  } else {
    basket.push(slug);
    showToast('已加入灵感篮（' + basket.length + ' 条）');
  }
  saveBasket();
}

function updateBasketUI() {
  elBasketCount.textContent = String(basket.length);
  elBasketBtn.classList.toggle('basket-has', basket.length > 0);
  const set = new Set(basket);
  document.querySelectorAll('.card-add').forEach(btn => {
    const saved = set.has(btn.dataset.slug);
    btn.classList.toggle('saved', saved);
    btn.textContent = saved ? '✓' : '+';
    btn.title = saved ? '从灵感篮移除' : '加入灵感篮';
  });
  if (activeItem) {
    const mb = document.getElementById('m-basket');
    const saved = set.has(activeItem.slug);
    mb.classList.toggle('saved', saved);
    mb.textContent = saved ? '✓ 已在篮中' : '+ 灵感篮';
  }
}

const basketModal = document.getElementById('basket-modal');
function openBasketModal() {
  const bySlug = new Map(DATA.items.map(it => [it.slug, it]));
  const items = basket.map(s => bySlug.get(s)).filter(Boolean);
  document.getElementById('bk-title').textContent = '灵感篮（' + items.length + '）';
  const list = document.getElementById('bk-list');
  list.innerHTML = '';
  if (!items.length) {
    const p = document.createElement('p');
    p.style.cssText = 'color:var(--muted);font-size:13px;text-align:center;padding:24px 0;margin:0;';
    p.textContent = '灵感篮是空的。点击卡片右上角「+」收藏多条，然后一键打包发给 AI。';
    list.appendChild(p);
  } else {
    items.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'bk-item';
      if (it.thumb && isSafeUrl(it.thumb)) {
        const img = document.createElement('img');
        img.className = 'bk-thumb';
        img.src = it.thumb;
        img.alt = '';
        row.appendChild(img);
      }
      const info = document.createElement('div');
      info.className = 'bk-info';
      const title = document.createElement('div');
      title.className = 'bk-title';
      title.textContent = (i + 1) + '. ' + it.title;
      title.onclick = () => {
        basketModal.close();
        const fi = filteredItems.findIndex(x => x.slug === it.slug);
        if (fi >= 0) openModalByIndex(fi);
        else {
          resetAllFilters();
          const ri = filteredItems.findIndex(x => x.slug === it.slug);
          if (ri >= 0) openModalByIndex(ri);
        }
      };
      const sub = document.createElement('div');
      sub.className = 'bk-sub';
      sub.textContent = sourceZh(it.source) + ' · ' + kindZh(it.kind) + ' · ' + (it.ratio || '未标') + ' · ' + it.slug;
      info.append(title, sub);
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'btn sm';
      rm.textContent = '移除';
      rm.onclick = () => {
        basket = basket.filter(s => s !== it.slug);
        saveBasket();
        openBasketModal();
      };
      row.append(info, rm);
      list.appendChild(row);
    });
  }
  document.getElementById('bk-copy-all').disabled = items.length === 0;
  document.getElementById('bk-clear').disabled = items.length === 0;
  if (!basketModal.open) basketModal.showModal();
}

/* ---------- Cinema Modal & Video Lifecycle ---------- */
const modal = document.getElementById('modal');
const mVideo = document.getElementById('m-video');
const mImg = document.getElementById('m-img');
const stageSpinner = document.getElementById('stage-spinner');
const unmutePill = document.getElementById('unmute-pill');
const vidErr = document.getElementById('vid-err');
const vidErrLink = document.getElementById('vid-err-link');
const stageBar = document.getElementById('stage-bar');
const speedGroup = document.getElementById('speed-group');
const btnMute = document.getElementById('btn-mute');
const mOpenMedia = document.getElementById('m-open-media');
const mDlMedia = document.getElementById('m-dl-media');
const modalGrid = document.getElementById('modal-grid');
const modalStage = document.getElementById('modal-stage');

function abortIdlePrefetch() {
  if (idlePrefetchAbort) {
    try { idlePrefetchAbort.abort(); } catch (e) {}
    idlePrefetchAbort = null;
  }
}

function releaseModalVideo() {
  modalVidReqId += 1;
  abortIdlePrefetch();
  stageSpinner.hidden = true;
  unmutePill.hidden = true;
  vidErr.hidden = true;
  try { mVideo.pause(); } catch (e) {}
  mVideo.removeAttribute('src');
  mVideo.removeAttribute('poster');
  try { mVideo.load(); } catch (e) {}
  mVideo.hidden = true;
}

function syncMuteUI() {
  btnMute.textContent = mVideo.muted ? '已静音' : '声音开';
  btnMute.classList.toggle('active', !mVideo.muted);
}
function syncSpeedUI(rate) {
  document.querySelectorAll('#speed-group [data-rate]').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.rate) === rate);
  });
}

mVideo.addEventListener('waiting', () => { if (!mVideo.hidden) stageSpinner.hidden = false; });
mVideo.addEventListener('canplay', () => { stageSpinner.hidden = true; });
mVideo.addEventListener('playing', () => { stageSpinner.hidden = true; vidErr.hidden = true; });
mVideo.addEventListener('canplaythrough', () => {
  stageSpinner.hidden = true;
  if (mVideo.hidden || !filteredItems.length || activeIndex < 0) return;
  const next = filteredItems[(activeIndex + 1) % filteredItems.length];
  if (!next || next.kind !== 'video' || !isSafeUrl(next.mediaUrl)) return;
  if (activeItem && next.slug === activeItem.slug) return;
  abortIdlePrefetch();
  idlePrefetchAbort = new AbortController();
  fetch(next.mediaUrl, {
    mode: 'cors',
    headers: { Range: 'bytes=0-524287' },
    signal: idlePrefetchAbort.signal,
  }).catch(() => {});
});
mVideo.addEventListener('volumechange', () => {
  syncMuteUI();
  if (!mVideo.muted) unmutePill.hidden = true;
});
mVideo.addEventListener('error', () => {
  if (mVideo.hidden || !mVideo.getAttribute('src')) return;
  stageSpinner.hidden = true;
  unmutePill.hidden = true;
  mVideo.hidden = true;
  if (activeItem && activeItem.thumb && isSafeUrl(activeItem.thumb)) {
    mImg.src = activeItem.thumb;
    mImg.classList.remove('zoomable');
    mImg.onclick = null;
    mImg.hidden = false;
  }
  vidErrLink.href = (activeItem && isSafeUrl(activeItem.mediaUrl)) ? activeItem.mediaUrl : '#';
  vidErr.hidden = false;
});

function openModalByIndex(idx) {
  if (idx < 0 || idx >= filteredItems.length) return;
  clearHoverVideo();
  activeIndex = idx;
  const it = filteredItems[idx];
  activeItem = it;
  activeLang = it.promptZh ? 'zh' : 'en';

  releaseModalVideo();
  const reqId = modalVidReqId;
  mImg.hidden = true;
  mImg.onclick = null;
  mImg.classList.remove('zoomable');
  mImg.removeAttribute('src');

  const hasMediaStage = (it.kind !== 'guide') || Boolean(it.thumb || it.mediaUrl);
  modalStage.hidden = !hasMediaStage;
  modalGrid.classList.toggle('text-only', !hasMediaStage);

  const hasNav = filteredItems.length > 1;
  document.getElementById('m-prev').hidden = !hasNav;
  document.getElementById('m-next').hidden = !hasNav;

  if (hasMediaStage) {
    if (it.kind === 'video' && isSafeUrl(it.mediaUrl)) {
      stageBar.hidden = false;
      speedGroup.hidden = false;
      mOpenMedia.href = it.mediaUrl;
      mOpenMedia.hidden = false;
      mDlMedia.href = it.mediaUrl;
      mDlMedia.hidden = false;

      if (it.thumb && isSafeUrl(it.thumb)) mVideo.poster = it.thumb;
      mVideo.hidden = false;
      mVideo.playbackRate = 1;
      syncSpeedUI(1);
      mVideo.muted = false;
      syncMuteUI();
      stageSpinner.hidden = false;
      mVideo.src = it.mediaUrl;

      const playPromise = mVideo.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (reqId !== modalVidReqId) return;
          mVideo.muted = true;
          syncMuteUI();
          unmutePill.hidden = false;
          const p2 = mVideo.play();
          if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
        });
      }
    } else if (it.thumb || isSafeUrl(it.mediaUrl)) {
      speedGroup.hidden = true;
      const openHref = isSafeUrl(it.mediaUrl) ? it.mediaUrl : it.thumb;
      stageBar.hidden = !isSafeUrl(openHref);
      mOpenMedia.href = openHref || '#';
      mOpenMedia.textContent = '↗ 看高清原图';
      mOpenMedia.hidden = !isSafeUrl(openHref);
      mDlMedia.href = openHref || '#';
      mDlMedia.textContent = '↓ 下载';
      mDlMedia.hidden = !isSafeUrl(openHref);

      mImg.hidden = false;
      mImg.src = it.thumb || it.mediaUrl;
      if (isSafeUrl(it.mediaUrl)) {
        mImg.classList.add('zoomable');
        mImg.onclick = () => window.open(it.mediaUrl, '_blank', 'noopener');
        if (it.mediaUrl !== it.thumb) {
          const preload = new Image();
          preload.referrerPolicy = 'no-referrer';
          preload.onload = () => {
            if (reqId === modalVidReqId && activeItem && activeItem.slug === it.slug) {
              mImg.src = it.mediaUrl;
            }
          };
          preload.src = it.mediaUrl;
        }
      }
    }
  }
  if (it.kind === 'video') {
    mOpenMedia.textContent = '↗ 新窗打开';
    mDlMedia.textContent = '↓ 下载原片';
  }

  document.getElementById('m-title').textContent = it.title;
  const metaParts = [sourceZh(it.source), kindZh(it.kind)];
  if (it.model) metaParts.push(it.model);
  if (it.ratio) metaParts.push(it.ratio);
  metaParts.push(it.topicZh);
  if (it.len) metaParts.push('中文 ' + it.len + ' 字');
  document.getElementById('m-meta').textContent = metaParts.join(' · ');

  const notesEl = document.getElementById('m-notes');
  if (it.notes) {
    notesEl.textContent = '创作笔记：' + it.notes;
    notesEl.hidden = false;
  } else {
    notesEl.hidden = true;
  }

  const flagEl = document.getElementById('m-flag');
  flagEl.innerHTML = '';
  const warns = [];
  if (it.needsRef) warns.push('此条提示词提到参考图 / 首帧 / 输入原图，直接裸跑无法还原同款。');
  if (it.hasAgentNote) warns.push('原文混入了原作者发给 AI Agent 的验收/交付口令，使用时只取画面描写部分。');
  if (it.len >= 3000) warns.push('原文超 3000 字，属逐帧反推长词；实际生成建议交给 AI 精简至 300–800 字核心抓手。');
  if (warns.length) {
    const box = document.createElement('div');
    box.className = 'note-box warn';
    warns.forEach((w, i) => {
      if (i > 0) box.appendChild(document.createElement('br'));
      box.appendChild(document.createTextNode('提醒：' + w));
    });
    flagEl.appendChild(box);
  } else if (it.kind !== 'guide') {
    const box = document.createElement('div');
    box.className = 'note-box ok';
    box.textContent = '纯文生可直接复制测试（不同模型表现略有差异）。';
    flagEl.appendChild(box);
  }

  const watch = document.getElementById('m-watch');
  if (isSafeUrl(it.urlZh)) { watch.href = it.urlZh; watch.hidden = false; } else { watch.hidden = true; }
  const src = document.getElementById('m-src');
  if (isSafeUrl(it.sourceUrl)) { src.href = it.sourceUrl; src.hidden = false; } else { src.hidden = true; }

  const tagsEl = document.getElementById('m-tags');
  tagsEl.innerHTML = '';
  (it.tags || []).forEach(tg => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wb-tag';
    b.textContent = '#' + tg;
    b.onclick = () => {
      closeCinemaModal();
      state.q = tg;
      elSearch.value = tg;
      elSearchClear.hidden = false;
      renderMasonry();
    };
    tagsEl.appendChild(b);
  });

  syncLangUI();
  updateBasketUI();
  if (!modal.open) modal.showModal();
}

function closeCinemaModal() {
  releaseModalVideo();
  activeItem = null;
  if (modal.open) modal.close();
}

function stepModal(delta) {
  if (!filteredItems.length || activeIndex < 0) return;
  const next = (activeIndex + delta + filteredItems.length) % filteredItems.length;
  openModalByIndex(next);
}

function syncLangUI() {
  if (!activeItem) return;
  const zhBtn = document.getElementById('m-lang-zh');
  const enBtn = document.getElementById('m-lang-en');
  zhBtn.hidden = !activeItem.promptZh;
  enBtn.hidden = !activeItem.promptEn;
  zhBtn.classList.toggle('active-lang', activeLang === 'zh');
  enBtn.classList.toggle('active-lang', activeLang === 'en');
  const txt = activeLang === 'zh'
    ? (activeItem.promptZh || activeItem.promptEn || activeItem.notes || '')
    : (activeItem.promptEn || activeItem.promptZh || activeItem.notes || '');
  document.getElementById('prompt-box').textContent = txt;
}

/* ---------- Event Wiring ---------- */
document.getElementById('brand-home').onclick = () => {
  resetAllFilters();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
elSearch.addEventListener('input', (e) => {
  state.q = e.target.value;
  elSearchClear.hidden = !state.q;
  renderMasonry();
});
elSearchClear.onclick = () => {
  state.q = '';
  elSearch.value = '';
  elSearchClear.hidden = true;
  elSearch.focus();
  renderMasonry();
};
elQueryPill.onclick = () => {
  state.q = '';
  elSearch.value = '';
  elSearchClear.hidden = true;
  renderMasonry();
};

elFilterBtn.onclick = (e) => {
  e.stopPropagation();
  const nextOpen = elFilterDrawer.hidden;
  elFilterDrawer.hidden = !nextOpen;
  elFilterBtn.classList.toggle('open', nextOpen);
};
document.addEventListener('click', (e) => {
  if (!elFilterDrawer.hidden && !elFilterDrawer.contains(e.target) && e.target !== elFilterBtn) {
    elFilterDrawer.hidden = true;
    elFilterBtn.classList.remove('open');
  }
});
document.getElementById('btn-reset-filters').onclick = () => {
  elFilterDrawer.hidden = true;
  elFilterBtn.classList.remove('open');
  resetAllFilters();
};
elToggleHover.addEventListener('change', (e) => {
  state.hoverPlay = e.target.checked;
  try { localStorage.setItem(HOVER_PREF_KEY, state.hoverPlay ? '1' : '0'); } catch (err) {}
  if (!state.hoverPlay) clearHoverVideo();
});

elBasketBtn.onclick = openBasketModal;
document.getElementById('bk-close').onclick = () => basketModal.close();
basketModal.addEventListener('click', (e) => { if (e.target === basketModal) basketModal.close(); });
document.getElementById('bk-clear').onclick = () => {
  basket = [];
  saveBasket();
  openBasketModal();
};
document.getElementById('bk-copy-all').onclick = () => {
  const bySlug = new Map(DATA.items.map(it => [it.slug, it]));
  const items = basket.map(s => bySlug.get(s)).filter(Boolean);
  if (!items.length) return;
  const lines = ['请帮我结合以下灵感改写/策划提示词：'];
  items.forEach((it, i) => {
    lines.push((i + 1) + '. 《' + it.title + '》(slug: ' + it.slug + ' | 来源: ' + sourceZh(it.source) + ' | 类型: ' + kindZh(it.kind) + ' | 比例: ' + (it.ratio || '未标') + ')');
  });
  copyText(lines.join('\n'), '已打包 ' + items.length + ' 条灵感，直接粘给 AI');
};

document.getElementById('m-close').onclick = closeCinemaModal;
modal.addEventListener('click', (e) => { if (e.target === modal) closeCinemaModal(); });
modal.addEventListener('close', () => { releaseModalVideo(); activeItem = null; });
document.getElementById('m-prev').onclick = () => stepModal(-1);
document.getElementById('m-next').onclick = () => stepModal(1);
document.getElementById('m-lang-zh').onclick = () => { activeLang = 'zh'; syncLangUI(); };
document.getElementById('m-lang-en').onclick = () => { activeLang = 'en'; syncLangUI(); };
document.getElementById('m-copy-ai').onclick = () => {
  if (!activeItem) return;
  copyText(formatAiRefLine(activeItem), '已复制 AI 口令，直接发我改写');
};
document.getElementById('m-copy-raw').onclick = () => {
  copyText(document.getElementById('prompt-box').textContent, '已复制完整原词');
};
document.getElementById('m-basket').onclick = () => {
  if (!activeItem) return;
  toggleBasket(activeItem.slug);
};
unmutePill.onclick = () => {
  mVideo.muted = false;
  unmutePill.hidden = true;
  syncMuteUI();
};
btnMute.onclick = () => {
  mVideo.muted = !mVideo.muted;
  syncMuteUI();
};
document.querySelectorAll('#speed-group [data-rate]').forEach(btn => {
  btn.onclick = () => {
    const rate = Number(btn.dataset.rate) || 1;
    mVideo.playbackRate = rate;
    syncSpeedUI(rate);
  };
});

document.addEventListener('keydown', (e) => {
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  const inInput = tag === 'INPUT' || tag === 'TEXTAREA';
  if (e.key === '/' && !modal.open && !basketModal.open && !inInput) {
    e.preventDefault();
    elSearch.focus();
    return;
  }
  if (!modal.open) return;
  if (e.key === 'ArrowLeft' && !inInput) {
    e.preventDefault();
    stepModal(-1);
  } else if (e.key === 'ArrowRight' && !inInput) {
    e.preventDefault();
    stepModal(1);
  } else if (e.key === ' ' && !inInput && !mVideo.hidden) {
    e.preventDefault();
    if (mVideo.paused) {
      const p = mVideo.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      mVideo.pause();
    }
  }
});

renderAll();
</script>
</body>
</html>
"""


def build_gallery(muse_data: dict, thumb_map: dict[str, str], custom_data: dict) -> None:
    topics_meta: dict[str, dict] = {}
    for t in custom_data.get("topics") or []:
        if isinstance(t, dict) and t.get("slug"):
            slug = t["slug"]
            topics_meta[slug] = {
                "name": t.get("nameZh") or t.get("titleZh") or TOPIC_ZH_FALLBACK.get(slug, slug),
                "source": "custom",
            }
    for t in muse_data.get("topics") or []:
        if isinstance(t, dict) and t.get("slug"):
            slug = t["slug"]
            topics_meta[slug] = {
                "name": t.get("titleZh") or t.get("nameZh") or TOPIC_ZH_FALLBACK.get(slug, slug),
                "source": "muse",
            }
    for slug, name in TOPIC_ZH_FALLBACK.items():
        if slug not in topics_meta:
            topics_meta[slug] = {
                "name": name,
                "source": "custom" if slug.startswith("custom-") else "muse",
            }

    records = []
    exact_size_count = 0
    video_with_url = 0
    image_with_url = 0

    # Custom prompts first
    for x in custom_data.get("prompts") or []:
        slug = x.get("slug") or ""
        if not slug:
            continue
        kind = x.get("kind") or "video"
        default_topic = {
            "video": "custom-video",
            "image": "custom-image",
            "remake": "custom-remake",
            "guide": "custom-craft",
        }.get(kind, "custom-video")
        tslug = x.get("topicSlug") or default_topic
        topics_meta.setdefault(tslug, {"name": TOPIC_ZH_FALLBACK.get(tslug, tslug), "source": "custom"})
        pzh = (x.get("promptZh") or "").strip()
        pen = (x.get("promptEn") or "").strip()
        notes = (x.get("notes") or "").strip()
        combined = f"{pzh}\n{pen}"
        needs_ref = bool(x["needsRef"]) if "needsRef" in x else bool(REF_RE.search(combined))
        thumb_name = resolve_custom_thumb(x)
        thumb_path = (THUMBS_DIR / thumb_name) if thumb_name else None
        w, h, exact = get_image_size(thumb_path, x.get("ratio") or "")
        if exact:
            exact_size_count += 1
        media_url = (x.get("resultUrl") or "").strip()
        records.append({
            "slug": slug,
            "title": x.get("titleZh") or x.get("titleEn") or slug,
            "titleEn": x.get("titleEn") or "",
            "kind": kind,
            "source": "custom",
            "topic": tslug,
            "topicZh": topics_meta[tslug]["name"],
            "ratio": x.get("ratio") or "",
            "model": x.get("modelName") or "",
            "tags": x.get("tagsZh") or [],
            "len": len(pzh),
            "needsRef": needs_ref,
            "hasAgentNote": bool(AGENT_NOTE_RE.search(pzh)),
            "thumb": f"./thumbs/{thumb_name}" if thumb_name else "",
            "w": w,
            "h": h,
            "mediaUrl": media_url,
            "remakeStatus": (x.get("remakeStatus") or ("done" if pzh else "todo")) if kind == "remake" else "",
            "notes": notes,
            "promptZh": pzh,
            "promptEn": pen,
            "urlZh": x.get("urlZh") or "",
            "sourceUrl": x.get("sourceUrl") or "",
        })

    # Muse prompts
    muse_exact = 0
    for x in muse_data.get("prompts") or []:
        slug = x.get("slug") or ""
        if not slug:
            continue
        kind = x.get("kind") or "video"
        tslug = x.get("topicSlug") or "untagged_other"
        topics_meta.setdefault(tslug, {"name": TOPIC_ZH_FALLBACK.get(tslug, tslug), "source": "muse"})
        pzh = (x.get("promptZh") or "").strip()
        pen = (x.get("promptEn") or "").strip()
        combined = f"{pzh}\n{pen}"
        needs_ref = bool(REF_RE.search(combined))
        has_agent_note = bool(AGENT_NOTE_RE.search(pzh))
        thumb_name = thumb_map.get(slug) or find_cached_thumb(slug)
        thumb_path = (THUMBS_DIR / thumb_name) if thumb_name else None
        w, h, exact = get_image_size(thumb_path, x.get("ratio") or "")
        if exact:
            exact_size_count += 1
            muse_exact += 1
        media_url = (x.get("resultUrl") or "").strip()
        if kind == "video" and media_url.lower().endswith(".mp4"):
            video_with_url += 1
        elif kind == "image" and media_url:
            image_with_url += 1
        records.append({
            "slug": slug,
            "title": x.get("titleZh") or x.get("titleEn") or slug,
            "titleEn": x.get("titleEn") or "",
            "kind": kind,
            "source": "muse",
            "topic": tslug,
            "topicZh": topics_meta[tslug]["name"],
            "ratio": x.get("ratio") or "",
            "model": x.get("modelName") or "",
            "tags": x.get("tagsZh") or [],
            "len": len(pzh),
            "needsRef": needs_ref,
            "hasAgentNote": has_agent_note,
            "thumb": f"./thumbs/{thumb_name}" if thumb_name else "",
            "w": w,
            "h": h,
            "mediaUrl": media_url,
            "notes": "",
            "promptZh": pzh,
            "promptEn": pen,
            "urlZh": x.get("urlZh") or x.get("urlEn") or "",
            "sourceUrl": x.get("sourceUrl") or "",
        })

    custom_topics = []
    muse_topics = []
    for slug, info in topics_meta.items():
        cnt = sum(1 for r in records if r["topic"] == slug)
        entry = {"slug": slug, "name": info["name"], "count": cnt, "source": info["source"]}
        if info["source"] == "custom":
            custom_topics.append(entry)
        elif cnt > 0:
            muse_topics.append(entry)
    muse_topics.sort(key=lambda d: -d["count"])

    muse_updated = muse_data.get("generatedAt") or ""
    custom_updated = custom_data.get("updatedAt") or ""
    updated_at = max(muse_updated, custom_updated) if (muse_updated or custom_updated) else ""

    payload = {
        "updatedAt": updated_at,
        "total": len(records),
        "videos": sum(1 for r in records if r["kind"] == "video"),
        "images": sum(1 for r in records if r["kind"] == "image"),
        "remakes": sum(1 for r in records if r["kind"] == "remake"),
        "guides": sum(1 for r in records if r["kind"] == "guide"),
        "customCount": sum(1 for r in records if r["source"] == "custom"),
        "topics": custom_topics + muse_topics,
        "items": records,
    }
    safe_json = (
        json.dumps(payload, ensure_ascii=False)
        .replace("</", "<\\/")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )
    if "__PAYLOAD_JSON__" not in HTML_TEMPLATE:
        raise RuntimeError("Missing __PAYLOAD_JSON__ placeholder in HTML_TEMPLATE")
    html = HTML_TEMPLATE.replace("__PAYLOAD_JSON__", safe_json, 1)
    GALLERY_HTML.write_text(html, encoding="utf-8")

    muse_count = len(muse_data.get("prompts") or [])
    print(
        f"Built gallery -> {GALLERY_HTML} ({GALLERY_HTML.stat().st_size // 1024} KB) | "
        f"total={len(records)} (muse={muse_count}, custom={payload['customCount']})"
    )
    print(
        f"  Verified: muse_thumb_sizes={muse_exact}/{muse_count}, "
        f"muse_video_mp4={video_with_url}/{sum(1 for x in (muse_data.get('prompts') or []) if (x.get('kind') or 'video') == 'video')}, "
        f"muse_image_url={image_with_url}/{sum(1 for x in (muse_data.get('prompts') or []) if x.get('kind') == 'image')}, "
        f"total_exact_thumbs={exact_size_count}/{len(records)}"
    )


def main() -> None:
    ap = argparse.ArgumentParser(description="Sync awesome-muse-prompts and build cinema gallery.html.")
    ap.add_argument("--rebuild-only", action="store_true", help="Skip GitHub fetch; rebuild from local JSON + thumbs")
    ap.add_argument("--refresh-thumbs", action="store_true", help="Re-download thumbnails from true-ratio coverUrl")
    args = ap.parse_args()

    RES_DIR.mkdir(parents=True, exist_ok=True)
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)

    thumb_map: dict[str, str] = {}
    if args.rebuild_only and not args.refresh_thumbs:
        if not PROMPTS_JSON.exists():
            raise SystemExit(f"Missing local {PROMPTS_JSON}. Run without --rebuild-only first.")
        muse_data = json.loads(PROMPTS_JSON.read_text(encoding="utf-8"))
        items = muse_data.get("prompts") or []
        for it in items:
            slug = it.get("slug") or ""
            cached = find_cached_thumb(slug)
            if cached:
                thumb_map[slug] = cached
        print(f"Rebuild-only mode: loaded {len(items)} muse prompts, {len(thumb_map)} cached thumbnails")
    else:
        if args.rebuild_only:
            muse_data = json.loads(PROMPTS_JSON.read_text(encoding="utf-8"))
            items = muse_data.get("prompts") or []
            print(f"Refreshing thumbnails for {len(items)} local muse prompts from coverUrl ...")
        else:
            print(f"Fetching {PROMPTS_URL} ...")
            raw = fetch_bytes(PROMPTS_URL, timeout=30).decode("utf-8")
            muse_data = json.loads(raw)
            PROMPTS_JSON.write_text(raw, encoding="utf-8")
            items = muse_data.get("prompts") or []
            print(f"Saved {len(items)} prompts -> {PROMPTS_JSON}")

        ok_dl = 0
        ok_cached = 0
        fails = []
        with ThreadPoolExecutor(max_workers=12) as ex:
            futs = [ex.submit(download_thumb, it, args.refresh_thumbs) for it in items]
            for f in as_completed(futs):
                slug, fname, status = f.result()
                if fname:
                    thumb_map[slug] = fname
                    if status == "cached":
                        ok_cached += 1
                    else:
                        ok_dl += 1
                else:
                    fails.append((slug, status))
        print(f"Thumbnails ready: {len(thumb_map)}/{len(items)} (downloaded={ok_dl}, cached={ok_cached}, fails={len(fails)})")
        if fails:
            for s, st in fails[:10]:
                print("  FAIL:", s, st)

    custom_data = load_custom_data()
    build_gallery(muse_data, thumb_map, custom_data)


if __name__ == "__main__":
    main()
