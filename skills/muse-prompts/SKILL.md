---
name: muse-prompts
description: >-
  AI 视频提示词写作（8 条爆款控场铁律 + 万能填空骨架）、抖音/小红书/X 爆款视频拉片拆解与复刻反推，以及离线与在线双模 AI 灵感画廊（封装开源 MIT 仓库 museaigen/awesome-muse-prompts 126 条精选 + 自建提示词灵感 / 爆款复刻 / 创作方法）。已部署 GitHub Pages 公开站 https://juzi1234566.github.io/ai-prompt-gallery/，支持真实宽高比瀑布流、直连播片、0.5x 慢放拉片、「复制给 AI 改写」短口令与「灵感篮」多选打包。当用户要写或改写 AI 视频提示词、拆解或复刻参考爆款视频、找参考提示词、预览画风效果、根据某个 slug/标题改写词、把新发现的视频/参考片/图片/创作方法收录进灵感站，或同步更新上线时使用。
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
  - 收录自建灵感：[add_custom.py](./scripts/add_custom.py)（视频 / 图片 / **爆款复刻 `remake`** / 创作方法笔记一键追加或更新；`--local-video` 会把参考原片私密存进 `~/.cache/ai-creator-kit/remake_refs/` 供本机慢放拉片，绝不推送到公开站）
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

### 3. 写 AI 视频提示词的 8 条爆款控场铁律 + 万能填空骨架（强制执行）
无论从零写词、改写库内参考，还是做爆款复刻，默认输出 **300–800 字高听话度中文词**，并逐条遵循以下 8 条铁律：
1. **首行定生死（一次锁 5 项）**：开头先声明「所有左右均以观看者视角为准。」，紧接着写清画幅（如 `9:16` 竖屏）+ 总时长（5 秒 / 8 秒 / 10 秒）+ 倍速节奏（实时 1 倍速 / 前快后慢）+ 首帧身份锁（以图 1 作开场第 0 帧）+ 机位（固定机位禁数字变焦，或轻微手持）+ 无字幕、无水印。
2. **构图用画高 / 画宽百分比，不用虚词**：把“中景偏上”写成硬坐标，如「头顶约在画高 14%、双眼约在画高 21%、人物居中占画宽约 65%」；切大特写写「鼻梁约在画宽 30%、双眼约在画高 34%」。
3. **锁 1–2 个高辨识度配饰锚点**：除五官发型外，写死 1–2 件不变配饰（如大号银色金属圆环耳环、细银手链、珍珠耳钉），跨甩头、转身与硬切变装时最稳。
4. **300–800 字甜点区 + 按 1–2.5 秒分段动作链**：顺人体发力顺序拆 3–5 段（先眼神 / 手指 → 再手臂 / 衣袖 → 最后甩头 / 转身），每段只写 1 个核心物理动作；拒绝照搬万字逐帧反推长词。
5. **爆款转场 4 大稳法（禁写魔法闪光 / 炫酷特效）**：
   - ① 物理遮挡硬切：手掌 / 宽大衣袖 / 门框贴镜压黑，在第 X.X 秒完成一次隐藏硬切，明写「不要渐变、不要闪白」；
   - ② 卡点动作触发硬切：响指 / 踢腿 / 甩头瞬间同步换装换景；
   - ③ 虚焦拉焦亮相：0–2 秒大幅失焦 → 拉焦到双眼眼亮；
   - ④ 动静变速反差：前半 1 倍速强动势（甩袖、甩发），后半切慢动作或极静大特写定格。
6. **刻意写光学不完美（去 AI 塑料感）**：棚拍硬光片写「锐利硬光边界 + 柔和微胶片颗粒 + 自然运动拖影」；生活抓拍片写「手机大景深 + 暗部轻微高感颗粒 + 轻微手持晃动」；删掉或禁止 8K、超锐利、大师摄影、HDR 锐化。
7. **声音分层写清楚**：要直出原声对白，写清「年轻女性自然清亮普通话 + 引号台词 + 风声 / 环境音打底 + 不要配乐」；要进剪辑软件配踩拍 BGM，明写「无配乐、人物不说话、嘴唇自然闭合、不做口型」。
8. **万能防崩禁令收尾**：`全程同一张脸同一套穿搭，不要五官变形，不要多余手指，不要渐变闪白，不要数字变焦，不要推拉摇移，不要字幕、水印和贴纸。`

**万能爆款视频提示词填空骨架（直接复制改括号）**：
```text
所有左右均以观看者视角为准。[实时 1 倍速 / 前快后慢]，[9:16 竖屏]，[5/8/10 秒]。以提供的[图 1]作为开场第 0 帧，全程[固定机位禁数字变焦 / 轻微手持感]，无字幕、无水印、[无配乐且人物不说话嘴唇自然闭合 / 仅保留自然人声台词与环境音]。

构图坐标与主体锚点：开场头顶约在画高 [14%]、双眼约在画高 [21%]、人物居中占画宽约 [65%]。同一位[年龄+气质+五官+发型]，佩戴不变的[1–2 个高辨识度配饰锚点]，穿[具体面料+颜色穿搭]。背景为[极简高对比幕布 / 具体生活场景]。

分段动作链（总长 [X] 秒，第 [Y.Y] 秒完成[一次隐藏硬切 / 拉焦亮相]）：
0.0–[1.5] 秒：[钩子蓄力动作，如手掌虚焦挡镜 / 失焦开场 / 低头蓄势]。
[1.5–3.0] 秒：[触发过渡动作，如宽大白袖横扫遮脸 / 响指 / 甩头]。
[3.0–5.0] 秒：[第一波高点释放，写清头发、衣摆物理惯性与接住光线瞬间的定格感]。
[5.0–5.6] 秒：[物理遮挡压黑完成一次隐藏硬切至图 2，不要渐变、不要闪白]。
[5.6–8.0] 秒：[结尾反差定格，如极近侧颜硬光大特写，仅保留轻缓呼吸与眨眼微动]。

光线与质感：[光源方向 + 色温 + 阴影硬边界]，保留[真实皮肤微纹理 / 微胶片颗粒 / 自然运动拖影]。
避免：五官变形、换脸、多余手指、服装漂移、渐变闪白、HDR 锐化、字幕与水印。
```

### 3.5 爆款复刻（`remake`）标准拉片拆解 → 反推 → 回填闭环
1. **读本机无水印原片 + 查版权**：从 `~/.cache/ai-creator-kit/remake_refs/<localVideo>` 读取参考原片（**严禁推送至公开 GitHub Pages**），抽取 6–8 帧关键帧做拉片图；核查原片是否含脸模/肖像版权水印（若有则明确走原创主角/配色重构，不原片换脸）。
2. **拆结构 + 双层叠加写词**：拆解总时长、机位/光线、开场钩子、过渡遮挡、高点定格与暗切/反转收尾；叠用 `realistic-portrait-craft` 写母图中文提示词，再套用上节 8 条铁律分别给出「一段直出版」与「ChatCut 踩拍分段版」视频中文提示词。
3. **回填更新画廊**：运行 `add_custom.py --kind remake --remake-status done` 回填反推提示词与备注，再执行 `deploy_pages.py` 同步公开画廊（公开站仅同步文字与 WebP 缩略图，零 `.mp4` 上传）。

### 4. 追加「自建灵感」并一键发布上线
当用户说“把这条视频/图片风格/创作方法/爆款参考收进灵感站”时（先确认不含私密内容）：
```bash
python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/add_custom.py \
  --slug "unique-slug" \
  --title "中文标题" \
  --kind video|image|remake|guide \
  --ratio "9:16" \
  --model "Midjourney V9" \
  --tags "港风,夜景" \
  --prompt-zh "中文提示词" \
  --notes "核心创作思路或复盘要点" \
  --thumb "/path/to/cover.png" \
  --media-url "https://..." \
  --source-url "https://..." \
  --local-video "/path/to/ref.mp4" \
  --remake-status todo|done
```
（其中 `--local-video` 与 `--remake-status todo|done` 仅 `remake` 使用，参考原片私密存进 `~/.cache/ai-creator-kit/remake_refs/`，不推送至公开站。）
写入并自动重建 `gallery.html` 后，推送上线：
```bash
python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/deploy_pages.py --message "新增灵感：<中文标题>"
```

### 5. 随时同步上游 Muse 词库并上线
当用户要求“同步一下 Muse 提示词库 / 更新灵感站”时，运行一条命令即可完成上游拉取（保留 `custom_prompts.json`）、重建画廊并推送 GitHub Pages：
```bash
python3 ~/.gemini/config/plugins/ai-creator-kit/skills/muse-prompts/scripts/deploy_pages.py --sync --message "同步 Muse 提示词库"
```
