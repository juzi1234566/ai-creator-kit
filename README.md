# AI 创作套件（`ai-creator-kit`）v2.1.0

面向自媒体全链路创作与发布的四合一 Antigravity 插件，自带 **Antigravity 原生图形工作台**（左侧可折叠导航栏 + 44px 单行极简顶栏 + Apple/ChatGPT 纯净单色圆润视觉语言 + 浅/深双主题自适应 + 本机 SSD 视频缓存加速），整合 **「样片库 + 手艺层 + 工具层 + 发布层」** 四大模块，**内置软件级双通道自动更新**。

## v2.1.0 核心升级
- **软件级双通道自动更新**：
  - **通道 1（开新对话即查）**：`SessionStart` 钩子秒级后台拉取（`<30ms` 放行，0 阻塞对话启动），即使不开图形工作台也会自动同步最新 Rules、Skills 与画廊。
  - **通道 2（工作台自动检查 + 定时巡检）**：打开工作台 2 秒后后台检查，每 30 分钟再检查一次；检测到后端更新时顶部弹出重启提示条。
  - **手动检查**：打开工作台 → **「设置与同步」** → **「软件自动更新」** → 点 **「立即检查并拉取更新」**。
- **极简 4 区架构与 100× 加速**：收敛为「灵感库（灵感 / 复刻 / 方法）」「收集箱」「创作工坊（写实人像 / MJ V9 速查 / 多平台发布）」「设置与同步」；支持 `⌘K` 全局检索、零闪烁 Quick-Look 详情窗与 `mtime` 内存缓存加速。

## 安装与切换为自动更新版

### 方式一：Antigravity 对话口令（推荐，自动开启双通道更新）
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

## 自动更新机制说明
- **安全保护**：仅在跟踪文件干净（`git status --porcelain --untracked-files=no` 为空）时执行 `git pull --ff-only origin main`，不会覆盖你在本地修改的文件。
- **节流防打扰**：自动检查节流为每 5 分钟最多一次；网络失败 60 秒后可重试。
- **生效方式**：词库、缩略图、Rules 与 Skill 更新拉取后**立即生效**；若后端 `server.bundle.mjs` 有变动，顶部会出现提示条，重启一次 Antigravity 即可启用最新后端。
- **关闭自动检查**：设置环境变量 `AI_CREATOR_KIT_NO_AUTO_UPDATE=1`。

### 环境前提
- **必选**：Node.js 18+（已预打包零依赖 `mcp-app/dist/server.bundle.mjs`，无需 `npm install`）。
- **可选**：Git（开启自动更新必备）、Python 3（仅用于脚本添加自建灵感、同步上游词库与多平台封面自动裁切；`make_covers.py` 使用 macOS 原生 Swift）。

## 当前包含的 4 个核心子 Skill

| 层级 | Skill 名称 | 负责什么 |
| --- | --- | --- |
| **① 样片库** | `muse-prompts` | AI 灵感画廊（Muse 精选 + 自建灵感 / 爆款复刻 / 创作方法，含 8 条爆款视频写词铁律与填空骨架） |
| **② 手艺层** | `realistic-portrait-craft` | 写实 AI 人像 1.0（去塑料感 + 锁脸）与 2.0（去假虚化 + 背景物理融合）合并流水线、5 套补丁与废片诊断 |
| **③ 工具层** | `midjourney-v9` | Midjourney V9 全流程操作指南、槽位权力分配、提示词减法与原生视频参数 |
| **④ 发布层** | `multi-platform-publish` | 一键裁切多平台封面 + 安全区预览图（`scripts/make_covers.py`）、差异化标题简介、ChatCut 免费辅助发布与 7 天复盘 |

- **在线 AI 灵感画廊**：<https://juzi1234566.github.io/ai-prompt-gallery/>
- **如需部署自己的 GitHub Pages 站点**：设置环境变量 `AI_GALLERY_REPO_DIR` 指向你的本地 Pages 仓库目录，或在 `~/.config/ai-creator-kit/pages.json` 配置 `{"repoDir": "..."}`。

## 安全红线
- 公开仓库或 GitHub Pages 站点中**切勿**写入私人照片、未发布商业脚本或凭据。
- 多平台辅助发布默认停在「发布」按钮前（`handoff`）或草稿箱（`draft`），未经当次明确确认绝不自动点发布。
