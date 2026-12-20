#!/usr/bin/env python3
"""Add or update an entry in resources/custom_prompts.json and optionally rebuild gallery.html."""

import argparse
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

SKILL_ROOT = Path(__file__).resolve().parent.parent
RES_DIR = SKILL_ROOT / "resources"
THUMBS_DIR = RES_DIR / "thumbs"
CUSTOM_JSON = RES_DIR / "custom_prompts.json"
SYNC_SCRIPT = Path(__file__).resolve().parent / "sync_repo.py"
REMAKE_DIR = Path.home() / ".cache" / "ai-creator-kit" / "remake_refs"

DEFAULT_TOPICS = [
    {"slug": "custom-video", "nameZh": "自建·视频灵感"},
    {"slug": "custom-image", "nameZh": "自建·图片风格"},
    {"slug": "custom-remake", "nameZh": "自建·爆款复刻"},
    {"slug": "custom-craft", "nameZh": "自建·创作方法"},
]

KIND_DEFAULT_TOPIC = {
    "video": "custom-video",
    "image": "custom-image",
    "remake": "custom-remake",
    "guide": "custom-craft",
}


def now_iso() -> str:
    return datetime.now(ZoneInfo("Asia/Shanghai")).isoformat(timespec="seconds")


def load_custom() -> dict:
    if not CUSTOM_JSON.exists():
        return {"updatedAt": now_iso(), "topics": list(DEFAULT_TOPICS), "prompts": []}
    data = json.loads(CUSTOM_JSON.read_text(encoding="utf-8"))
    data.setdefault("topics", list(DEFAULT_TOPICS))
    data.setdefault("prompts", [])
    return data


def save_custom(data: dict) -> None:
    CUSTOM_JSON.parent.mkdir(parents=True, exist_ok=True)
    CUSTOM_JSON.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def parse_bool(val: str) -> bool:
    v = val.strip().lower()
    if v in ("1", "true", "yes", "y", "是"):
        return True
    if v in ("0", "false", "no", "n", "否"):
        return False
    raise argparse.ArgumentTypeError(f"Expected true/false, got: {val}")


def main() -> None:
    ap = argparse.ArgumentParser(description="Add or update a custom inspiration entry.")
    ap.add_argument("--slug", required=True, help="Unique slug (letters, digits, hyphens, underscores)")
    ap.add_argument("--title", required=True, help="Chinese title")
    ap.add_argument("--title-en", default="", help="Optional English title")
    ap.add_argument("--kind", choices=["video", "image", "remake", "guide"], required=True, help="Entry kind")
    ap.add_argument("--topic", default="", help="Topic slug (defaults by kind)")
    ap.add_argument("--topic-name", default="", help="Optional Chinese name for topic (adds/updates topic)")
    ap.add_argument("--ratio", default="", help="Aspect ratio e.g. 9:16, 16:9, 3:4, 1:1")
    ap.add_argument("--model", default="", help="Model or workflow label e.g. Midjourney V9, Seedance 2.0")
    ap.add_argument("--tags", default="", help="Comma-separated Chinese tags")
    ap.add_argument("--prompt-zh", default="", help="Chinese prompt text")
    ap.add_argument("--prompt-file", default="", help="Read Chinese prompt text from file")
    ap.add_argument("--prompt-en", default="", help="Optional English prompt text")
    ap.add_argument("--notes", default="", help="Creation notes, insights, or step-by-step summary")
    ap.add_argument("--thumb", default="", help="Local cover image path (copied to resources/thumbs/)")
    ap.add_argument("--local-video", default="", help="Local reference video path (stored privately in ~/.cache/ai-creator-kit/remake_refs/)")
    ap.add_argument("--remake-status", choices=["todo", "done", ""], default="", help="Remake status for kind=remake")
    ap.add_argument("--media-url", default="", help="Direct playable MP4 URL or high-res image URL")
    ap.add_argument("--source-url", default="", help="Original reference post/page URL")
    ap.add_argument("--needs-ref", type=parse_bool, default=None, help="Explicit true/false for reference image requirement")
    ap.add_argument("--update", action="store_true", help="Allow updating an existing entry with the same slug")
    ap.add_argument("--no-rebuild", action="store_true", help="Skip rebuilding gallery.html")
    args = ap.parse_args()

    slug = args.slug.strip()
    if not re.fullmatch(r"[a-zA-Z0-9_-]+", slug):
        print(f"Invalid slug '{slug}'. Use only letters, digits, '-' or '_'.", file=sys.stderr)
        sys.exit(1)

    prompt_zh = args.prompt_zh
    if args.prompt_file:
        prompt_zh = Path(args.prompt_file).expanduser().read_text(encoding="utf-8")
    prompt_zh = (prompt_zh or "").strip()

    data = load_custom()
    existing_idx = next((i for i, x in enumerate(data["prompts"]) if x.get("slug") == slug), None)
    if existing_idx is not None and not args.update:
        print(f"Slug '{slug}' already exists. Pass --update to overwrite it.", file=sys.stderr)
        sys.exit(1)

    topic_slug = (args.topic or "").strip() or KIND_DEFAULT_TOPIC[args.kind]
    if args.topic_name:
        existing_topic = next((t for t in data["topics"] if t.get("slug") == topic_slug), None)
        if existing_topic:
            existing_topic["nameZh"] = args.topic_name.strip()
        else:
            data["topics"].append({"slug": topic_slug, "nameZh": args.topic_name.strip()})
    elif not any(t.get("slug") == topic_slug for t in data["topics"]):
        default_name = next((t["nameZh"] for t in DEFAULT_TOPICS if t["slug"] == topic_slug), topic_slug)
        data["topics"].append({"slug": topic_slug, "nameZh": default_name})

    local_thumb = ""
    if existing_idx is not None:
        local_thumb = data["prompts"][existing_idx].get("localThumb") or ""

    if args.thumb:
        src = Path(args.thumb).expanduser().resolve()
        if not src.exists():
            print(f"Thumbnail file not found: {src}", file=sys.stderr)
            sys.exit(1)
        ext = src.suffix.lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            print(f"Unsupported thumbnail extension: {ext}", file=sys.stderr)
            sys.exit(1)
        out_ext = ".jpg" if ext == ".jpeg" else ext
        THUMBS_DIR.mkdir(parents=True, exist_ok=True)
        for old_ext in (".jpg", ".png", ".webp"):
            old_p = THUMBS_DIR / f"custom_{slug}{old_ext}"
            if old_p.exists() and old_ext != out_ext:
                old_p.unlink()
        dst = THUMBS_DIR / f"custom_{slug}{out_ext}"
        shutil.copy2(src, dst)
        local_thumb = f"resources/thumbs/{dst.name}"

    tags = [t.strip() for t in re.split(r"[,，]", args.tags) if t.strip()]
    prev = data["prompts"][existing_idx] if existing_idx is not None else {}

    local_video = prev.get("localVideo") or "" if existing_idx is not None else ""
    if args.local_video:
        vsrc = Path(args.local_video).expanduser().resolve()
        if not vsrc.exists() or not vsrc.is_file():
            print(f"Local video file not found: {vsrc}", file=sys.stderr)
            sys.exit(1)
        vext = vsrc.suffix.lower()
        if vext not in (".mp4", ".mov", ".m4v"):
            print(f"Unsupported local video extension: {vext}", file=sys.stderr)
            sys.exit(1)
        out_vext = ".mov" if vext == ".mov" else ".mp4"
        REMAKE_DIR.mkdir(parents=True, exist_ok=True)
        for old_ext in (".mp4", ".mov"):
            old_vp = REMAKE_DIR / f"{slug}{old_ext}"
            if old_vp.exists() and old_ext != out_vext:
                old_vp.unlink()
        vdst = REMAKE_DIR / f"{slug}{out_vext}"
        if vsrc != vdst.resolve():
            shutil.copy2(vsrc, vdst)
        local_video = vdst.name

    entry = {
        "slug": slug,
        "titleZh": args.title.strip(),
        "titleEn": args.title_en.strip() if args.title_en else (prev.get("titleEn") or ""),
        "kind": args.kind,
        "topicSlug": topic_slug,
        "ratio": args.ratio.strip() if args.ratio else (prev.get("ratio") or ""),
        "modelName": args.model.strip() if args.model else (prev.get("modelName") or ""),
        "tagsZh": tags if tags else (prev.get("tagsZh") or []),
        "promptZh": prompt_zh if prompt_zh or not args.update else (prev.get("promptZh") or ""),
        "promptEn": args.prompt_en.strip() if args.prompt_en else (prev.get("promptEn") or ""),
        "notes": args.notes.strip() if args.notes else (prev.get("notes") or ""),
        "localThumb": local_thumb,
        "resultUrl": args.media_url.strip() if args.media_url else (prev.get("resultUrl") or ""),
        "sourceUrl": args.source_url.strip() if args.source_url else (prev.get("sourceUrl") or ""),
        "urlZh": prev.get("urlZh") or "",
        "updatedAt": now_iso(),
    }
    if local_video:
        entry["localVideo"] = local_video
    if args.kind == "remake":
        if args.remake_status:
            entry["remakeStatus"] = args.remake_status
        else:
            entry["remakeStatus"] = "done" if entry["promptZh"] else (prev.get("remakeStatus") or "todo")
    if args.needs_ref is not None:
        entry["needsRef"] = args.needs_ref
    elif "needsRef" in prev:
        entry["needsRef"] = prev["needsRef"]

    if existing_idx is not None:
        data["prompts"][existing_idx] = entry
        action = "Updated"
    else:
        data["prompts"].insert(0, entry)
        action = "Added"

    data["updatedAt"] = now_iso()
    save_custom(data)
    print(f"{action} custom entry '{slug}' -> {CUSTOM_JSON}")
    if local_thumb:
        print(f"  Thumbnail: {local_thumb}")
    if local_video:
        print(f"  Local video (private SSD): {REMAKE_DIR / local_video}")

    if not args.no_rebuild:
        subprocess.run([sys.executable, str(SYNC_SCRIPT), "--rebuild-only"], check=True)


if __name__ == "__main__":
    main()
