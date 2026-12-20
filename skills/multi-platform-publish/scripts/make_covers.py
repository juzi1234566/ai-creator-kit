#!/usr/bin/env python3
"""Generate platform-specific cover images + safe-zone check preview using native macOS Swift."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

SWIFT_CODE = r"""
import Foundation
import AppKit
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

struct CoverSpec: Decodable {
    let filename: String
    let label: String
    let width: Int
    let height: Int
    let ext: String
    let kind: String // "video_34", "video_43", "video_169", "art_235", "art_11", "art_52"
}

struct Config: Decodable {
    let inputPath: String
    let outDir: String
    let previewPath: String
    let previewTitle: String
    let focalY: Double
    let specs: [CoverSpec]
}

let cfgData = try! Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
let cfg = try! JSONDecoder().decode(Config.self, from: cfgData)

guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: cfg.inputPath) as CFURL, nil),
      let srcImg = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
    fputs("Failed to load input image: \(cfg.inputPath)\n", stderr)
    exit(1)
}

let sw = Double(srcImg.width)
let sh = Double(srcImg.height)
let fm = FileManager.default
try? fm.createDirectory(atPath: cfg.outDir, withIntermediateDirectories: true)

func renderCrop(spec: CoverSpec) -> CGImage {
    let tw = spec.width
    let th = spec.height
    let targetRatio = Double(tw) / Double(th)
    let srcRatio = sw / sh

    var cropW = sw
    var cropH = sh
    var cropX = 0.0
    var cropY = 0.0

    if srcRatio > targetRatio {
        // Source wider than target: crop width centered
        cropW = sh * targetRatio
        cropX = (sw - cropW) / 2.0
    } else {
        // Source taller than target: crop height anchored by focalY (0 = top, 1 = bottom)
        cropH = sw / targetRatio
        let maxShift = sh - cropH
        cropY = max(0.0, min(maxShift, maxShift * cfg.focalY))
    }

    let cropRect = CGRect(x: cropX, y: cropY, width: cropW, height: cropH).integral
    let cropped = srcImg.cropping(to: cropRect) ?? srcImg

    let ctx = CGContext(
        data: nil,
        width: tw,
        height: th,
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    )!
    ctx.interpolationQuality = .high
    ctx.draw(cropped, in: CGRect(x: 0, y: 0, width: tw, height: th))
    return ctx.makeImage()!
}

func saveImage(_ img: CGImage, to path: String, ext: String) {
    let uti: CFString = (ext == "jpg" || ext == "jpeg") ? (UTType.jpeg.identifier as CFString) : (UTType.png.identifier as CFString)
    let dst = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, uti, 1, nil)!
    let props: CFDictionary? = (ext == "jpg" || ext == "jpeg")
        ? [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary
        : nil
    CGImageDestinationAddImage(dst, img, props)
    guard CGImageDestinationFinalize(dst) else {
        fputs("Failed to write: \(path)\n", stderr)
        exit(1)
    }
}

var rendered: [(CoverSpec, CGImage)] = []
for s in cfg.specs {
    let img = renderCrop(spec: s)
    let outPath = (cfg.outDir as NSString).appendingPathComponent(s.filename)
    saveImage(img, to: outPath, ext: s.ext)
    print("WROTE|\(s.filename)|\(img.width)x\(img.height)")
    rendered.append((s, img))
}

// Build safe-zone contact sheet preview
let cols = rendered.count <= 2 ? rendered.count : min(3, rendered.count)
let rows = (rendered.count + cols - 1) / cols
let cellW: CGFloat = 520
let cellH: CGFloat = 400
let pad: CGFloat = 20
let headerH: CGFloat = 60
let labelH: CGFloat = 46
let totalW = Int(CGFloat(cols) * cellW + CGFloat(cols + 1) * pad)
let totalH = Int(headerH + CGFloat(rows) * (cellH + labelH) + CGFloat(rows + 1) * pad)

let pctx = CGContext(
    data: nil,
    width: totalW,
    height: totalH,
    bitsPerComponent: 8,
    bytesPerRow: 0,
    space: CGColorSpaceCreateDeviceRGB(),
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
)!
pctx.setFillColor(CGColor(red: 0.06, green: 0.07, blue: 0.09, alpha: 1.0))
pctx.fill(CGRect(x: 0, y: 0, width: totalW, height: totalH))

let gc = NSGraphicsContext(cgContext: pctx, flipped: false)
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = gc

let titleAttrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.boldSystemFont(ofSize: 22),
    .foregroundColor: NSColor(white: 0.96, alpha: 1.0),
]
let subTitleAttrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: 13),
    .foregroundColor: NSColor(red: 0.96, green: 0.73, blue: 0.26, alpha: 1.0),
]
NSString(string: cfg.previewTitle).draw(at: NSPoint(x: pad, y: CGFloat(totalH) - 36), withAttributes: titleAttrs)
NSString(string: "红框 = 平台遮挡/禁字区   琥珀虚线 = 二次裁切保留框（原图仅作参考，请核对眼睛、片名与主体）").draw(at: NSPoint(x: pad, y: CGFloat(totalH) - 56), withAttributes: subTitleAttrs)

func drawDashRect(_ ctx: CGContext, rect: CGRect, color: CGColor) {
    ctx.saveGState()
    ctx.setStrokeColor(color)
    ctx.setLineWidth(2.2)
    ctx.setLineDash(phase: 0, lengths: [8, 5])
    ctx.stroke(rect)
    ctx.restoreGState()
}

func drawDangerRect(_ ctx: CGContext, rect: CGRect, text: String) {
    ctx.saveGState()
    ctx.setFillColor(CGColor(red: 0.94, green: 0.27, blue: 0.27, alpha: 0.26))
    ctx.fill(rect)
    ctx.setStrokeColor(CGColor(red: 0.98, green: 0.45, blue: 0.45, alpha: 0.9))
    ctx.setLineWidth(1.6)
    ctx.stroke(rect)
    let attrs: [NSAttributedString.Key: Any] = [
        .font: NSFont.boldSystemFont(ofSize: 11),
        .foregroundColor: NSColor.white,
    ]
    NSString(string: text).draw(at: NSPoint(x: rect.minX + 6, y: rect.midY - 7), withAttributes: attrs)
    ctx.restoreGState()
}

let amber = CGColor(red: 0.96, green: 0.73, blue: 0.26, alpha: 0.95)
let lblAttrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: 14, weight: .semibold),
    .foregroundColor: NSColor(white: 0.94, alpha: 1.0),
]
let metaAttrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: 11.5),
    .foregroundColor: NSColor(white: 0.65, alpha: 1.0),
]

for (i, pair) in rendered.enumerated() {
    let spec = pair.0
    let img = pair.1
    let r = i / cols
    let c = i % cols
    let x = pad + CGFloat(c) * (cellW + pad)
    let yTop = CGFloat(totalH) - headerH - pad - CGFloat(r) * (cellH + labelH + pad)
    let boxY = yTop - cellH
    let boxRect = CGRect(x: x, y: boxY, width: cellW, height: cellH)

    pctx.setFillColor(CGColor(red: 0.03, green: 0.035, blue: 0.045, alpha: 1.0))
    pctx.fill(boxRect)

    let iw = CGFloat(img.width)
    let ih = CGFloat(img.height)
    let sc = min((cellW - 8) / iw, (cellH - 8) / ih)
    let dw = iw * sc
    let dh = ih * sc
    let dx = x + (cellW - dw) / 2.0
    let dy = boxY + (cellH - dh) / 2.0
    let drawRect = CGRect(x: dx, y: dy, width: dw, height: dh)
    pctx.draw(img, in: drawRect)

    // Overlay platform safe-zone guides (CG y=0 is bottom)
    switch spec.kind {
    case "video_34":
        // 1:1 center preview + Douyin right buttons / bottom caption hint
        let sqH = dw
        let sqY = dy + (dh - sqH) / 2.0
        drawDashRect(pctx, rect: CGRect(x: dx, y: sqY, width: dw, height: sqH), color: amber)
        drawDangerRect(pctx, rect: CGRect(x: dx + dw * 0.84, y: dy + dh * 0.14, width: dw * 0.16, height: dh * 0.42), text: "抖音")
        drawDangerRect(pctx, rect: CGRect(x: dx, y: dy, width: dw, height: dh * 0.14), text: "底部文案区")
    case "video_43":
        // B站 middle 75% (16:9 crop) + bottom-right duration badge
        let keepH = dh * 0.75
        let keepY = dy + (dh - keepH) / 2.0
        drawDashRect(pctx, rect: CGRect(x: dx, y: keepY, width: dw, height: keepH), color: amber)
        drawDangerRect(pctx, rect: CGRect(x: dx + dw * 0.78, y: dy, width: dw * 0.22, height: dh * 0.13), text: "时长禁字")
    case "video_169":
        // 3:4 center reference for Channels profile preview
        let refW = dh * 0.75
        let refX = dx + (dw - refW) / 2.0
        drawDashRect(pctx, rect: CGRect(x: refX, y: dy, width: refW, height: dh), color: amber)
        drawDangerRect(pctx, rect: CGRect(x: dx + dw * 0.82, y: dy, width: dw * 0.18, height: dh * 0.14), text: "时长")
    case "art_235":
        // WeChat bottom 30% forbidden text + center 1:1 square
        let sqW = dh
        let sqX = dx + (dw - sqW) / 2.0
        drawDashRect(pctx, rect: CGRect(x: sqX, y: dy, width: sqW, height: dh), color: amber)
        drawDangerRect(pctx, rect: CGRect(x: dx, y: dy, width: dw, height: dh * 0.30), text: "公众号底部 30% 禁字（叠标题）")
    case "art_11":
        drawDashRect(pctx, rect: drawRect.insetBy(dx: 4, dy: 4), color: amber)
    case "art_52":
        let innerW = dw * 0.88
        let innerX = dx + (dw - innerW) / 2.0
        drawDashRect(pctx, rect: CGRect(x: innerX, y: dy + dh * 0.08, width: innerW, height: dh * 0.84), color: amber)
    default:
        break
    }

    NSString(string: spec.label).draw(at: NSPoint(x: x + 2, y: boxY - 22), withAttributes: lblAttrs)
    NSString(string: "\(spec.width) × \(spec.height) · \(spec.filename)").draw(at: NSPoint(x: x + 2, y: boxY - 40), withAttributes: metaAttrs)
}

NSGraphicsContext.restoreGraphicsState()
let outPreview = pctx.makeImage()!
saveImage(outPreview, to: cfg.previewPath, ext: "png")
print("PREVIEW|\(cfg.previewPath)|\(totalW)x\(totalH)")
"""


def specs_for_mode(name: str, mode: str) -> list[dict]:
    video_specs = [
        {"filename": f"{name}｜01_小红书&抖音竖封_3比4.png", "label": "小红书 & 抖音竖封 (3:4)", "width": 1080, "height": 1440, "ext": "png", "kind": "video_34"},
        {"filename": f"{name}｜02_B站&抖音横封_4比3.png", "label": "B站 & 抖音横封 (4:3)", "width": 1600, "height": 1200, "ext": "png", "kind": "video_43"},
        {"filename": f"{name}｜03_视频号&X横封_16比9.png", "label": "视频号 & X 横封 (16:9)", "width": 1920, "height": 1080, "ext": "png", "kind": "video_169"},
    ]
    article_specs = [
        {"filename": f"{name}｜04_公众号头图_2.35比1.jpg", "label": "公众号首条头图 (2.35:1)", "width": 1880, "height": 800, "ext": "jpg", "kind": "art_235"},
        {"filename": f"{name}｜05_公众号方图_1比1.jpg", "label": "公众号分享方图 (1:1)", "width": 1080, "height": 1080, "ext": "jpg", "kind": "art_11"},
        {"filename": f"{name}｜06_X长文头图_5比2.jpg", "label": "X 长文头图 (5:2)", "width": 2000, "height": 800, "ext": "jpg", "kind": "art_52"},
    ]
    if mode == "video":
        return video_specs
    if mode == "article":
        return article_specs
    return video_specs + article_specs


def main() -> None:
    ap = argparse.ArgumentParser(description="Auto-crop multi-platform covers and render safe-zone preview.")
    ap.add_argument("--input", "-i", required=True, help="High-res source image path")
    ap.add_argument("--out-dir", "-o", required=True, help="Output directory")
    ap.add_argument("--name", "-n", default="", help="Base title/name (defaults to input stem)")
    ap.add_argument("--mode", choices=["video", "article", "all"], default="video", help="Cover set to generate")
    ap.add_argument("--focal-y", type=float, default=0.42, help="Vertical crop focus 0.0 (top) to 1.0 (bottom)")
    args = ap.parse_args()

    in_path = Path(args.input).expanduser().resolve()
    if not in_path.exists():
        print(f"Input image not found: {in_path}", file=sys.stderr)
        sys.exit(1)

    out_dir = Path(args.out_dir).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    name = (args.name or in_path.stem).strip()
    focal_y = max(0.0, min(1.0, args.focal_y))

    cfg = {
        "inputPath": str(in_path),
        "outDir": str(out_dir),
        "previewPath": str(out_dir / f"{name}｜封面安全区核对预览.png"),
        "previewTitle": f"{name}｜多平台封面安全区核对（{args.mode}，重心 y={focal_y:.2f}）",
        "focalY": focal_y,
        "specs": specs_for_mode(name, args.mode),
    }

    with tempfile.TemporaryDirectory() as td:
        cfg_p = Path(td) / "cfg.json"
        sw_p = Path(td) / "make_covers.swift"
        cfg_p.write_text(json.dumps(cfg, ensure_ascii=False), encoding="utf-8")
        sw_p.write_text(SWIFT_CODE, encoding="utf-8")
        r = subprocess.run(["swift", str(sw_p), str(cfg_p)], capture_output=True, text=True)
        if r.returncode != 0:
            print("Swift error:\n" + r.stderr, file=sys.stderr)
            sys.exit(r.returncode)
        print(r.stdout.strip())


if __name__ == "__main__":
    main()
