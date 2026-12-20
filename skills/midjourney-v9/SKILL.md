---
name: midjourney-v9
description: >-
  Midjourney V9 网页端全流程操作、提示词与面板槽位协同 Skill。当用户使用 Midjourney（MJ / V9）进行生图、改图（Edit / Select）、扩图改比例（Reframe）、保构图换风格（Change style）、4K 放大（Upscale）、图生视频与续写（Animate / Video / Extend）、搭建 Moodboard 情绪板、使用 Style Creator 或 Personalization、编写与优化 Midjourney 提示词、批量对照或资产管理（Organize）时使用。
---

# Midjourney V9 全流程实战 Skill

覆盖 **建风格 → 生初图 → 精修/换皮/扩图/4K → 图生视频 → 高阶实验与资产管理**。

核心心法（剧组权力分配原则）：
- **打字输入框（Prompt）** ＝ 剧本与动作指令（管“演什么戏”）
- **`Attachments`** ＝ 演员本人 / 构图草图 / 局部修图师（管“画谁、什么构图、或原地改图”）
- **`Styles`（含 `Moodboards`）** ＝ 美术指导 + 调色师（管“画风皮肤、色温影调”）
- **`Personalization`** ＝ 御用摄影指导 + 浓淡旋钮（管“个人品味底色”+ 控制 Profile/Moodboard 音量）
- **`Image` / `Settings`** ＝ 相机小开关（管画幅、清晰度、先打草稿 `Thinking`、去美颜 `Raw`）

**铁律：下面按钮已经接管的事，上面打字框就删掉别写，绝不抢方向盘。**
默认输出**中文自然语言 Prompt**（V9 原生支持长中文自然句），词尾仅留面板里没法直接点选的参数（如 `--no`、`--exp`、`--sw`、`--iw`），除非用户明确要求英文版。详细界面字段与 20 组 Explore 样本词库见 [V9 全页控件实测与样本词库](./references/v9-controls-and-samples.md)。

---

## 一、风格体系三选一（什么时候用哪个，别混）

| 页面入口 | 适用场景 | 怎么用 & 关键约束 |
| :--- | :--- | :--- |
| **`Style Creator`**<br>（`/style-creator`） | 手头**没有参考图**，想凭直觉从零捏出专属风格码 | 输入一条测试词点 **`Start`**（或选底部已有风格码起手），连续点选合眼缘的样图即可塑形出专属 `--sref` 数字码；支持 `Reset session`。 |
| **`Moodboards`**<br>（`/moodboards` → 在 `Styles` 调用） | 手头**已有一组同风格参考图**，要定整部片子的美学宇宙 | 建板务必**单板纯血不混搭**（同片/同色系 8–12 张）。虽位于 `Styles` 菜单下，**底层属于 `--p` 体系**：**禁配 `--sw` / `--sv`**，浓度靠 `Personalization → Stylize` 调节。 |
| **`Personalize`**<br>（`/personalize` → 在 `Personalization` 调用） | 想让 MJ **长期记住你的审美底色**，告别默认网图感 | 二选一打分训练专属 Profile（注意版本各自独立，V9 需选 **`V8.2/V9 Profiles`**，需达标点亮如 40/200 分）。未选时回退官方默认 `Midjourney house style`。 |

---

## 二、生初图：顶部 5 槽位分工 & 6 套组合配方

### 1. 顶部 5 槽位「开了它就不用说什么」

| 槽位 | 关键子项 | 接管什么 | 开了它，文字必须砍掉什么 |
| :--- | :--- | :--- | :--- |
| **`Image`** | `Create (Image/Video)`、`Aspect ratio`、`Resolution (Draft/Standard/HD)`、**`Thinking (Off/On)`** | 画幅、分辨率档位与渲染前推理规划。**`Thinking: On`**（`--thinking`）专治多人物空间布局、长剧本细节、精确海报文字排版与剖面结构图（有额外 GPU 消耗；简单单人近景不必常开）。 | 选好比例后词尾**不用再打 `--ar`**。 |
| **`Attachments +`** | **`Use for inspiration`**（新版 Image Prompt，`--iw`）<br>**`Edit with prompt`**（V9 编辑模型，取代 V7 `Omni Reference`） | · `Use for inspiration`：引导构图/内容/基调。**两条铁律**：① 单图**必须配文字**，多图无文字＝自动融合；② **禁写“把衣服改成红色”这类改图口令**，必须正向描述最终新画面。<br>· `Edit with prompt`：稳住人物/姿势/构图做定向改图；可叠加 `Styles`/`Moodboard` 统一光影。 | · `Use for inspiration`：别写与参考图冲突的机位。<br>· `Edit with prompt`：**只写要改的那一处变化**，别重抄整图。 |
| **`Styles +`** | · **Style Reference**（`For you` / `Liked styles` / `Liked images` / `Uploads`，底层 `--sref`）<br>· **Moodboards**（底层 `--p`） | · `--sref`：偷画风/颜色/材质，不抄人；音量旋钮 **`--sw`（0–1000，默认 100；平衡 50–100，强锁 250–500）**。<br>· **Moodboard**：广域美学指导；音量旋钮 **`Stylize`（`--s`）**。 | **删光画风流派词、大段颜色堆砌词与空泛情绪词**（如“浓郁绯红琥珀撞色、复古港风氛围”）。只写景别、动作、视线、面料、遮挡与实景光源。 |
| **`Personalization +`** | `V8.2/V9 profiles`（可多选叠加，如 `code::4`）+ **`Stylize`** 滑块（默认 `100`） | 审美倾向与艺术加工音量。**`Stylize` 同时控 Profile 与 Moodboard 浓淡**：`50–100` 听话写实、`250–750` 强灌入风格。 | 删光“大师摄影、超写实、8K、绝美光影”等空泛提质词。 |
| **`Settings`** | `Version (9)`、`Speed`、**`Raw`**、`Chaos`、`Weird` | `Raw` 关掉默认商业美颜（电影/素颜人像必开）；`Chaos` 控随机发散；`Weird` 控怪诞。隐藏词 **`--exp`（甜点区 `10–50`）** 可拉高材质光影复杂度，慎超 50。 | 切到 **`Raw`** 后词尾**不用再打 `--raw`**。 |

### 2. 6 套高频实战组合配方
1. **裸跑高精度原创大片**：空 `Styles` ＋ 开 `Raw` ＋ 写满 6 段式物理镜头词（复杂场景开 `Thinking: On`）。
2. **大师/同系列短片（如《花样年华》）**：`Styles → Moodboards`（纯血板）＋ `Personalization` 可选叠写实 Profile、**`Stylize 50–100`** ＋ **`Raw`** ＋ 精简物理动作与实景光词（**绝不加 `--sw`**）。
3. **偷单张神图画风/海报皮肤**：`Styles → For you / Liked styles / Uploads` ＋ `--sw 100–400` ＋ 极简主体动作词（2–15 词即可）。
4. **借构图 / 双图融图**：`Attachments → Use for inspiration` ＋ `--iw` ＋ 正向新画面描述。
5. **同人换装 / 换景 / 局部修图**：`Attachments → Edit with prompt`（可叠 `Styles` 统一色调）＋ 只写改动点。
6. **复杂多元素叙事 / 精确海报排版**：`Image → Thinking: On` ＋ 前景/中景/背景分区 ＋ 英文双引号 `""` 逐字写死文案。

### 3. 省额度抽卡 SOP
1. 先把 `Image → Resolution` 切到 **`Draft`**（或 `Standard`）低成本快抽构图和神态；
2. 抽中神图后，点详情页 `More options (···)` → **`Run batch as HD`** 重跑高清批次，或仅对终选定稿图点 **`Upscale (4K)`**。

### 4. MJ V9 母语提示词 6 段式结构
不挂风格板时写全 1→6；挂了 `Styles`/`Moodboard` 后**砍掉第 5 段的颜色与氛围虚词**：
1. 景别与机位视角（肩上近景 / 略微失衡偷拍抓拍 / 低角度跟拍）
2. 主体物理动作与具体视线（低头双手收伞、视线垂在伞柄上）
3. 服装面料与微细节（酒红厚重羊毛长风衣、微湿碎发贴颈侧）
4. 前景遮挡与空间纵深（右侧三分之一被虚化木门框遮挡）
5. 实景物理光源与光学缺陷（实景暖钨丝灯、柔和胶片高光晕影 halation、真实光线不完美感、慢快门诗意模糊、35mm 柯达颗粒）
6. 面板外尾参：写实电影排雷 **`--no hdr, neon tones, harsh edges, overposed fashion stance, plastic skin`**；按需补 `--exp 15–35` / `--sw` / `--iw`。

---

## 三、生图后精修流水线（`Creation actions` 与 `Edit` 统一工作区）

V9 已把生图后的精修和外部上传图编辑整合在一起（不再分旧版多层画布）：

| 按钮 / 工具 | 什么时候用 | 实操要点 |
| :--- | :--- | :--- |
| **`Vary → Subtle / Strong`** | 图已很好，微修小瑕疵用 `Subtle`；留味道重排构图用 `Strong` | 优先于重写提示词从头抽。 |
| **`Upscale → 4K`** | **终选定稿图**直接放大至 4K | 耗额外 GPU，只给准备交付或进剪辑的定稿图用。 |
| **`Rerun → Standard / Thinking`** | 原图跑歪、手脚/结构乱、复杂元素没听懂 | 直接点 **`Rerun (Thinking)`**，不用重抄词就用思考模式重跑。 |
| **内联框 `Describe changes to make…`** | 一句话局部改图（换衣服、改表情、换天气），**支持外图上传到 `/editor`** | 只写改动点；改图稳住原脸和姿势。 |
| **`Select`**（涂抹选区 + `Brush size`） | **只动画面一小块**（如修手、删路人、换杯子），其余像素不动 | 圈出区域后在框内只写该区域的新内容。 |
| **`Reframe`**（取代旧版 Pan / Zoom） | **四边扩图 / 竖转横 / 横转竖** | 拖动手柄或点预设比例（`16:9 / 3:2 / 4:3 / 1:1 / 3:4 / 2:3`）即可重构画幅。 |
| **`Add`（`Add reference image`）** | 改图时**再塞一张参考图**（如精确换上指定衣服/道具） | 配合 `Select` 涂抹衣服区 + `Add` 目标单品图，精准度极高。 |
| **`Change style`**（取代旧版 Retexture） | **保住原图构图结构，一键换整张图画风皮肤** | 可调强度（`Full strength`），直接选 `For you` / `Liked styles` / `Moodboards` / `Top day` / `Random style`。 |
| **解锁隐藏按钮（`Customize`）** | 找不到老按钮（`Pan / Zoom / Remix / HD / Use`）时 | 点 `Creation actions` 右上角 **`Customize`（`⋮`）** 勾选即可显示。 |

---

## 四、原生图生视频（`Animate` 与 `Video`）

- **两个入口**：单图详情页底部 **`Animate`** 折叠面板（最顺手，外图也支持）；或顶栏 `Image → Create: Video`（可选 `SD / HD`）。
- **核心控件与避坑**：
  - **`Start Frame` + `+ End Frame`**：单图直接动，或垫**首尾双帧**做丝滑转场。
  - **`Motion`：`Low` / `High`（默认是 `High`！）**——**最大避坑**：拍王家卫、岩井俊二、精美人像/繁复头饰/静谧氛围片，**必须手动切 `Low`** 防五官和细节融化崩坏；大运镜、奔跑打斗再用 `High`。
  - **`Loop`**（勾上做首尾无缝循环）与 **`HD`**（高清晰度）。
  - **`Extend`（续写）**：首段 5 秒生成后，可继续每次延长约 4 秒（总长最高约 21 秒），分 **`Auto Extend`**（自动顺延）和 **`Manual Extend`**（手写新动作/新运镜推进剧情）。
- **授权红线**：指导用户在网页里自己点击没问题；**若由助手代为调用任何会扣积分的视频生成（含试片），必须先简短询问用户并获明确同意。**

---

## 五、高阶效率语法 & 资产整理（`Organize / Folders`）

- **批量对照实验 `{A, B, C}`（Permutations）**：一条词同时测多版（如 `{--s 50, --s 250}` 或 `{酒红色羊毛大衣, 墨绿色呢子大衣}`）。注意套餐单次上限（Basic 4 / Standard 10 / Pro&Mega 40）。
- **拆词与局部加权 `::`（Multi-Prompts）**：把粘连概念分开或调节比重（如 `space:: ship`、`rainy night::1.5 street lantern::1`）。
- **控制变量 `--seed`**：固定起始噪声，精确对比修改某个词的效果。
- **无缝材质贴图 `--tile`**：做背景墙纸、布料纹理或三维贴图时加。
- **`Organize` + `Folders`**：在 `/organize` 用 **`Select`** 批量勾选归类进项目文件夹，用 **`Filters` / `Search`** 找图，随时点 `More options → Use prompt / Use image / Use as style` 复用旧好图。

---

## 六、每次交付格式 & 翻车一键急救表

### 标准交付格式
每次给用户写 Midjourney V9 方案时，固定输出两块：
1. **顶部/页面点击清单**（说清哪几个按钮点什么、哪个留空、`Stylize` 或 `Motion` 放多少）；
2. **做完减法的精简中文提示词**（只留面板没接管的要素和必要尾参）。

### 翻车一键急救表

| 症状 | 原因 | 立刻怎么改 |
| :--- | :--- | :--- |
| 画面乱、用力过猛、色调打架 | 文字形容词与 `Styles` / `Moodboard` 抢方向盘 | **文字砍短一半**，删光颜色与情绪词；或把 `Stylize` 降到 `50–100` |
| 风格味道不够浓 | 只靠文字硬堆，没调风格权重 | Moodboard：拉高 `Personalization → Stylize`（`250–500`）；`--sref`：加 `--sw 250–400` |
| 人脸/皮肤有 AI 塑料味 | 没关默认美化滤镜 | `Settings → Raw` 切 **`Raw`** ＋ 加写实 `--no` 排雷词 |
| 改图把原人重画变脸 | 误点 `Use for inspiration`，或重述了整张图 | 切回 **`Edit with prompt`** / `Select` 圈选，只写变动点 |
| 构图/多物体位置乱、字拼错 | 没开 V9 推理规划 | 点 **`Rerun (Thinking)`**，或开 `Image → Thinking: On` 并用前/中/后景分区＋英文双引号 `""` |
| 图生视频人脸/头饰融化变形 | 默认 `Motion` 在 `High` | 切回 **`Motion: Low`**，动作提示词改小幅度克制微动（呼吸、睫毛轻颤、光斑流动） |
