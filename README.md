# AI 创作套件（`ai-creator-kit`）v1.4.0

面向自媒体全链路创作与发布的四合一 Antigravity 插件，自带 **Antigravity 原生图形工作台**（左侧栏全屏入口 + 对话右侧 `+` 辅助栏入口，自适应浅/深双主题 + 本机 SSD 视频缓存加速），整合 **「样片库 + 手艺层 + 工具层 + 发布层」** 四大模块，**内置安全自动更新**。

## 安装方式（一键安装 & 自动更新）

### 方式一：Antigravity App 对话口令（最推荐，自动开启更新）
直接把下面这句话发给 Antigravity：
> 帮我执行 `git clone https://github.com/juzi1234566/ai-creator-kit ~/.gemini/config/plugins/ai-creator-kit` 把 AI 创作套件安装为全局 Antigravity 插件（若目录已存在且不是 git 仓库先备份再替换），校验通过后告诉我怎么打开。

### 方式二：命令行直接克隆（推荐，支持自动更新）
```bash
git clone https://github.com/juzi1234566/ai-creator-kit ~/.gemini/config/plugins/ai-creator-kit
```

### 方式三：`agy` CLI 安装（静态拷贝，不含自动拉取）
```bash
agy plugin install https://github.com/juzi1234566/ai-creator-kit
```

## 自动更新机制
- 通过 `git clone` 安装到 `~/.gemini/config/plugins/ai-creator-kit` 后，工作台每次启动都会在后台**无感检查 GitHub 更新**（节流为每 15 分钟最多一次，不阻塞启动）。
- **绝对不覆盖本地修改**：仅在工作区干净（`git status --porcelain` 为空）时才执行 `git pull --ff-only`；如果你在本地新增了自建灵感等未提交改动，会自动跳过以免覆盖。
- **手动触发**：打开插件工作台 → **「管理与扩容」** → **「插件自动更新（GitHub 同步）」** → 点 **「立即检查并拉取更新」**。
- **生效方式**：词库、缩略图、Skill 更新拉取后**立即生效**；若后端 `server.bundle.mjs` 有变动，重启一次 Antigravity 即可生效。
- **关闭自动检查**：设置环境变量 `AI_CREATOR_KIT_NO_AUTO_UPDATE=1`。

### 环境前提
- **必选**：Node.js 18+（已预打包零依赖 `mcp-app/dist/server.bundle.mjs`，无需 `npm install`）。
- **可选**：Git（用于 `git clone` 安装与自动拉取更新）、Python 3（仅用于脚本添加自建灵感、同步上游词库与多平台封面自动裁切；`make_covers.py` 使用 macOS 原生 Swift）。

## 怎么打开可视化界面
1. **左侧栏常驻入口**：点击左上角侧栏里的 **「AI 创作套件」**，全屏打开 5 标签页工作台。
2. **对话侧边栏入口**：在任意对话点 `+` 菜单选择 **「AI 创作套件」**，边聊边刷视频，点 **「发送到当前对话改写」** 直接送进聊天框（免复制粘贴）。

### 界面里的 6 个工作台标签页
- **灵感画廊**：真实宽高比瀑布流（Muse 126 条 + 自建灵感），点开内联播放 `.mp4` 原片 + `0.5x / 1x / 1.5x` 慢放拉片。
- **收集箱（v1.4.0 新增）**：平时刷抖音 / X / 小红书 / 网页看到好内容，随时粘贴链接或分享口令（也支持自配 Cloudflare Worker + 手机分享菜单 2 秒入箱）→ 后台自动抓取整理成「待审新增」→ 点 **「编辑并批准收录」** 才正式写入自建灵感库（先审后入，不怕杂内容污染画廊）。
- **写实手艺**：禁词红绿对照 + 点选式中文拼词器（6 套场景 + 5 套光影机位补丁）+ 10 秒后期参数与 5 项废片自检。
- **MJ V9 速查**：顶部 5 槽位权力分配、提示词减法铁律与生图后常用精修/视频避坑。
- **多平台发布**：小红书 / 抖音 / B 站 / 微信视频号 / X / 公众号的封面硬尺寸、安全区红线、爆款标题简介公式与一键发对话备料。
- **管理与扩容**：查看 4 个核心 Skill、填表直接新增「自建灵感」、重建本地画廊或同步上游 Muse 词库、手动检查并拉取插件更新。

## 当前包含的 4 个核心子 Skill

| 层级 | Skill 名称 | 负责什么 |
| --- | --- | --- |
| **① 样片库** | `muse-prompts` | AI 灵感画廊（126 条 Muse 精选 + 「自建灵感」分组，含线上站与离线 HTML） |
| **② 手艺层** | `realistic-portrait-craft` | 写实 AI 人像 1.0（去塑料感 + 锁脸）与 2.0（去假虚化 + 背景物理融合）合并流水线、5 套补丁与废片诊断 |
| **③ 工具层** | `midjourney-v9` | Midjourney V9 全流程操作指南、槽位权力分配、提示词减法与原生视频参数 |
| **④ 发布层** | `multi-platform-publish` | 一键裁切多平台封面 + 安全区预览图（`scripts/make_covers.py`）、差异化标题简介、ChatCut 免费辅助发布与 7 天复盘 |

- **在线 AI 灵感画廊**：<https://juzi1234566.github.io/ai-prompt-gallery/>
- **如需部署自己的 GitHub Pages 站点**：设置环境变量 `AI_GALLERY_REPO_DIR` 指向你的本地 Pages 仓库目录，或运行 `deploy_pages.py --repo-dir <你的仓库路径>`。

## 安全红线
- 公开仓库或 GitHub Pages 站点中**切勿**写入私人照片、未发布商业脚本或凭据。
- 多平台辅助发布默认停在「发布」按钮前（`handoff`）或草稿箱（`draft`），未经当次明确确认绝不自动点发布。
