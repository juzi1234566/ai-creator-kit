---
name: muse-prompts
description: >-
  离线与在线双模 AI 视频、生图与创作方法灵感画廊（封装开源 MIT 仓库 museaigen/awesome-muse-prompts 126 条精选 + 自建灵感分组）。已部署 GitHub Pages 公开站 https://juzi1234566.github.io/ai-prompt-gallery/，支持真实宽高比瀑布流、直连播片、0.5x 慢放拉片、「复制给 AI 改写」短口令与「灵感篮」多选打包。当用户生图或生视频想找参考提示词、预览画风效果、根据某个 slug/标题改写词、把新发现的视频/图片/创作方法收录进灵感站，或同步更新上线时使用。
---

# AI 灵感画廊（Muse + 自建灵感）Skill

本 Skill 将 `museaigen/awesome-muse-prompts`（MIT 协议，126 条精选）与用户可持续扩充的 **「自建灵感」**（视频 / 图片 / 创作方法笔记）统一为单一数据源，同时提供本地离线版与 GitHub Pages 在线版。

- **在线画廊（手机/电脑随时刷）**：<https://juzi1234566.github.io/ai-prompt-gallery/>
- **本地离线画廊**：[gallery.html](./resources/gallery.html)（双击直接浏览器打开）
- **自定义 GitHub Pages 仓库目录（可选）**：通过环境变量 `AI_GALLERY_REPO_DIR` 或 `--repo-dir <你的仓库路径>` 指定
- **数据文件**：
  - 上游 Muse 词库：[prompts.json](./resources/prompts.json)（126 条：115 视频 + 11 图片，含 `resultUrl` 直连 `.mp4` / 原图）
  - 自建灵感词库：[custom_prompts.json](./resources/custom_prompts.json)（不会被上游同步覆盖）
  - 封面缩略图：`resources/thumbs/`（优先取 `coverUrl` 真实宽高比 WebP，保留 `9:16` / `16:9` / `4:3` / `1:1` 原比例）
- **脚本工具**：
  - 检索与拼图：[search_prompts.py](./scripts/search_prompts.py)（同时查 Muse 与自建库，支持 `--show <slug>` 输出直链与笔记）
  - 增量同步与重建：[sync_repo.py](./scripts/sync_repo.py)（`--rebuild-only` / `--refresh-thumbs`）
  - 收录自建灵感：[add_custom.py](./scripts/add_custom.py)（视频 / 图片 / 创作方法笔记一键追加或更新）
  - 一键发布上线：[deploy_pages.py](./scripts/deploy_pages.py)（`--sync` / `--rebuild` 自动镜像、commit 并推送 GitHub Pages）

> 公开仓库安全红线：GitHub Pages 为公开站点，**严禁**向 `custom_prompts.json` 或仓库提交私人照片、未发布商业脚本、账号凭据或私人信息。

---

## 标准工作流

### 1. 逛画廊 → 发短口令给 AI 改写（最顺手闭环）
- 引导用户打开 [在线画廊](https://juzi1234566.github.io/ai-prompt-gallery/)：
  - 悬停静音预览视频，点开影院弹窗直连播放 `.mp4` 原片，支持 **`0.5x / 1x / 1.5x` 慢放拉片**、键盘 `←`/`→` 切条、`Space` 播放/暂停、`Esc` 关闭；
  - 点 **「复制给 AI 改写」** 或加入 **「灵感篮」** 打包多条发回对话。
- 收到用户粘贴的 `slug` 或标题后，**第一时间调用**：
  ```bash
  python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/search_prompts.py --show "<slug>"
  ```
  读取完整原词、直链与创作笔记后再按用户需求定制改写。
- 若用户在对话里模糊找风格（如“找个港风抽帧 / 日系 CCD / 90 年代怀旧”），用 `--query` + `--sheet` 生成拼图预览供挑选：
  ```bash
  python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/search_prompts.py \
    --query "港风" --limit 12 --sheet "<artifact_dir>/muse_preview.png"
  ```
  常用参数：`--source all|muse|custom`、`--kind video|image|guide`、`--topic <slug或中文>`、`--ratio 9:16`、`--pure-text`、`--list-topics`。

### 2. 透明标注真伪与垫图依赖
交付库里任何参考词时，**必须主动告知三件事**：
1. 属于 **「纯文生可直接试」** 还是 **「需垫参考图 / 首帧」**；
2. 若原文混入了原作者写给 AI Agent 的验收/交付口令（如“生成后放大检查再交付”），主动剥离或提示；
3. 若原文超过 3,000 字（多为逐帧反推长词），提醒用户实战不必照搬万字，直接抽骨架改写更稳。

### 3. 去杂定制改写（默认给 300–800 字高听话度中文词）
除非用户明确要原文，否则提取库里验证有效的 **6 大控场技巧** 改写：
1. **刻意写生活杂乱与设备不完美**：路边塑料筐、落叶不均、手机前置压缩感、轻微晃动、CCD 直闪颗粒、轻微失焦，去 AI 广告片味。
2. **物理遮挡藏硬切 / 卡点甩镜转场**：门框或人物位移运动模糊藏硬切、按整秒甩镜旋转；禁写魔法闪光变装。
3. **单图左右分工锁一致性**：左半放高清大头照锁脸、右半放三视图锁穿搭，文字穿搭仅作无参考时备用。
4. **顺人体力学写微动作**：先动眼神，再带头肩跟转；写清自然呼吸、轻眨眼、发丝随风偏移。
5. **统一观众左右坐标系 + 占比百分比 + 精确秒数分段**：声明“左右以观众视角为准”，用“身高占画高 8%”定大小，按秒分段控节奏。
6. **万能结尾防崩禁令**：`绝不完全转身露背、不要瞬移、不要快推、不要变速、不要切镜、不要字幕、不要配乐`（按镜头增减）。

### 4. 追加「自建灵感」并一键发布上线
当用户说“把这条视频/图片风格/创作方法收进灵感站”时（先确认不含私密内容）：
```bash
python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/add_custom.py \
  --slug "unique-slug" \
  --title "中文标题" \
  --kind video|image|guide \
  --ratio "9:16" \
  --model "Midjourney V9" \
  --tags "港风,夜景" \
  --prompt-zh "中文提示词" \
  --notes "核心创作思路或复盘要点" \
  --thumb "/path/to/cover.png" \
  --media-url "https://..." \
  --source-url "https://..."
```
写入并自动重建 `gallery.html` 后，如需推送到你自己的 GitHub Pages 仓库，传入 `--repo-dir`（或预先设置 `AI_GALLERY_REPO_DIR`）：
```bash
python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/deploy_pages.py --repo-dir <你的Pages仓库路径> --message "新增灵感：<中文标题>"
```

### 5. 随时同步上游 Muse 词库并上线
仅更新本地画廊时运行：
```bash
python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/sync_repo.py
```
如需同步并推送到你自己的 GitHub Pages 仓库：
```bash
python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/deploy_pages.py --repo-dir <你的Pages仓库路径> --sync --message "同步 Muse 提示词库"
```
