# Midjourney V9 全页控件实测、参数表与 20 组 Explore 样本词库

> 核查日期：2026-12-20。来源：Midjourney 官方文档（`docs.midjourney.com`）、V9 网页端登录态全页面纯只读核查（`Explore` / `Create` / `Edit` / `Style Creator` / `Moodboards` / `Personalize` / `Organize`）及 Explore（`Top day` / `Top month`）20 组高赞 V9 样本。

---

## 一、V9 网页端完整导航与控件映射

### 左侧一级导航
- `Explore` (`/explore`) · `Create` (`/imagine`) · `Edit` (`/editor`) · `Organize` (`/organize`)
- `Personalize` (`/personalize` — 审美偏好二选一打分训练页)
- `Moodboards` (`/moodboards` — 情绪板独立管理页)
- `Style Creator` (`/style-creator` — 交互式从零塑形 `--sref` 风格码)
- `Tasks` (`/tasks`) · `Folders` (`/folders`) · `Updates` · `My account`

### 1. 顶部提示栏 5 按钮明细
`Image` | `Attachments +` | `Styles +` | `Personalization +` | `Settings`

- **`Image`**：`Create`（`Image`/`Video`）、`Aspect ratio`、`Resolution`（生图：`Draft`/`Standard`/`HD`；视频：`SD`/`HD`）、`Thinking`（`Off`/`On`）
- **`Attachments +`**（无 `Omni Reference` / `Character Reference` 标签）：`Uploads` / `Liked images`；选图后提供 `Edit with prompt`、`Use for inspiration`、`Remove`；底部导流 `Use images as style references →`
- **`Styles +`**：5 个并列 Tabs：`For you`、`Liked styles`、`Liked images`、`Uploads`、`Moodboards`
- **`Personalization +`**：左侧 `Midjourney house style`（未选 Profile 时默认）+ **`Stylize`** 滑块（默认 `100`）；右侧 `V8.2/V9 profiles` 多选列表
- **`Settings`**：`Version (9)`、`Speed (Relax/Fast)`、`Raw (Standard/Raw)`、`Chaos`（Variety）、`Weird`、`Preview (Show/Hide)`、`Parameter values (Value/%)`

### 2. 已生成图详情页 & `Creation actions`
- **顶部工具栏**：`Close`、`Add to folder`、`Download image`、`Trash image`、`Like image (L)`
- **`More options (···)`（14 项）**：`Use image`、`Use as style`、`Use prompt`、`Remix`、`Download image`、`Copy image`、`Search image`、`Open in Discord`、`Open Image in new tab`、`Copy`、`Run batch as HD`、`Spotlight`、`Trash image`、`Report`
- **`Creation actions` 右上角 `Customize (⋮)`**：
  - 布局：`Compact` / `Expanded`（默认 `Expanded`）
  - 默认勾选显示：`Vary`、`Upscale`、`Rerun`
  - 默认隐藏、可手动开启：`Pan`、`Zoom`、`Remix`、`HD`、`Use`
- **默认操作按钮**：
  - `Vary`：`Subtle` / `Strong`
  - `Upscale`：`4K`
  - `Rerun`：`Standard` / `Thinking`
  - 内联编辑框：`Describe changes to make…` + `Select`、`Reframe`、`Add`（`Add reference image`）
  - `Change style`（取代旧版 Retexture）：强度 `Full strength`，含 `For you` / `Liked styles` / `Moodboards` / `Top day` / `Search`、`Random style`
  - `Animate`：详见第 4 节

### 3. 统一编辑工作区（`/editor`）
- 引导页支持：拖拽/粘贴/上传外图（`Upload image`）、粘贴图片链接（`Add image`）、选取 `Your uploads` 或 `Your recent generations`（`All`/`Liked` + 搜索）、回看 `Previous sessions`。
- V9 已取消旧版独立多层画布（`Layers` / `Erase` / `Restore` / `Retexture`），统一整合为：
  - `Describe changes to make…`
  - **`Select`**（局部涂抹选区）：`Undo` / `Redo` / `Brush size`（默认 `100`）
  - **`Reframe`**（取代 Pan/Zoom 扩图重构）：拖动手柄 + `Undo` / `Redo` + 预设比例 `16:9` / `3:2` / `4:3` / `1:1` / `3:4` / `2:3` + `Aspect ratio` 文本框
  - **`Add`**（`Add reference image`）：上传或选已有图作编辑参考

### 4. 视频功能（`Animate` & 顶栏 `Video`）
- **详情页 `Animate` 折叠面板**：`Describe the animation…`、`Start Frame` + **`+ End Frame`**、`Motion`（**`Low` / `High`，默认 `High`**）、复选框 **`Loop`** / **`HD`**、按钮 **`Animate`**。
- **官方视频参数与延长机制**：首段约 5 秒；支持 `--motion low` / `high`、`--raw`、`--loop`、`--end`、`--bs`；后续支持 `Extend`（`Auto Extend` / `Manual Extend`，每次约 +4 秒，最长约 21 秒）。

### 5. 三大风格养成页与 `Organize`
- **`Style Creator`（`/style-creator`）**：输入词点 `Start` 或选底板风格，多轮点选生成专属 `--sref` 代码；支持 `Enable hotkeys`、`Reset session`。
- **`Moodboards`（`/moodboards`）**：`New moodboard`、`All moodboards`、`Latest`、`Search moodboards`、每板提供 `Copy moodboard code` 与 `More options`。
- **`Personalize`（`/personalize`）**：按版本分组管理 Profile（`Niji V6/V7/V8`、`V6`、`V7`、`V8.2/V9 Profiles`），各组支持 `New profile` 并显示解锁积分（如 `0 of 40/200 Points`）。
- **`Organize`（`/organize`）**：按日期平铺；控制条含 `Select`（批量）、`Grid` / `List` / `Thumbnails` / `Thumbnail options`、`Filters`、`Search`。

### 关于 `Describe` 的现状说明
- 2026-12-20 实查 `/describe` 返回 404，Explore 卡片菜单与 `/editor` 均已无独立“只吐 4 条文本不触发提交”的 Describe 页面；顶部预览菜单仅保留 **`Describe and send`**（带直接发送语义）。

---

## 二、官方参数硬约束速查表

| 参数 / 机制 | 作用与取值 | 关键约束与注意事项 |
| :--- | :--- | :--- |
| `--p` / Moodboard | 应用 Profile 或情绪板 ID（多码空格分隔） | 网页端 Moodboard 在 `Styles` 内，但底层属 Personalization；**禁与 `--sw` / `--sv` 同用** |
| `--s` / `Stylize` | 艺术加工强度；同时控制 Profile / Moodboard 音量 | `50–100` 听话写实；`250–750` 强风格灌入 |
| `--sref` / `--sw` | 风格参考与权重（`0–1000`，默认 `100`） | `50–100` 平衡；`250–500+` 强锁参考画风 |
| `Use for inspiration` / `--iw` | 新版 Image Prompt，引导构图/内容/基调 | 单图须配文字；多图无文字自动融合；须正向描述新画面，禁写改图口令 |
| `Edit with prompt` / `--edit` | V9 定向编辑（取代 V7 `Omni Reference`） | 只写目标改动点；可叠加 `Styles` / `Moodboard` |
| `--draft` / `--sd` / `--hd` | 分辨率档位控制 | 探索期先用 `Draft` 省额度，中意再 `Run batch as HD` 或 `Upscale (4K)` |
| `--raw` | 关闭 MJ 默认自动美化 | 写实摄影、素颜人像、电影剧照必开 |
| `--thinking` | V9 渲染前深度推理规划 | 适合多元素空间分区、长剧本细节、精确文字排版；额外耗 GPU |
| `--exp` | 实验性美学增强（`0–100`） | 甜点区 `10–50`，超 `50` 易牺牲文字听话度 |
| `{a, b, c}` | Permutations 批量排列组合 | 单次上限：Basic `4` / Standard `10` / Pro&Mega `40` |
| `::` | Multi-Prompts 拆词与权重 | 如 `space:: ship`、词组分别赋权重 |
| `--seed` | 固定随机起始噪声 | 用于控制变量对比微调效果 |
| `--tile` | 无缝平铺贴图 | 适合壁纸、织物与三维材质 |
| `--motion` / `--loop` / `--end` | 视频运动幅度和循环/尾帧 | 人像/氛围/繁复饰品务必切 `low` |

---

## 三、Explore 20 组高赞 V9 样本归纳的高频母语词汇

### 电影感与胶片真实感（中英对照）
- `35mm Kodak film` / `16mm analog film grain` — 35mm 柯达电影胶片 / 16mm 模拟胶片颗粒
- `Kodak Portra 160 / 400 color tone` — 柯达 Portra 160/400 色调（暖调自然肤色）
- `Ilford Delta 3200, very heavy B&W grain` — 高感黑白粗颗粒
- `warm tungsten practical lights` — 暖色实景钨丝灯
- `soft halation and bloom` — 柔和胶片高光晕影与光晕溢出
- `authentic lighting imperfections` — 真实的光线不完美感（去均匀棚拍味）
- `strong foreground blur creating depth` / `cinematic rich layering` — 强前景虚化纵深 / 丰富电影层次
- `off-balance composition` / `candid shot` — 略微失衡构图 / 瞬时抓拍
- `slow shutter speed with poetic motion blur` — 慢快门诗意动态模糊
- `soft overcast light` / `muted olive and beige palette` — 阴天漫反射柔光 / 低饱和橄榄米白配色

### 写实电影高频 `--no` 排雷组合
`--no hdr, neon tones, harsh edges, overposed fashion stance, plastic skin`

---

## 四、Explore 样本验证的 4 类有效 Prompt 范式

1. **极简关键词 + 多重 `--profile` 风格码**（风格码承担 90% 审美）
   - 例：`close-up of the wrist with a rolex, hermés clothing, fashion`
   - 例：`a panther with a diamond encrusted collar, against a deep red gradient background`
2. **长自然语言导演分镜 + `--raw` + `--no` 排雷**（景别视角 → 动作视线 → 面料细节 → 前景遮挡 → 实景光源与胶片缺陷 → `--raw` + `--no`）
   - 实证：90 年代 35mm 钨丝灯酒红大衣人像（`9:16` + 3 Profile + `raw`）、玉米地 16mm 逆光奔跑（`9:16` + `v9`）、绿叶前景遮挡胶片抓拍（`3:5` + `raw` + `chaos 34` + `exp 20` + 写实 `--no`）。
3. **V9 原生中文长自然句大片**
   - 实证：Explore 高赞纯中文长自然句高通透古风真人摄影（`9:16` + `1x3z4g6` + `chaos 20` + `weird 13`）。
4. **精确多栏文字排版**
   - 用英文双引号 `""` 逐字写死文案并指定分区位置；配合 `Thinking: On`。
