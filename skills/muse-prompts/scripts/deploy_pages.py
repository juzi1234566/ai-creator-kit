#!/usr/bin/env python3
"""Mirror muse-prompts gallery & thumbnails into the GitHub Pages repo and optionally push."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent.parent
RES_DIR = SKILL_ROOT / "resources"
THUMBS_DIR = RES_DIR / "thumbs"
GALLERY_HTML = RES_DIR / "gallery.html"
SYNC_SCRIPT = Path(__file__).resolve().parent / "sync_repo.py"

def resolve_default_repo_dir() -> str:
    env_dir = os.environ.get("AI_GALLERY_REPO_DIR", "").strip()
    if env_dir:
        return env_dir
    cfg_path = Path.home() / ".config" / "ai-creator-kit" / "pages.json"
    if cfg_path.exists():
        try:
            data = json.loads(cfg_path.read_text(encoding="utf-8"))
            repo_dir = str(data.get("repoDir") or "").strip()
            if repo_dir:
                return repo_dir
        except Exception:
            pass
    return ""


DEFAULT_REPO_DIR = resolve_default_repo_dir()
SITE_URL = "https://juzi1234566.github.io/ai-prompt-gallery/"

LICENSE_TEXT = """MIT License

Copyright (c) 2026 ai-prompt-gallery contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

Attribution / 数据来源署名：
Curated Muse Video / Image prompts and metadata are synchronized from
https://github.com/museaigen/awesome-muse-prompts (MIT License).
Original video/image streams remain hosted on their respective upstream URLs.
"""

README_TEXT = f"""# AI 灵感画廊（AI Prompt Gallery）

在线浏览地址：**<{SITE_URL}>**

暗色电影级瀑布流 AI 视频、生图与创作方法灵感站，支持在线直连播放原片、慢放拉片与一键复制给 AI 改写提示词。

## 功能特点
- **真实宽高比瀑布流**：完整保留 `9:16` 竖屏、`16:9` 横屏、`4:3`、`3:4` 等原始比例，不再裁头切脚或堆叠挡脸标签。
- **视频直接可播**：桌面端悬停静音预览，点开影院弹窗直连播放高清 `.mp4` 原片，支持 **`0.5x / 1x / 1.5x` 慢放拉片**、键盘 `←`/`→` 切条、`Space` 播放/暂停、`Esc` 关闭。
- **联动 AI 改写**：每条提供 **「复制给 AI 改写」** 短口令按钮，并支持加入 **「灵感篮」** 多选打包复制。
- **预留「自建灵感」分组**：除同步开源 Muse 提示词库外，后续收集的视频、图片风格与创作方法笔记可持续追加并一键发布。

## 版权与数据来源
- Muse 提示词数据与封面来自开源仓库 [`museaigen/awesome-muse-prompts`](https://github.com/museaigen/awesome-muse-prompts)（MIT 协议）。
- 视频与高清原图均流式直连官方源地址播放，不重复占用本仓库体积。
- 请勿向公开仓库提交私人照片、未发布商业脚本、账号凭据或私人信息。

## 更新与发布
本仓库为静态站点输出目录，由本机 `muse-prompts` Skill 维护与同步：
- 增量同步上游并发布：`python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/deploy_pages.py --sync`
- 仅重建本地改动并发布：`python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/deploy_pages.py --rebuild`
"""


def run(cmd: list[str], cwd: Path | None = None, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, cwd=str(cwd) if cwd else None, check=check, capture_output=True, text=True)


def mirror_thumbs(src_dir: Path, dst_dir: Path) -> tuple[int, int]:
    dst_dir.mkdir(parents=True, exist_ok=True)
    src_files = {p.name: p for p in src_dir.iterdir() if p.is_file() and p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")}
    copied = 0
    for name, src_p in src_files.items():
        dst_p = dst_dir / name
        if not dst_p.exists() or dst_p.stat().st_size != src_p.stat().st_size or dst_p.read_bytes() != src_p.read_bytes():
            shutil.copy2(src_p, dst_p)
            copied += 1
    removed = 0
    for dst_p in list(dst_dir.iterdir()):
        if dst_p.name not in src_files:
            if dst_p.is_file():
                dst_p.unlink()
                removed += 1
            elif dst_p.is_dir():
                shutil.rmtree(dst_p)
                removed += 1
    return copied, removed


def ensure_git_identity(repo_dir: Path) -> None:
    name_r = run(["git", "config", "--get", "user.name"], cwd=repo_dir, check=False)
    email_r = run(["git", "config", "--get", "user.email"], cwd=repo_dir, check=False)
    if name_r.returncode != 0 or not name_r.stdout.strip() or email_r.returncode != 0 or not email_r.stdout.strip():
        raise SystemExit(
            "Git user.name / user.email not configured. Run:\n"
            '  git config --local user.name "Your Name"\n'
            '  git config --local user.email "you@example.com"'
        )


def main() -> None:
    ap = argparse.ArgumentParser(description="Publish muse-prompts gallery to GitHub Pages repo.")
    ap.add_argument("--sync", action="store_true", help="Run sync_repo.py to fetch upstream updates first")
    ap.add_argument("--rebuild", action="store_true", help="Run sync_repo.py --rebuild-only first")
    ap.add_argument("--repo-dir", default=DEFAULT_REPO_DIR, help="Target local git repo directory (or set AI_GALLERY_REPO_DIR)")
    ap.add_argument("--message", "-m", default="更新 AI 灵感画廊", help="Git commit message")
    ap.add_argument("--no-push", action="store_true", help="Stage and commit only; do not push")
    args = ap.parse_args()

    if args.sync:
        subprocess.run([sys.executable, str(SYNC_SCRIPT)], check=True)
    elif args.rebuild:
        subprocess.run([sys.executable, str(SYNC_SCRIPT), "--rebuild-only"], check=True)

    if not GALLERY_HTML.exists():
        raise SystemExit(f"Missing {GALLERY_HTML}. Run sync_repo.py --rebuild-only first.")

    if not args.repo_dir:
        raise SystemExit(
            "Missing target Pages repo directory. Pass --repo-dir <your-pages-repo>, "
            "set environment variable AI_GALLERY_REPO_DIR, or configure ~/.config/ai-creator-kit/pages.json. "
            "To rebuild the local gallery only, run sync_repo.py --rebuild-only."
        )
    repo_dir = Path(args.repo_dir).expanduser().resolve()
    repo_dir.mkdir(parents=True, exist_ok=True)
    if not (repo_dir / ".git").exists():
        raise SystemExit(f"Not a git repository: {repo_dir}. Run `git init -b main` first.")

    shutil.copy2(GALLERY_HTML, repo_dir / "index.html")
    copied, removed = mirror_thumbs(THUMBS_DIR, repo_dir / "thumbs")
    (repo_dir / ".nojekyll").write_text("", encoding="utf-8")
    (repo_dir / "LICENSE").write_text(LICENSE_TEXT, encoding="utf-8")
    (repo_dir / "README.md").write_text(README_TEXT, encoding="utf-8")
    print(f"Mirrored site into {repo_dir} (index.html updated, thumbs copied={copied}, removed={removed})")

    ensure_git_identity(repo_dir)
    run(["git", "add", "-A"], cwd=repo_dir)
    st = run(["git", "status", "--porcelain"], cwd=repo_dir)
    if not st.stdout.strip():
        print("No changes to commit.")
    else:
        run(["git", "commit", "-m", args.message], cwd=repo_dir)
        log = run(["git", "log", "-1", "--oneline"], cwd=repo_dir)
        print(f"Committed: {log.stdout.strip()}")

    if not args.no_push:
        rem = run(["git", "remote", "get-url", "origin"], cwd=repo_dir, check=False)
        if rem.returncode != 0:
            raise SystemExit("No git remote 'origin' configured. Create/attach remote first or pass --no-push.")
        p = run(["git", "push", "origin", "main"], cwd=repo_dir)
        print("Pushed to origin/main.")
        if p.stderr.strip():
            print(p.stderr.strip())
    print(f"Site URL: {SITE_URL}")


if __name__ == "__main__":
    main()
