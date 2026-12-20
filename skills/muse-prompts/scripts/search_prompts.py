#!/usr/bin/env python3
"""Search offline awesome-muse-prompts library and optionally render a preview contact sheet."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent.parent
RES_DIR = SKILL_ROOT / "resources"
PROMPTS_JSON = RES_DIR / "prompts.json"
CUSTOM_JSON = RES_DIR / "custom_prompts.json"
THUMBS_DIR = RES_DIR / "thumbs"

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
    "custom-craft": "自建·创作方法",
}

REF_RE = re.compile(
    r"((?<!无需)(?<!不需要)(?<!不用)(?<!无)参考图|首帧|大头照|三视图|输入图像|输入图片|@图片|first\s+frame|"
    r"(?<!no\s)reference\s+image|input\s+image|identity\s+lock|我和30年后的自己|保留人物容貌|保持其相似度|图\s*1|图\s*2)",
    re.I,
)
AGENT_NOTE_RE = re.compile(r"(生成后放大检查|验收逐项核对|交付说明|再交付)", re.I)

SWIFT_SHEET = r"""
import Foundation
import AppKit
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
let manifestPath = args[1]
let outPath = args[2]
let title = args[3]
let data = try! Data(contentsOf: URL(fileURLWithPath: manifestPath))
let entries = try! JSONSerialization.jsonObject(with: data) as! [[String: String]]

let cols = min(4, max(1, entries.count))
let rows = (entries.count + cols - 1) / cols
let cellW: CGFloat = 380
let cellH: CGFloat = 420
let pad: CGFloat = 12
let headerH: CGFloat = 48
let labelH: CGFloat = 44
let totalW = Int(CGFloat(cols) * cellW + CGFloat(cols + 1) * pad)
let totalH = Int(headerH + CGFloat(rows) * (cellH + labelH) + CGFloat(rows + 1) * pad)

let ctx = CGContext(
    data: nil, width: totalW, height: totalH, bitsPerComponent: 8, bytesPerRow: 0,
    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
)!
ctx.setFillColor(CGColor(red: 0.06, green: 0.07, blue: 0.09, alpha: 1.0))
ctx.fill(CGRect(x: 0, y: 0, width: totalW, height: totalH))

let gc = NSGraphicsContext(cgContext: ctx, flipped: false)
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = gc

let titleAttrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.boldSystemFont(ofSize: 20),
    .foregroundColor: NSColor(white: 0.96, alpha: 1.0),
]
NSString(string: title).draw(at: NSPoint(x: pad + 2, y: CGFloat(totalH) - headerH + 10), withAttributes: titleAttrs)

for (i, e) in entries.enumerated() {
    let r = i / cols
    let c = i % cols
    let x = pad + CGFloat(c) * (cellW + pad)
    let yTop = CGFloat(totalH) - headerH - pad - CGFloat(r) * (cellH + labelH + pad)
    let y = yTop - cellH
    let rect = CGRect(x: x, y: y, width: cellW, height: cellH)
    ctx.setFillColor(CGColor(red: 0.04, green: 0.04, blue: 0.05, alpha: 1.0))
    ctx.fill(rect)
    if let p = e["path"], !p.isEmpty,
       let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
       let img = CGImageSourceCreateImageAtIndex(src, 0, nil) {
        ctx.saveGState()
        ctx.clip(to: rect)
        let iw = CGFloat(img.width), ih = CGFloat(img.height)
        let sc = min(cellW / iw, cellH / ih)
        let dw = iw * sc, dh = ih * sc
        ctx.draw(img, in: CGRect(x: x + (cellW - dw) / 2, y: y + (cellH - dh) / 2, width: dw, height: dh))
        ctx.restoreGState()
    }
    let badgeText = e["badge"] ?? ""
    if !badgeText.isEmpty {
        ctx.setFillColor(CGColor(red: 0, green: 0, blue: 0, alpha: 0.78))
        ctx.fill(CGRect(x: x + 6, y: y + cellH - 28, width: 190, height: 22))
        let bAttrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.boldSystemFont(ofSize: 12),
            .foregroundColor: NSColor(red: 1.0, green: 0.85, blue: 0.35, alpha: 1.0),
        ]
        NSString(string: badgeText).draw(at: NSPoint(x: x + 12, y: y + cellH - 25), withAttributes: bAttrs)
    }
    let lAttrs: [NSAttributedString.Key: Any] = [
        .font: NSFont.systemFont(ofSize: 13, weight: .semibold),
        .foregroundColor: NSColor(white: 0.92, alpha: 1.0),
    ]
    let sAttrs: [NSAttributedString.Key: Any] = [
        .font: NSFont.systemFont(ofSize: 11),
        .foregroundColor: NSColor(white: 0.65, alpha: 1.0),
    ]
    NSString(string: e["title"] ?? "").draw(at: NSPoint(x: x + 4, y: y - 20), withAttributes: lAttrs)
    NSString(string: e["meta"] ?? "").draw(at: NSPoint(x: x + 4, y: y - 38), withAttributes: sAttrs)
}

NSGraphicsContext.restoreGraphicsState()
let outImg = ctx.makeImage()!
let dst = CGImageDestinationCreateWithURL(URL(fileURLWithPath: outPath) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dst, outImg, nil)
guard CGImageDestinationFinalize(dst) else { exit(1) }
print("Wrote preview sheet: \(outPath) (\(totalW)x\(totalH), \(entries.count) tiles)")
"""


def find_thumb(slug: str, item: dict | None = None) -> str:
    if item:
        lt = (item.get("localThumb") or "").strip()
        if lt:
            p = THUMBS_DIR / Path(lt).name
            if p.exists():
                return str(p)
    for prefix in (f"custom_{slug}", slug):
        for ext in (".jpg", ".png", ".webp"):
            p = THUMBS_DIR / f"{prefix}{ext}"
            if p.exists():
                return str(p)
    return ""


def load_data():
    if not PROMPTS_JSON.exists() and not CUSTOM_JSON.exists():
        print("Local prompts.json not found. Run scripts/sync_repo.py first.", file=sys.stderr)
        sys.exit(1)
    topics_meta = dict(TOPIC_ZH_FALLBACK)
    merged = []

    if CUSTOM_JSON.exists():
        try:
            cdata = json.loads(CUSTOM_JSON.read_text(encoding="utf-8"))
            for t in cdata.get("topics") or []:
                if isinstance(t, dict) and t.get("slug"):
                    topics_meta[t["slug"]] = t.get("nameZh") or t.get("titleZh") or topics_meta.get(t["slug"], t["slug"])
            for x in cdata.get("prompts") or []:
                item = dict(x)
                item["_source"] = "custom"
                merged.append(item)
        except Exception as e:
            print(f"Warning: failed to read {CUSTOM_JSON}: {e}", file=sys.stderr)

    if PROMPTS_JSON.exists():
        data = json.loads(PROMPTS_JSON.read_text(encoding="utf-8"))
        for t in data.get("topics") or []:
            if isinstance(t, dict) and t.get("slug"):
                topics_meta[t["slug"]] = t.get("titleZh") or t.get("nameZh") or topics_meta.get(t["slug"], t["slug"])
        for x in data.get("prompts") or []:
            item = dict(x)
            item["_source"] = "muse"
            merged.append(item)

    return merged, topics_meta


def has_ref(item: dict) -> bool:
    if "needsRef" in item:
        return bool(item["needsRef"])
    return bool(REF_RE.search(f"{item.get('promptZh') or ''}\n{item.get('promptEn') or ''}"))


def main() -> None:
    ap = argparse.ArgumentParser(description="Search offline awesome-muse-prompts + custom inspirations library.")
    ap.add_argument("--query", "-q", default="", help="Keywords separated by spaces (AND match)")
    ap.add_argument("--source", choices=["all", "muse", "custom"], default="all", help="Filter by source")
    ap.add_argument("--kind", choices=["video", "image", "guide"], default="", help="Filter by kind")
    ap.add_argument("--topic", default="", help="Filter by topic slug or Chinese substring")
    ap.add_argument("--ratio", default="", help="Filter by ratio e.g. 9:16")
    ap.add_argument("--pure-text", action="store_true", help="Exclude prompts that reference input images")
    ap.add_argument("--limit", type=int, default=12, help="Max results (default 12)")
    ap.add_argument("--show", default="", help="Show full prompt details by slug")
    ap.add_argument("--list-topics", action="store_true", help="List all topics and counts")
    ap.add_argument("--sheet", default="", help="Render matched results (up to 12) into a PNG contact sheet")
    args = ap.parse_args()

    items, topics_meta = load_data()

    if args.list_topics:
        cnt = Counter(x.get("topicSlug") or "untagged_other" for x in items)
        print(f"Total prompts: {len(items)} (custom={sum(1 for x in items if x.get('_source') == 'custom')}, muse={sum(1 for x in items if x.get('_source') == 'muse')})")
        for slug, n in cnt.most_common():
            print(f"  {slug:<28} {topics_meta.get(slug, slug):<14} {n}")
        return

    if args.show:
        match = next((x for x in items if x.get("slug") == args.show), None)
        if not match:
            print(f"Slug not found: {args.show}", file=sys.stderr)
            sys.exit(1)
        pzh = (match.get("promptZh") or "").strip()
        pen = (match.get("promptEn") or "").strip()
        notes = (match.get("notes") or "").strip()
        tslug = match.get("topicSlug") or "untagged_other"
        src_label = "自建" if match.get("_source") == "custom" else "Muse"
        print(f"=== {match.get('titleZh')} ({match.get('slug')}) ===")
        print(f"来源: {src_label} | 类型: {match.get('kind')} | 模型: {match.get('modelName')} | 比例: {match.get('ratio')} | 专题: {topics_meta.get(tslug, tslug)}")
        print(f"标签: {', '.join(match.get('tagsZh') or [])}")
        print(f"需垫图/首帧: {'是' if has_ref(match) else '否（纯文生）'}")
        if AGENT_NOTE_RE.search(pzh):
            print("提醒: 原文夹带 Agent 验收/交付指令，复用时建议去除。")
        if len(pzh) >= 3000:
            print(f"提醒: 原文长 {len(pzh)} 字（疑逐帧反推），实战建议精简为 300–800 字核心动作。")
        print(f"本地封面: {find_thumb(match['slug'], match)}")
        print(f"原片/原图直链 (resultUrl): {match.get('resultUrl') or ''}")
        print(f"原片页: {match.get('urlZh') or match.get('urlEn') or ''}")
        print(f"X 原帖: {match.get('sourceUrl') or ''}")
        if notes:
            print("\n--- 创作笔记 ---\n" + notes)
        print("\n--- 中文原词 ---\n" + pzh)
        if pen:
            print("\n--- 英文原词 ---\n" + pen)
        return

    terms = [t.lower() for t in args.query.strip().split() if t.strip()]
    results = []
    for x in items:
        tslug = x.get("topicSlug") or "untagged_other"
        tname = topics_meta.get(tslug, tslug)
        if args.source != "all" and x.get("_source") != args.source:
            continue
        if args.kind and x.get("kind") != args.kind:
            continue
        if args.topic and args.topic.lower() not in tslug.lower() and args.topic.lower() not in tname.lower():
            continue
        if args.ratio and x.get("ratio") != args.ratio:
            continue
        if args.pure_text and has_ref(x):
            continue
        if terms:
            hay = " ".join([
                x.get("slug") or "",
                x.get("titleZh") or "",
                x.get("titleEn") or "",
                tname,
                " ".join(x.get("tagsZh") or []),
                x.get("notes") or "",
                x.get("promptZh") or "",
                x.get("promptEn") or "",
            ]).lower()
            if not all(t in hay for t in terms):
                continue
        results.append(x)

    shown = results[: max(1, args.limit)]
    print(f"Matched {len(results)} prompts (showing {len(shown)}):")
    for i, x in enumerate(shown, 1):
        tslug = x.get("topicSlug") or "untagged_other"
        src_tag = "自建" if x.get("_source") == "custom" else "Muse"
        ref_tag = "需垫图" if has_ref(x) else "纯文生"
        pzh_len = len((x.get("promptZh") or "").strip())
        print(
            f"  {i:02d}. [{src_tag}|{x.get('kind')}|{x.get('ratio')}|{ref_tag}|{pzh_len}字] "
            f"{x.get('titleZh')}  (slug: {x.get('slug')} | 专题: {topics_meta.get(tslug, tslug)})"
        )

    if args.sheet and shown:
        sheet_items = shown[:12]
        entries = []
        for i, x in enumerate(sheet_items, 1):
            tslug = x.get("topicSlug") or "untagged_other"
            ref_tag = "需垫图" if has_ref(x) else "纯文生"
            entries.append(
                {
                    "path": find_thumb(x["slug"], x),
                    "badge": f"{i:02d} · {x.get('kind')} · {x.get('ratio')} · {ref_tag}",
                    "title": (x.get("titleZh") or "")[:18],
                    "meta": f"{topics_meta.get(tslug, tslug)} | {len((x.get('promptZh') or '').strip())}字",
                }
            )
        out_path = str(Path(args.sheet).expanduser().resolve())
        Path(out_path).parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as td:
            mp = Path(td) / "entries.json"
            sp = Path(td) / "sheet.swift"
            mp.write_text(json.dumps(entries, ensure_ascii=False), encoding="utf-8")
            sp.write_text(SWIFT_SHEET, encoding="utf-8")
            sheet_title = f"Muse 提示词命中预览（{args.query or args.topic or args.kind or '全部'}，共 {len(results)} 条，前 {len(sheet_items)} 条）"
            r = subprocess.run(["swift", str(sp), str(mp), out_path, sheet_title], capture_output=True, text=True)
            if r.returncode != 0:
                print("Swift sheet error:", r.stderr, file=sys.stderr)
                sys.exit(r.returncode)
            print(r.stdout.strip())


if __name__ == "__main__":
    main()
