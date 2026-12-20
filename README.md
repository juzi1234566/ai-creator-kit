# AI 创作套件（`ai-creator-kit`）v1.3.1

面向自媒体全链路创作与发布的四合一 Antigravity 插件，自带 **Antigravity 原生图形工作台**（左侧栏全屏入口 + 对话右侧 `+` 辅助栏入口，自适应浅/深双主题 + 本机 SSD 视频缓存加速），整合 **「样片库 + 手艺层 + 工具层 + 发布层」** 四大模块。

## 安装方式（一键安装 & 随时更新）

### 方式一：Antigravity App 对话口令（最简单）
直接把下面这句话发给 Antigravity：
> 帮我把 GitHub 仓库 `https://github.com/juzi1234566/ai-creator-kit` 安装为全局 Antigravity 插件（放到 `~/.gemini/config/plugins/ai-creator-kit`），校验通过后告诉我怎么打开。

### 方式二：命令行安装（`agy` CLI）
```bash
agy plugin install https://github.com/juzi1234566/ai-creator-kit
```

### 更新到最新版
对 Antigravity 说：
> 帮我把全局插件 `ai-creator-kit` 更新到 `https://github.com/juzi1234566/ai-creator-kit` 的最新版本（如 `custom_prompts.json` 有我的自建内容先保留合并）。

### 环境前提
- **必选**：Node.js 18+（已预打包零依赖 `mcp-app/dist/server.bundle.mjs`，无需 `npm install`）。
- **可选**：Python 3（仅用于脚本添加自建灵感、同步上游词库与多平台封面自动裁切；`make_covers.py` 使用 macOS 原生 Swift）。

## 怎么打开可视化界面
1. **左侧栏常驻入口**：点击左上角侧栏里的 **「AI 创作套件」**，全屏打开 5 标签页工作台。
2. **对话侧边栏入口**：在任意对话点 `+` 菜单选择 **「AI 创作套件」**，边聊边刷视频，点 **「发送到当前对话改写」** 直接送进聊天框（免复制粘贴）。

### 界面里的 5 个工作台标签页
- **灵感画廊**：真实宽高比瀑布流（Muse 126 条 + 自建灵感），点开内联播放 `.mp4` 原片 + `0.5x / 1x / 1.5x` 慢放拉片。
- **写实手艺**：禁词红绿对照 + 点选式中文拼词器（6 套场景 + 5 套光影机位补丁）+ 10 秒后期参数与 5 项废片自检。
- **MJ V9 速查**：顶部 5 槽位权力分配、提示词减法铁律与生图后常用精修/视频避坑。
- **多平台发布**：小红书 / 抖音 / B 站 / 微信视频号 / X / 公众号的封面硬尺寸、安全区红线、爆款标题简介公式与一键发对话备料。
- **管理与扩容**：查看 4 个核心 Skill、填表直接新增「自建灵感」、重建本地画廊或同步上游 Muse 词库。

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
