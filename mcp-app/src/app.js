import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";
import { z } from "zod";

const STUDIO_CSS = `
:root {
  --ck-bg: var(--color-background-primary, #f7f8fa);
  --ck-surface: var(--color-background-secondary, #ffffff);
  --ck-subtle: var(--color-background-tertiary, #f0f2f6);
  --ck-text: var(--color-text-primary, #171923);
  --ck-text-2: var(--color-text-secondary, #5a6272);
  --ck-text-3: var(--color-text-tertiary, #848d9e);
  --ck-border: var(--color-border-primary, rgba(23, 25, 35, 0.10));
  --ck-border-2: var(--color-border-secondary, rgba(23, 25, 35, 0.18));
  --ck-font: var(--font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif);
  --ck-accent: #c86d0a;
  --ck-accent-bg: rgba(217, 119, 6, 0.10);
  --ck-accent-border: rgba(217, 119, 6, 0.34);
  --ck-accent-fg: #ffffff;
  --ck-accent-grad: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  --ck-ok: #059669;
  --ck-ok-bg: rgba(16, 185, 129, 0.10);
  --ck-warn: #c2410c;
  --ck-warn-bg: rgba(234, 88, 12, 0.10);
  --ck-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
  --ck-shadow-lg: 0 24px 64px rgba(15, 23, 42, 0.24);
  --ck-radius: 14px;
  --ck-stage: #0b0d12;
}
:root[data-theme="dark"], html.dark {
  --ck-bg: var(--color-background-primary, #0b0d12);
  --ck-surface: var(--color-background-secondary, #13161f);
  --ck-subtle: var(--color-background-tertiary, #1b1f2b);
  --ck-text: var(--color-text-primary, #f1f3f8);
  --ck-text-2: var(--color-text-secondary, #a2aaba);
  --ck-text-3: var(--color-text-tertiary, #6d7688);
  --ck-border: var(--color-border-primary, rgba(255, 255, 255, 0.09));
  --ck-border-2: var(--color-border-secondary, rgba(255, 255, 255, 0.18));
  --ck-accent: #f5b942;
  --ck-accent-bg: rgba(245, 185, 66, 0.14);
  --ck-accent-border: rgba(245, 185, 66, 0.40);
  --ck-accent-fg: #121318;
  --ck-accent-grad: linear-gradient(135deg, #f7c95c 0%, #f59e0b 100%);
  --ck-ok: #34d399;
  --ck-ok-bg: rgba(52, 211, 153, 0.12);
  --ck-warn: #fb923c;
  --ck-warn-bg: rgba(251, 146, 60, 0.12);
  --ck-shadow: 0 2px 12px rgba(0, 0, 0, 0.28);
  --ck-shadow-lg: 0 28px 80px rgba(0, 0, 0, 0.72);
  --ck-stage: #06070a;
}

* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--ck-bg);
  color: var(--ck-text);
  font-family: var(--ck-font);
  font-size: 13.5px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
button, input, select, textarea { font-family: inherit; }
[hidden] { display: none !important; }

/* Header */
.ck-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background: color-mix(in srgb, var(--ck-bg) 88%, transparent);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--ck-border);
  padding: 10px 16px;
}
.ck-header-inner {
  max-width: 1480px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.ck-brand {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-shrink: 0;
}
.ck-logo {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(217, 119, 6, 0.18);
}
.ck-brand-name {
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.ck-count-pill {
  font-size: 11px;
  font-weight: 600;
  color: var(--ck-text-2);
  background: var(--ck-subtle);
  border: 1px solid var(--ck-border);
  padding: 1px 7px;
  border-radius: 999px;
}
.ck-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  background: var(--ck-subtle);
  border: 1px solid var(--ck-border);
  padding: 3px;
  border-radius: 999px;
  margin-left: auto;
  overflow-x: auto;
  max-width: 100%;
  scrollbar-width: none;
}
.ck-tabs::-webkit-scrollbar { display: none; }
.ck-tab {
  border: 0;
  background: transparent;
  color: var(--ck-text-2);
  font-size: 12.5px;
  font-weight: 500;
  padding: 5px 12px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: all .15s ease;
}
.ck-tab:hover { color: var(--ck-text); }
.ck-tab.active {
  background: var(--ck-surface);
  color: var(--ck-text);
  font-weight: 600;
  box-shadow: var(--ck-shadow);
}

/* Main container */
.ck-main {
  max-width: 1480px;
  margin: 0 auto;
  padding: 14px 16px 36px;
}

/* Gallery toolbar */
.ck-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.ck-search {
  position: relative;
  flex: 1 1 200px;
  min-width: 150px;
  max-width: 380px;
}
.ck-search input {
  width: 100%;
  height: 34px;
  border-radius: 999px;
  border: 1px solid var(--ck-border);
  background: var(--ck-surface);
  color: var(--ck-text);
  padding: 0 28px 0 32px;
  font-size: 12.5px;
  outline: none;
  transition: border-color .15s;
}
.ck-search input:focus { border-color: var(--ck-accent); }
.ck-search-ic {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  width: 14px;
  height: 14px;
  color: var(--ck-text-3);
  pointer-events: none;
}
.ck-search-x {
  position: absolute;
  right: 7px;
  top: 50%;
  transform: translateY(-50%);
  width: 20px;
  height: 20px;
  border: 0;
  border-radius: 999px;
  background: var(--ck-subtle);
  color: var(--ck-text-2);
  font-size: 13px;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.ck-seg {
  display: inline-flex;
  align-items: center;
  background: var(--ck-subtle);
  border: 1px solid var(--ck-border);
  border-radius: 999px;
  padding: 2px;
}
.ck-seg button {
  border: 0;
  background: transparent;
  color: var(--ck-text-2);
  font-size: 11.5px;
  font-weight: 500;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
}
.ck-seg button.active {
  background: var(--ck-surface);
  color: var(--ck-text);
  font-weight: 600;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.ck-topics {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 6px;
  margin-bottom: 8px;
  scrollbar-width: none;
}
.ck-topics::-webkit-scrollbar { display: none; }
.ck-topic {
  flex-shrink: 0;
  border: 1px solid var(--ck-border);
  background: var(--ck-surface);
  color: var(--ck-text-2);
  font-size: 11.5px;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: all .14s;
}
.ck-topic:hover { border-color: var(--ck-border-2); color: var(--ck-text); }
.ck-topic.active {
  background: var(--ck-accent-bg);
  border-color: var(--ck-accent-border);
  color: var(--ck-accent);
  font-weight: 600;
}

.ck-subline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--ck-text-3);
  margin-bottom: 10px;
}

/* Masonry */
.ck-masonry {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.ck-col {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ck-card {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.ck-media {
  position: relative;
  width: 100%;
  border-radius: var(--ck-radius);
  overflow: hidden;
  background: var(--ck-subtle);
  border: 1px solid var(--ck-border);
  transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease;
}
.ck-card:hover .ck-media {
  transform: translateY(-2px);
  border-color: var(--ck-border-2);
  box-shadow: var(--ck-shadow);
}
.ck-media img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.ck-play-pill {
  position: absolute;
  right: 7px;
  bottom: 7px;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(10, 12, 16, 0.68);
  backdrop-filter: blur(6px);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2px;
  pointer-events: none;
}
.ck-guide-face {
  position: absolute;
  inset: 0;
  padding: 14px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(145deg, var(--ck-accent-bg), var(--ck-surface));
}
.ck-guide-face .gl { font-size: 10.5px; color: var(--ck-accent); font-weight: 700; }
.ck-guide-face .ge { font-size: 12px; color: var(--ck-text-2); display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.ck-cmeta {
  padding: 6px 2px 0;
  min-width: 0;
}
.ck-ctitle {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ck-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ck-csub {
  font-size: 11px;
  color: var(--ck-text-3);
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ck-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.ck-dot.pure { background: var(--ck-ok); }
.ck-dot.ref { background: var(--ck-warn); }
.ck-dot.custom { background: var(--ck-accent); }

.ck-empty {
  text-align: center;
  padding: 40px 20px;
  border-radius: 16px;
  border: 1px dashed var(--ck-border-2);
  background: var(--ck-surface);
  color: var(--ck-text-2);
}
.ck-empty h3 { margin: 8px 0 6px; font-size: 15.5px; color: var(--ck-text); }
.ck-empty p { margin: 0 auto 14px; max-width: 420px; font-size: 12.5px; }

/* Buttons */
.ck-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 7px 12px;
  border-radius: 9px;
  border: 1px solid var(--ck-border-2);
  background: var(--ck-surface);
  color: var(--ck-text);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all .14s;
}
.ck-btn:hover { background: var(--ck-subtle); }
.ck-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.ck-btn.primary {
  background: var(--ck-accent-grad);
  border-color: transparent;
  color: var(--ck-accent-fg);
  font-weight: 700;
  box-shadow: 0 3px 10px rgba(217, 119, 6, 0.24);
}
.ck-btn.primary:hover { filter: brightness(1.04); }
.ck-btn.sm { padding: 4px 9px; font-size: 11.5px; border-radius: 7px; }
.ck-btn.active {
  background: var(--ck-accent-bg);
  border-color: var(--ck-accent-border);
  color: var(--ck-accent);
  font-weight: 600;
}

/* Modal */
.ck-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(8, 10, 14, 0.62);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.ck-modal {
  width: min(1040px, 100%);
  max-height: calc(100vh - 32px);
  background: var(--ck-surface);
  border: 1px solid var(--ck-border);
  border-radius: 18px;
  box-shadow: var(--ck-shadow-lg);
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(280px, 1.05fr) minmax(280px, 1fr);
}
.ck-modal.text-only { grid-template-columns: 1fr; }
.ck-stage {
  background: var(--ck-stage);
  display: flex;
  flex-direction: column;
  min-height: 260px;
  max-height: calc(100vh - 34px);
}
.ck-stage-view {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  position: relative;
}
.ck-stage-view video,
.ck-stage-view img {
  max-width: 100%;
  max-height: calc(100vh - 120px);
  border-radius: 10px;
  object-fit: contain;
  background: #000;
}
.ck-stage-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(12, 14, 20, 0.9);
  flex-wrap: wrap;
}
.ck-stage-bar .sb {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
}
.ck-stage-bar .sb.active {
  background: rgba(245, 185, 66, 0.22);
  border-color: rgba(245, 185, 66, 0.6);
  color: #f5b942;
  font-weight: 700;
}
.ck-stage-loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  pointer-events: none;
  z-index: 4;
  background: rgba(6, 7, 10, 0.28);
  color: #e2e8f0;
  font-size: 11.5px;
}
.ck-spin {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.2);
  border-top-color: #f5b942;
  animation: ckspin .8s linear infinite;
}
@keyframes ckspin { to { transform: rotate(360deg); } }
.ck-cache-badge {
  position: absolute;
  left: 12px;
  top: 12px;
  z-index: 5;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  backdrop-filter: blur(8px);
  background: rgba(12, 14, 20, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
  pointer-events: none;
}
.ck-cache-badge.hit {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(52, 211, 153, 0.5);
  color: #6ee7b7;
}
.ck-nav-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 6;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(10, 12, 18, 0.65);
  color: #fff;
  font-size: 20px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.ck-nav-arrow:hover { background: rgba(24, 27, 36, 0.9); }
.ck-nav-arrow.prev { left: 10px; }
.ck-nav-arrow.next { right: 10px; }
.ck-play-pill.cached {
  background: rgba(5, 150, 105, 0.78);
}
.ck-wb {
  padding: 18px 20px;
  overflow-y: auto;
  max-height: calc(100vh - 34px);
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.ck-wb-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.ck-wb-title { margin: 0; font-size: 17px; font-weight: 700; line-height: 1.3; }
.ck-wb-meta { font-size: 11.5px; color: var(--ck-text-2); margin-top: 3px; }
.ck-close {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--ck-border);
  background: var(--ck-subtle);
  color: var(--ck-text-2);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
}
.ck-close:hover { color: var(--ck-text); }
.ck-note {
  font-size: 12px;
  padding: 8px 11px;
  border-radius: 10px;
  line-height: 1.5;
}
.ck-note.ok { background: var(--ck-ok-bg); color: var(--ck-ok); }
.ck-note.warn { background: var(--ck-warn-bg); color: var(--ck-warn); }
.ck-note.info { background: var(--ck-accent-bg); color: var(--ck-accent); white-space: pre-wrap; }
.ck-actions { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
.ck-prompt-box {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--ck-subtle);
  border: 1px solid var(--ck-border);
  border-radius: 11px;
  padding: 13px 14px;
  font-size: 12.5px;
  line-height: 1.7;
  max-height: 320px;
  overflow-y: auto;
  color: var(--ck-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, "PingFang SC", monospace;
}

/* Cards & Grids for Tabs 2/3/4 */
.ck-section {
  background: var(--ck-surface);
  border: 1px solid var(--ck-border);
  border-radius: 16px;
  padding: 16px 18px;
  box-shadow: var(--ck-shadow);
  margin-bottom: 14px;
}
.ck-section h3 {
  margin: 0 0 10px;
  font-size: 14.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
}
.ck-tab-badge {
  display: inline-block;
  margin-left: 5px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  background: var(--ck-accent);
  color: var(--ck-accent-fg);
  line-height: 16px;
  vertical-align: middle;
}
.ck-inbox-list { display: flex; flex-direction: column; gap: 10px; }
.ck-inbox-card {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: var(--ck-subtle);
  border: 1px solid var(--ck-border);
  border-radius: 12px;
  align-items: flex-start;
}
.ck-inbox-thumb {
  width: 84px;
  height: 84px;
  border-radius: 9px;
  object-fit: cover;
  background: var(--ck-surface);
  border: 1px solid var(--ck-border);
  flex-shrink: 0;
}
.ck-inbox-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.ck-inbox-title { font-size: 14px; font-weight: 700; line-height: 1.35; }
.ck-inbox-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 11.5px; color: var(--ck-text-2); }
.ck-pill {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: var(--ck-surface);
  border: 1px solid var(--ck-border);
  color: var(--ck-text-2);
}
.ck-pill.new { background: var(--ck-accent-bg); color: var(--ck-accent); border-color: var(--ck-accent-border); }
.ck-pill.ok { background: var(--ck-ok-bg); color: var(--ck-ok); }
.ck-inbox-text {
  font-size: 12px;
  color: var(--ck-text-2);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 92px;
  overflow-y: auto;
  background: var(--ck-surface);
  border: 1px solid var(--ck-border);
  border-radius: 8px;
  padding: 7px 9px;
}
.ck-approve-panel {
  margin-top: 8px;
  padding: 11px;
  border-radius: 10px;
  background: var(--ck-surface);
  border: 1px solid var(--ck-accent-border);
}
.ck-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}
.ck-grid-3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}
.ck-pick {
  text-align: left;
  border: 1px solid var(--ck-border);
  background: var(--ck-bg);
  color: var(--ck-text);
  border-radius: 12px;
  padding: 11px 12px;
  cursor: pointer;
  transition: all .14s;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ck-pick:hover { border-color: var(--ck-border-2); }
.ck-pick.selected {
  background: var(--ck-accent-bg);
  border-color: var(--ck-accent-border);
}
.ck-pick-title { font-size: 12.5px; font-weight: 700; }
.ck-pick-sub { font-size: 11px; color: var(--ck-text-2); }
.ck-badge-inline {
  display: inline-block;
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--ck-subtle);
  color: var(--ck-text-2);
}

.ck-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 10px; }
.ck-field label { font-size: 11.5px; font-weight: 600; color: var(--ck-text-2); }
.ck-field input,
.ck-field select,
.ck-field textarea {
  border: 1px solid var(--ck-border-2);
  border-radius: 9px;
  background: var(--ck-bg);
  color: var(--ck-text);
  padding: 8px 11px;
  font-size: 12.5px;
  outline: none;
}
.ck-field input:focus,
.ck-field select:focus,
.ck-field textarea:focus { border-color: var(--ck-accent); }
.ck-field textarea { min-height: 78px; resize: vertical; }

.ck-check-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  padding: 5px 0;
  cursor: pointer;
}
.ck-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.ck-table th, .ck-table td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid var(--ck-border);
  vertical-align: top;
}
.ck-table th { font-size: 11.5px; color: var(--ck-text-2); font-weight: 600; }
.ck-skill-card {
  border: 1px solid var(--ck-border);
  border-radius: 13px;
  padding: 13px 14px;
  background: var(--ck-bg);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ck-skill-layer { font-size: 11px; font-weight: 700; color: var(--ck-accent); }
.ck-skill-name { font-size: 13.5px; font-weight: 700; }
.ck-skill-desc { font-size: 12px; color: var(--ck-text-2); flex: 1; }
.ck-log {
  margin-top: 8px;
  font-size: 11.5px;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--ck-subtle);
  color: var(--ck-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.ck-toast {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 90;
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--ck-text);
  color: var(--ck-bg);
  font-size: 12.5px;
  font-weight: 600;
  box-shadow: var(--ck-shadow-lg);
}

@media (max-width: 720px) {
  .ck-modal { grid-template-columns: 1fr; overflow-y: auto; }
  .ck-stage { max-height: 46vh; }
  .ck-stage-view video, .ck-stage-view img { max-height: 38vh; }
  .ck-wb { max-height: none; }
  .ck-tabs { margin-left: 0; width: 100%; }
}
`;

const MJ_SLOTS = [
  {
    name: "Image",
    role: "画幅 / 清晰度 / 推理",
    owns: "Create (Image/Video)、Aspect ratio、Resolution (Draft/Standard/HD)、Thinking (Off/On)",
    drop: "选好画幅后，词尾不用再写 --ar；复杂多人/海报文字开 Thinking。",
  },
  {
    name: "Attachments +",
    role: "构图参考 / 定向改图",
    owns: "Use for inspiration (--iw) 与 Edit with prompt（取代 V7 Omni Reference）",
    drop: "inspiration 禁写改图口令（要正向描述）；Edit 只写改动的那一处。",
  },
  {
    name: "Styles +",
    role: "画风皮肤 / 情绪板",
    owns: "Style Reference (--sref) 与 Moodboards（底层为 --p，不可配 --sw / --sv）",
    drop: "删光画风流派词、大段色彩词与空泛氛围词，只留景别、动作与实景光源。",
  },
  {
    name: "Personalization +",
    role: "个人品味 / 浓淡音量",
    owns: "V8.2/V9 Profiles 与 Stylize (--s) 滑块（同时控制 Profile 和 Moodboard 浓度）",
    drop: "删光「大师摄影、8K、超写实、绝美光影」等空泛提质词。",
  },
  {
    name: "Settings",
    role: "底层去美颜与发散",
    owns: "Version 9、Speed、Raw、Chaos、Weird（隐藏词 --exp 甜点区 10–50）",
    drop: "切 Raw 后不用再写 --raw；写实/电影人像务必开 Raw。",
  },
];

const MJ_FIXES = [
  ["画面乱、色调打架", "文字和 Styles / Moodboard 抢方向盘", "文字砍短一半，删光颜色与情绪词；Stylize 降到 50–100"],
  ["风格味道不够浓", "只靠文字硬堆，没拉权重", "Moodboard 拉高 Stylize (250–500)；--sref 加 --sw 250–400"],
  ["人脸有塑料美颜味", "没关默认商业美化滤镜", "Settings 开 Raw + 加 --no plastic skin, hdr"],
  ["改图把原人重画变脸", "误用 Use for inspiration 或重写整图", "切 Edit with prompt / Select 圈选，只写改动点"],
  ["图生视频人脸融化变形", "Animate 默认 Motion 在 High", "人像/静谧片必须手动切到 Motion: Low，动作写克制微动"],
  ["构图位置乱、字拼错", "未启用 V9 推理规划", "点 Rerun (Thinking)，并用前/中/后景分区 + 英文双引号"],
];

function injectStyles() {
  const style = document.createElement("style");
  style.textContent = STUDIO_CSS;
  document.head.appendChild(style);
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const c of list) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function isSafeUrl(u) {
  return typeof u === "string" && (/^https?:\/\//i.test(u) || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(u));
}

function logoSvgNode() {
  const wrap = document.createElement("div");
  wrap.className = "ck-logo";
  wrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="28" height="28" fill="none">
    <defs>
      <linearGradient id="ckbg" x1="16" y1="14" x2="112" y2="114" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#1E2230"/><stop offset="100%" stop-color="#0B0D14"/>
      </linearGradient>
      <linearGradient id="ckam" x1="28" y1="26" x2="100" y2="102" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FDE08D"/><stop offset="50%" stop-color="#F5B942"/><stop offset="100%" stop-color="#EA580C"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="124" height="124" rx="28" fill="url(#ckbg)"/>
    <path d="M30 48V38C30 33.58 33.58 30 38 30H48M80 30H90C94.42 30 98 33.58 98 38V48M98 80V90C98 94.42 94.42 98 90 98H80M48 98H38C33.58 98 30 94.42 30 90V80" stroke="url(#ckam)" stroke-width="5" stroke-linecap="round"/>
    <path d="M64 38L70 58L90 64L70 70L64 90L58 70L38 64L58 58L64 38Z" fill="url(#ckam)"/>
    <circle cx="64" cy="64" r="5" fill="#131620"/>
  </svg>`;
  return wrap;
}

const app = new App({ name: "AI 创作套件", version: "1.4.0" }, {});

const state = {
  tab: "gallery",
  gallery: null,
  meta: null,
  cacheStats: null,
  loading: true,
  caps: {},
  siteUrl: "https://juzi1234566.github.io/ai-prompt-gallery/",
  // gallery filters
  source: "all",
  kind: "all",
  ref: "all",
  topic: "all",
  q: "",
  // modal
  modalItem: null,
  modalMountedSlug: "",
  modalLang: "zh",
  modalRate: 1,
  modalMuted: false,
  modalLoading: false,
  modalVideoEl: null,
  modalPrefetchTimer: null,
  modalDetailReqId: 0,
  // realism builder
  subject: "严格保持参考图同一张脸和骨相，二十岁出头的东亚女生，黑色长发与轻薄碎刘海，穿宽松米色针织毛衣",
  sceneId: "2a",
  patchIds: ["candid"],
  checks: {},
  // manage tab
  publishBusy: false,
  publishLog: "",
  cacheBusy: false,
  cacheLog: "",
  updateBusy: false,
  updateLog: "",
  inbox: null,
  inboxFilter: "unread",
  inboxBusy: false,
  inboxMsg: "",
  inboxErr: false,
  inboxEditId: "",
  inboxCfgOpen: false,
  inboxCfgMsg: "",
  formMsg: "",
  formErr: false,
  toast: "",
};

let toastTimer = null;
function showToast(msg) {
  state.toast = msg;
  const old = document.querySelector(".ck-toast");
  if (old) old.remove();
  document.body.appendChild(el("div", { class: "ck-toast", text: msg }));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    const t = document.querySelector(".ck-toast");
    if (t) t.remove();
    state.toast = "";
  }, 2200);
}

function copyText(text, label = "已复制") {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}
function fallbackCopy(text, label) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.cssText = "position:fixed;left:-9999px;opacity:0;";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast(label);
  } catch {
    showToast("复制失败，请手动选中复制");
  }
  ta.remove();
}

function applyTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.setAttribute("data-theme", ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
}

function safeOpenUrl(url) {
  if (!/^https?:\/\//i.test(url)) return;
  if (state.caps?.openLinks) {
    app.openLink({ url }).catch(() => window.open(url, "_blank", "noopener"));
  } else {
    window.open(url, "_blank", "noopener");
  }
}

async function sendToChat(text, okLabel = "已发送到当前对话") {
  try {
    await app.sendMessage({
      role: "user",
      content: [{ type: "text", text }],
    });
    showToast(okLabel);
  } catch {
    copyText(text, "当前页面不支持直发，已为你复制");
  }
}

async function attachToNextMessage(text, label) {
  try {
    await app.updateModelContext({
      content: [
        {
          type: "text",
          text,
          _meta: { "com.google.antigravity/ui": { label } },
        },
      ],
    });
    showToast("已挂到下条消息");
  } catch {
    copyText(text, "挂载失败，已改为复制");
  }
}

async function openFileInAuxPane(absPath) {
  const uri = "file://" + encodeURI(absPath);
  try {
    const res = await app.request(
      {
        method: "com.google.antigravity/toggle-aux-pane",
        params: { tabType: "fileView", uri },
      },
      z.object({ isError: z.boolean().optional() }).passthrough(),
    );
    if (res?.isError) showToast("当前界面无法直接展开文件");
  } catch {
    showToast("请直接在插件目录查看该 SKILL.md");
  }
}

function formatAiLine(it) {
  const kindLabel = it.kind === "image" ? "图片" : it.kind === "guide" ? "创作" : "视频";
  const srcLabel = it.source === "custom" ? "自建" : "Muse";
  return `帮我参考这条灵感改写提示词：《${it.title}》(slug: ${it.slug} | 来源: ${srcLabel} | 类型: ${kindLabel} | 比例: ${it.ratio || "未标"})`;
}

function clearModalPrefetchTimer() {
  if (state.modalPrefetchTimer) {
    clearTimeout(state.modalPrefetchTimer);
    state.modalPrefetchTimer = null;
  }
}

function closeModal() {
  clearModalPrefetchTimer();
  state.modalDetailReqId += 1;
  if (state.modalVideoEl) {
    try { state.modalVideoEl.pause(); } catch {}
    state.modalVideoEl.removeAttribute("src");
    try { state.modalVideoEl.load(); } catch {}
    state.modalVideoEl = null;
  }
  state.modalItem = null;
  state.modalMountedSlug = "";
  const existing = document.getElementById("ck-modal-root");
  if (existing) existing.innerHTML = "";
}

async function refreshCacheStatsUI() {
  try {
    const res = await app.callServerTool({ name: "app_get_cache_stats", arguments: {} });
    if (res?.structuredContent) {
      state.cacheStats = res.structuredContent;
      const subline = document.getElementById("ck-subline-count");
      if (subline && state.gallery) {
        const items = getFilteredItems();
        subline.textContent = formatSublineText(items.length, state.gallery.total || 0);
      }
      const statEl = document.getElementById("ck-cache-stats-text");
      if (statEl) {
        statEl.textContent = `已缓存 ${state.cacheStats.cachedCount} 条（${state.cacheStats.totalMb} MB）${state.cacheStats.queuedCount ? ` · 后台排队 ${state.cacheStats.queuedCount} 条` : ""}`;
      }
    }
  } catch {}
}

function formatSublineText(shown, total) {
  const cs = state.cacheStats || state.gallery?.cacheStats;
  const cachePart = cs ? ` · 本机已缓存 ${cs.cachedCount} 条 (${cs.totalMb} MB)` : "";
  return `显示 ${shown} / ${total} 条${cachePart}`;
}

function triggerNextVideosPrefetch(curSlug) {
  const items = getFilteredItems();
  const idx = items.findIndex((x) => x.slug === curSlug);
  if (idx < 0) return;
  const nextSlugs = [];
  for (let off = 1; off <= 4 && nextSlugs.length < 2; off++) {
    const cand = items[(idx + off) % items.length];
    if (cand && cand.kind === "video" && !cand.cached && cand.slug !== curSlug) {
      nextSlugs.push(cand.slug);
    }
  }
  if (!nextSlugs.length) return;
  app.callServerTool({
    name: "app_prefetch_videos",
    arguments: { slugs: nextSlugs, maxMb: 20 },
  }).catch(() => {});
}

function stepModal(delta) {
  const items = getFilteredItems();
  if (!items.length || !state.modalItem) return;
  const idx = items.findIndex((x) => x.slug === state.modalItem.slug);
  const nextIdx = idx < 0 ? 0 : (idx + delta + items.length) % items.length;
  openDetail(items[nextIdx].slug);
}

async function openDetail(slug) {
  clearModalPrefetchTimer();
  const isSameSlug = state.modalMountedSlug === slug && Boolean(document.getElementById("ck-wb-body"));
  state.modalDetailReqId += 1;
  const reqId = state.modalDetailReqId;

  if (!isSameSlug) {
    state.modalLoading = true;
    state.modalLang = "zh";
    state.modalRate = 1;
    state.modalMuted = false;
    const fallback = (state.gallery?.items || []).find((x) => x.slug === slug);
    state.modalItem = fallback ? { ...fallback, promptZh: "正在读取完整提示词…", promptEn: "" } : null;
    state.modalMountedSlug = slug;
    renderModal(); // mount <video> ONCE
  } else {
    state.modalLoading = true;
    updateModalWorkbench(); // never touch <video>
  }

  try {
    const res = await app.callServerTool({
      name: "app_get_prompt_detail",
      arguments: { slug },
    });
    if (reqId !== state.modalDetailReqId) return;
    if (res?.structuredContent) {
      state.modalItem = res.structuredContent;
      if (!isSameSlug) state.modalLang = res.structuredContent.promptZh ? "zh" : "en";
    }
  } catch {
    if (reqId === state.modalDetailReqId) showToast("读取详情失败");
  } finally {
    if (reqId === state.modalDetailReqId) {
      state.modalLoading = false;
      updateModalWorkbench(); // partial update only, keeps <video> alive!
    }
  }
}

function getFilteredItems() {
  const items = state.gallery?.items || [];
  const terms = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((it) => {
    if (state.source !== "all" && it.source !== state.source) return false;
    if (state.kind !== "all" && it.kind !== state.kind) return false;
    if (state.topic !== "all" && it.topic !== state.topic) return false;
    if (state.ref === "pure" && it.needsRef) return false;
    if (state.ref === "ref" && !it.needsRef) return false;
    if (terms.length) {
      const hay = [it.slug, it.title, it.titleEn, it.topicZh, it.model, (it.tags || []).join(" "), it.notes || ""].join(" ").toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}

function getMasonryCols() {
  const w = document.getElementById("ck-masonry-host")?.clientWidth || window.innerWidth;
  if (w >= 1320) return 5;
  if (w >= 1000) return 4;
  if (w >= 680) return 3;
  return 2;
}

function renderMasonryOnly() {
  const host = document.getElementById("ck-masonry-host");
  const subline = document.getElementById("ck-subline-count");
  if (!host) return;
  const items = getFilteredItems();
  if (subline) subline.textContent = formatSublineText(items.length, state.gallery?.total || 0);
  host.innerHTML = "";

  if (!items.length) {
    const emptyBox = el("div", { class: "ck-empty" }, [
      el("div", { style: "font-size:28px;", text: state.source === "custom" ? "🗂️" : "🔎" }),
      el("h3", { text: state.source === "custom" && !(state.gallery?.customCount) ? "「自建灵感」还没有条目" : "没有找到匹配结果" }),
      el("p", {
        text: state.source === "custom" && !(state.gallery?.customCount)
          ? "切到右上角「管理与扩容」就能直接填表新增视频、图片或创作方法笔记。"
          : "换个关键词试试，或清空筛选条件。",
      }),
      state.source === "custom" && !(state.gallery?.customCount)
        ? el("button", {
            class: "ck-btn primary",
            text: "去新增第一条灵感",
            onclick: () => { state.tab = "manage"; render(); },
          })
        : el("button", {
            class: "ck-btn",
            text: "重置筛选",
            onclick: () => { state.source = "all"; state.kind = "all"; state.ref = "all"; state.topic = "all"; state.q = ""; render(); },
          }),
    ]);
    host.appendChild(emptyBox);
    return;
  }

  const cols = getMasonryCols();
  const wrap = el("div", { class: "ck-masonry" });
  const colNodes = [];
  const colHeights = new Array(cols).fill(0);
  for (let i = 0; i < cols; i++) {
    const c = el("div", { class: "ck-col" });
    colNodes.push(c);
    wrap.appendChild(c);
  }

  for (const it of items) {
    const r = it.kind === "guide" && !it.thumbUrl ? 1.25 : Math.min(2.1, Math.max(0.48, (it.w || 900) / (it.h || 1200)));
    const media = el("div", { class: "ck-media", style: `aspect-ratio:${r.toFixed(4)};` });
    if (it.thumbUrl && isSafeUrl(it.thumbUrl)) {
      const img = el("img", { src: it.thumbUrl, alt: it.title, loading: "lazy", referrerpolicy: "no-referrer" });
      if (it.remoteThumbUrl && it.remoteThumbUrl !== it.thumbUrl && isSafeUrl(it.remoteThumbUrl)) {
        img.addEventListener("error", () => {
          if (img.dataset.fallback) return;
          img.dataset.fallback = "1";
          img.src = it.remoteThumbUrl;
        });
      }
      media.appendChild(img);
    } else if (it.kind === "guide") {
      media.appendChild(el("div", { class: "ck-guide-face" }, [
        el("div", { class: "gl", text: "创作方法 · 笔记" }),
        el("div", { class: "ge", text: it.notes || it.title }),
      ]));
    }
    if (it.kind === "video") {
      media.appendChild(el("span", {
        class: `ck-play-pill ${it.cached ? "cached" : ""}`,
        text: `${it.cached ? "⚡ " : "▶ "}${it.ratio || ""}`.trim(),
      }));
    }

    const card = el("article", { class: "ck-card", onclick: () => openDetail(it.slug) }, [
      media,
      el("div", { class: "ck-cmeta" }, [
        el("div", { class: "ck-ctitle", text: it.title }),
        el("div", { class: "ck-csub" }, [
          el("span", { class: `ck-dot ${it.source === "custom" ? "custom" : it.needsRef ? "ref" : "pure"}` }),
          el("span", { text: `${it.topicZh} · ${it.source === "custom" ? "自建" : it.needsRef ? "需垫图" : "纯文生"}` }),
        ]),
      ]),
    ]);

    let minIdx = 0;
    for (let i = 1; i < cols; i++) if (colHeights[i] < colHeights[minIdx]) minIdx = i;
    colNodes[minIdx].appendChild(card);
    colHeights[minIdx] += (1 / r) + 0.16;
  }
  host.appendChild(wrap);
}

function renderGalleryTab() {
  const g = state.gallery;
  const searchInput = el("input", {
    type: "search",
    placeholder: "搜风格、标签、标题或 slug",
    value: state.q,
    oninput: (e) => {
      state.q = e.target.value;
      const x = document.getElementById("ck-search-x");
      if (x) x.hidden = !state.q;
      renderMasonryOnly();
    },
  });

  const makeSeg = (opts, cur, onPick) => el("div", { class: "ck-seg" }, opts.map(([v, label]) =>
    el("button", { class: cur === v ? "active" : "", text: label, onclick: () => onPick(v) }),
  ));

  const toolbar = el("div", { class: "ck-toolbar" }, [
    el("div", { class: "ck-search" }, [
      el("span", { class: "ck-search-ic", text: "⌕" }),
      searchInput,
      el("button", {
        id: "ck-search-x",
        class: "ck-search-x",
        text: "×",
        hidden: !state.q,
        onclick: () => { state.q = ""; render(); },
      }),
    ]),
    makeSeg([["all", "全部"], ["muse", "Muse"], ["custom", `自建 ${g?.customCount || 0}`]], state.source, (v) => { state.source = v; state.topic = "all"; render(); }),
    makeSeg(
      (g?.guides || 0) > 0
        ? [["all", "全部"], ["video", "视频"], ["image", "图片"], ["guide", "创作"]]
        : [["all", "全部"], ["video", "视频"], ["image", "图片"]],
      state.kind,
      (v) => { state.kind = v; render(); },
    ),
    makeSeg([["all", "不限"], ["pure", "纯文生"], ["ref", "需垫图"]], state.ref, (v) => { state.ref = v; render(); }),
  ]);

  const topics = (g?.topics || []).filter((t) => {
    if (state.source === "custom") return t.source === "custom";
    if (state.source === "muse") return t.source === "muse";
    return t.count > 0;
  });
  const topicStrip = el("div", { class: "ck-topics" }, [
    el("button", { class: `ck-topic ${state.topic === "all" ? "active" : ""}`, text: "全部专题", onclick: () => { state.topic = "all"; render(); } }),
    ...topics.map((t) => el("button", {
      class: `ck-topic ${state.topic === t.slug ? "active" : ""}`,
      text: `${t.name} ${t.count}`,
      onclick: () => { state.topic = t.slug; render(); },
    })),
  ]);

  const container = el("div", {}, [
    toolbar,
    topicStrip,
    el("div", { class: "ck-subline" }, [
      el("span", { id: "ck-subline-count", text: "" }),
      el("button", {
        class: "ck-btn sm",
        text: "网页版画廊 ↗",
        onclick: () => safeOpenUrl(state.siteUrl),
      }),
    ]),
    el("div", { id: "ck-masonry-host" }),
  ]);
  queueMicrotask(renderMasonryOnly);
  return container;
}

function buildRealismPrompt() {
  const scenes = state.meta?.realismScenes || [];
  const patches = state.meta?.realismPatches || [];
  const scene = scenes.find((s) => s.id === state.sceneId) || scenes[0];
  const pickedPatches = patches.filter((p) => state.patchIds.includes(p.id));
  const parts = [];
  if (state.subject.trim()) parts.push(state.subject.trim().replace(/[。；;]+$/, "") + "。");
  if (scene) parts.push(scene.text);
  for (const p of pickedPatches) parts.push(p.text);
  parts.push("人物与背景统一手机 CMOS 低光细颗粒与阴影黑位，无假白轮廓边，无 HDR 硬锐化。");
  return parts.join("\n\n");
}

function renderRealismTab() {
  const scenes = state.meta?.realismScenes || [];
  const patches = state.meta?.realismPatches || [];
  const assembled = buildRealismPrompt();
  const canMsg = Boolean(state.caps?.message);

  const checkLabels = [
    ["c1", "脸没漂：放进九宫格还是一眼同一个人，没有塑料油光"],
    ["c2", "景深像手机：身后物体还能认出轮廓，不是假单反奶油糊"],
    ["c3", "光向统一：窗/灯在哪一侧，人脸亮面就在哪一侧"],
    ["c4", "发丝吃进环境色：边缘没有死白剪纸边"],
    ["c5", "无穿帮与噪点割裂：没有扭曲招牌/畸形路人，脸和背景同一噪点层"],
  ];

  const outputBox = el("pre", { class: "ck-prompt-box", id: "ck-realism-out", text: assembled });

  return el("div", {}, [
    el("div", { class: "ck-section" }, [
      el("h3", { text: "禁词红绿对照（出图前先做减法）" }),
      el("div", { class: "ck-grid-2" }, [
        el("div", { class: "ck-note warn" }, [
          el("strong", { text: "必删黑名单：" }),
          "8K、超写实、无瑕皮肤、完美对称、影棚光、磨皮、奶油虚化、f/1.2、f/1.4、85mm 人像头、电影级浅景深、发光光斑。",
        ]),
        el("div", { class: "ck-note ok" }, [
          el("strong", { text: "真实手机替代：" }),
          "iPhone 前摄 / 24–28mm 大景深、微毛孔与眼下淡血色、不均匀环境光、室内窗外微过曝、前景冰美式遮挡、环境反色与统一 CMOS 颗粒。",
        ]),
      ]),
    ]),

    el("div", { class: "ck-section" }, [
      el("h3", { text: "交互式中文拼词器（1.0 人 + 2.0 景）" }),
      el("div", { class: "ck-field" }, [
        el("label", { text: "1. 主角基准描述（锁定同一张脸与穿搭）" }),
        el("textarea", {
          value: state.subject,
          placeholder: "例如：保持参考图同一张脸和骨相，黑色长发、米色宽松针织衫",
          oninput: (e) => {
            state.subject = e.target.value;
            const out = document.getElementById("ck-realism-out");
            if (out) out.textContent = buildRealismPrompt();
          },
        }),
      ]),
      el("div", { class: "ck-field" }, [
        el("label", { text: "2. 选 1 套生活实景模板" }),
        el("div", { class: "ck-grid-3" }, scenes.map((s) => el("button", {
          class: `ck-pick ${state.sceneId === s.id ? "selected" : ""}`,
          onclick: () => { state.sceneId = s.id; render(); },
        }, [
          el("div", { style: "display:flex;justify-content:space-between;gap:6px;align-items:center;" }, [
            el("span", { class: "ck-badge-inline", text: s.group }),
            el("span", { class: "ck-pick-sub", text: s.tag }),
          ]),
          el("div", { class: "ck-pick-title", text: s.title }),
        ]))),
      ]),
      el("div", { class: "ck-field" }, [
        el("label", { text: "3. 叠加单点光影/机位补丁（可多选，建议 0–2 个）" }),
        el("div", { class: "ck-grid-3" }, patches.map((p) => {
          const on = state.patchIds.includes(p.id);
          return el("button", {
            class: `ck-pick ${on ? "selected" : ""}`,
            onclick: () => {
              state.patchIds = on ? state.patchIds.filter((x) => x !== p.id) : [...state.patchIds, p.id];
              render();
            },
          }, [
            el("div", { class: "ck-pick-title", text: `${on ? "✓ " : ""}${p.title}` }),
            el("div", { class: "ck-pick-sub", text: `${p.fixes} · 删 ${p.deleteWords}` }),
          ]);
        })),
      ]),
      el("div", { class: "ck-field" }, [
        el("label", { text: "实时合成结果（中文可直接生图）" }),
        outputBox,
      ]),
      el("div", { class: "ck-actions" }, [
        canMsg ? el("button", {
          class: "ck-btn primary",
          text: "发送到当前对话",
          onclick: () => sendToChat(`请用这段写实人像提示词帮我继续优化或配合出图：\n\n${buildRealismPrompt()}`),
        }) : null,
        el("button", {
          class: canMsg ? "ck-btn" : "ck-btn primary",
          text: "复制提示词",
          onclick: () => copyText(buildRealismPrompt(), "已复制写实中文提示词"),
        }),
      ]),
    ]),

    el("div", { class: "ck-grid-2" }, [
      el("div", { class: "ck-section", style: "margin-bottom:0;" }, [
        el("h3", { text: "10 秒手机后期焊死参数" }),
        el("div", { class: "ck-note info", style: "margin-bottom:8px;" }, "Lightroom / 醒图 / 剪映通用：同一层物理颗粒盖上去，人和背景才真正焊死成一张照片。"),
        el("ul", { style: "margin:0;padding-left:18px;font-size:12.5px;color:var(--ck-text-2);line-height:1.9;" }, [
          el("li", {}, [el("strong", { text: "细颗粒（Grain）" }), "：全图 +6 ~ 10（极干净的 AI 图 +8 ~ 12）"]),
          el("li", {}, [el("strong", { text: "清晰度 / 锐度" }), "：拉低 -4 ~ 6（硬锐图 -5 ~ 8）抹掉假边缘"]),
          el("li", {}, [el("strong", { text: "高光" }), "：略微压一点，模拟手机自动曝光宽容度"]),
        ]),
      ]),
      el("div", { class: "ck-section", style: "margin-bottom:0;" }, [
        el("h3", { text: "缩略图 5 项废片自检（满足 ≥4 项才留）" }),
        ...checkLabels.map(([k, lbl]) => el("label", { class: "ck-check-item" }, [
          el("input", {
            type: "checkbox",
            checked: Boolean(state.checks[k]),
            onchange: (e) => { state.checks[k] = e.target.checked; },
          }),
          el("span", { text: lbl }),
        ])),
      ]),
    ]),
  ]);
}

function renderMjTab() {
  return el("div", {}, [
    el("div", { class: "ck-section" }, [
      el("h3", { text: "顶部 5 槽位权力分配（开了按钮就删文字）" }),
      el("div", { class: "ck-grid-3" }, MJ_SLOTS.map((s) => el("div", { class: "ck-skill-card" }, [
        el("div", { class: "ck-skill-layer", text: s.role }),
        el("div", { class: "ck-skill-name", text: s.name }),
        el("div", { class: "ck-skill-desc", text: s.owns }),
        el("div", { class: "ck-note warn", style: "font-size:11.5px;padding:6px 8px;", text: `减法：${s.drop}` }),
      ]))),
    ]),
    el("div", { class: "ck-section" }, [
      el("h3", { text: "核心避坑铁律" }),
      el("div", { class: "ck-grid-2" }, [
        el("div", { class: "ck-note info" }, "Moodboard 虽在 Styles 菜单里，底层属于 --p 体系：禁配 --sw / --sv，浓淡靠 Personalization → Stylize 控制（50–100 写实听话，250–500 强灌风格）。"),
        el("div", { class: "ck-note warn" }, "Animate 原生图生视频默认 Motion 为 High！拍王家卫、精美人像或静谧氛围片，务必手动切到 Low，否则五官和细节会融化。"),
      ]),
    ]),
    el("div", { class: "ck-section" }, [
      el("h3", { text: "翻车一键急救表" }),
      el("div", { style: "overflow-x:auto;" }, [
        el("table", { class: "ck-table" }, [
          el("thead", {}, el("tr", {}, [
            el("th", { text: "症状" }),
            el("th", { text: "原因" }),
            el("th", { text: "立刻怎么改" }),
          ])),
          el("tbody", {}, MJ_FIXES.map(([a, b, c]) => el("tr", {}, [
            el("td", { style: "font-weight:600;", text: a }),
            el("td", { style: "color:var(--ck-text-2);", text: b }),
            el("td", { text: c }),
          ]))),
        ]),
      ]),
    ]),
  ]);
}

function renderManageTab() {
  const skills = state.meta?.skills || [];
  const fSlug = el("input", { type: "text", placeholder: "英文短标识，如 wkw-rain-night（留空自动生成）" });
  const fTitle = el("input", { type: "text", placeholder: "如：王家卫花样年华雨夜擦肩" });
  const fKind = el("select", {}, [
    el("option", { value: "video", text: "视频灵感" }),
    el("option", { value: "image", text: "图片风格" }),
    el("option", { value: "guide", text: "创作方法 / 笔记" }),
  ]);
  const fRatio = el("input", { type: "text", placeholder: "如 9:16 / 16:9 / 3:4", value: "9:16" });
  const fModel = el("input", { type: "text", placeholder: "如 Midjourney V9 / Seedance / Muse" });
  const fTags = el("input", { type: "text", placeholder: "逗号分隔，如：港风,雨夜,情绪" });
  const fMedia = el("input", { type: "text", placeholder: "可选：直连 .mp4 或高清图 URL" });
  const fSrc = el("input", { type: "text", placeholder: "可选：原帖 / 参考链接" });
  const fPrompt = el("textarea", { placeholder: "中文提示词正文（创作方法类可留空只写笔记）" });
  const fNotes = el("textarea", { placeholder: "创作笔记 / 拍摄要点 / 踩坑复盘" });

  const handleAdd = async (e) => {
    e.preventDefault();
    const title = fTitle.value.trim();
    if (!title) {
      state.formErr = true;
      state.formMsg = "请先填写标题";
      render();
      return;
    }
    let slug = fSlug.value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
    if (!slug) slug = `item-${Date.now().toString(36)}`;
    state.formMsg = "正在保存并重建本地画廊…";
    state.formErr = false;
    render();
    try {
      const res = await app.callServerTool({
        name: "app_add_custom_item",
        arguments: {
          slug,
          title,
          kind: fKind.value,
          ratio: fRatio.value.trim() || undefined,
          model: fModel.value.trim() || undefined,
          tags: fTags.value.trim() || undefined,
          promptZh: fPrompt.value.trim() || undefined,
          notes: fNotes.value.trim() || undefined,
          mediaUrl: fMedia.value.trim() || undefined,
          sourceUrl: fSrc.value.trim() || undefined,
        },
      });
      if (res?.isError) {
        state.formErr = true;
        state.formMsg = res.content?.[0]?.text || "保存失败";
      } else {
        state.formErr = false;
        state.formMsg = `已保存「${title}」（slug: ${slug}），记得点击下方发布同步到线上画廊。`;
        await loadAllData();
        showToast("已新增自建灵感");
      }
    } catch (err) {
      state.formErr = true;
      state.formMsg = `调用失败：${err.message}`;
    }
    render();
  };

  const handlePublish = async (syncUpstream) => {
    state.publishBusy = true;
    state.publishLog = syncUpstream ? "正在拉取上游 Muse 更新并推送 GitHub Pages…" : "正在重建并推送到 GitHub Pages…";
    render();
    try {
      const res = await app.callServerTool({
        name: "app_publish_gallery",
        arguments: {
          syncUpstream,
          message: syncUpstream ? "同步 Muse 提示词库并发布" : "更新 AI 灵感画廊",
        },
      });
      if (res?.isError) {
        state.publishLog = `发布失败：${res.content?.[0]?.text || "未知错误"}`;
      } else {
        state.publishLog = `发布完成！${res.structuredContent?.log || ""}`;
        await loadAllData();
        showToast("已推送到线上画廊");
      }
    } catch (err) {
      state.publishLog = `发布异常：${err.message}`;
    } finally {
      state.publishBusy = false;
      render();
    }
  };

  return el("div", {}, [
    el("div", { class: "ck-section" }, [
      el("h3", { text: `插件核心模块（四合一 · v${state.meta?.version || "1.4.0"}）` }),
      el("div", { class: "ck-grid-3" }, skills.map((s) => el("div", { class: "ck-skill-card" }, [
        el("div", { class: "ck-skill-layer", text: s.layer }),
        el("div", { class: "ck-skill-name", text: s.name }),
        el("div", { class: "ck-skill-desc", text: s.summary }),
        el("button", { class: "ck-btn sm", text: "查看 SKILL.md", onclick: () => openFileInAuxPane(s.skillPath) }),
      ]))),
    ]),

    el("div", { class: "ck-section" }, [
      el("h3", { text: "新增一条自建灵感（视频 / 图片 / 创作方法）" }),
      el("div", { class: "ck-note warn", style: "margin-bottom:12px;" }, "隐私提醒：GitHub Pages 画廊为公开站点，请勿录入私人照片、未发布商业脚本或账号凭据。"),
      el("form", { onsubmit: handleAdd }, [
        el("div", { class: "ck-grid-2" }, [
          el("div", { class: "ck-field" }, [el("label", { text: "中文标题 *" }), fTitle]),
          el("div", { class: "ck-field" }, [el("label", { text: "唯一 slug（留空自动生成）" }), fSlug]),
          el("div", { class: "ck-field" }, [el("label", { text: "类型" }), fKind]),
          el("div", { class: "ck-field" }, [el("label", { text: "画幅比例" }), fRatio]),
          el("div", { class: "ck-field" }, [el("label", { text: "模型 / 工具" }), fModel]),
          el("div", { class: "ck-field" }, [el("label", { text: "标签（逗号分隔）" }), fTags]),
          el("div", { class: "ck-field" }, [el("label", { text: "媒体直链（可选 MP4 / 原图）" }), fMedia]),
          el("div", { class: "ck-field" }, [el("label", { text: "来源链接（可选）" }), fSrc]),
        ]),
        el("div", { class: "ck-field" }, [el("label", { text: "中文提示词" }), fPrompt]),
        el("div", { class: "ck-field" }, [el("label", { text: "创作笔记 / 复盘要点" }), fNotes]),
        el("div", { class: "ck-actions" }, [
          el("button", { type: "submit", class: "ck-btn primary", text: "保存到自建灵感" }),
        ]),
        state.formMsg ? el("div", { class: `ck-note ${state.formErr ? "warn" : "ok"}`, style: "margin-top:10px;", text: state.formMsg }) : null,
      ]),
    ]),

    el("div", { class: "ck-section" }, [
      el("h3", { text: "本机 SSD 视频缓存加速" }),
      el("div", {
        id: "ck-cache-stats-text",
        class: "ck-note info",
        style: "margin-bottom:10px;",
        text: (() => {
          const cs = state.cacheStats || state.gallery?.cacheStats;
          return cs ? `已缓存 ${cs.cachedCount} 条（${cs.totalMb} MB）${cs.queuedCount ? ` · 后台排队 ${cs.queuedCount} 条` : ""} · 上限 1.5 GB LRU 自动淘汰` : "正在读取缓存状态…";
        })(),
      }),
      el("div", { class: "ck-actions" }, [
        el("button", {
          class: "ck-btn primary",
          disabled: state.cacheBusy,
          text: "预缓存当前筛选视频（≤20MB，最多前 12 条）",
          onclick: async () => {
            state.cacheBusy = true;
            state.cacheLog = "正在排队后台缓存…";
            render();
            try {
              const targetSlugs = getFilteredItems()
                .filter((x) => x.kind === "video" && !x.cached)
                .slice(0, 12)
                .map((x) => x.slug);
              if (!targetSlugs.length) {
                state.cacheLog = "当前筛选下的视频已全部缓存在本机。";
              } else {
                const res = await app.callServerTool({
                  name: "app_prefetch_videos",
                  arguments: { slugs: targetSlugs, maxMb: 20 },
                });
                state.cacheLog = res?.content?.[0]?.text || "已加入后台队列。";
                if (res?.structuredContent) state.cacheStats = res.structuredContent;
              }
            } catch (err) {
              state.cacheLog = `预缓存异常：${err.message}`;
            } finally {
              state.cacheBusy = false;
              render();
            }
          },
        }),
        el("button", {
          class: "ck-btn",
          disabled: state.cacheBusy,
          text: "刷新统计",
          onclick: async () => { await refreshCacheStatsUI(); showToast("缓存统计已刷新"); },
        }),
        el("button", {
          class: "ck-btn",
          disabled: state.cacheBusy,
          text: "清理本机视频缓存",
          onclick: async () => {
            state.cacheBusy = true;
            render();
            try {
              const res = await app.callServerTool({ name: "app_clear_video_cache", arguments: {} });
              state.cacheLog = res?.content?.[0]?.text || "已清理。";
              if (res?.structuredContent) state.cacheStats = res.structuredContent;
              await loadAllData();
              showToast("已清理本机视频缓存");
            } catch (err) {
              state.cacheLog = `清理失败：${err.message}`;
            } finally {
              state.cacheBusy = false;
              render();
            }
          },
        }),
      ]),
      state.cacheLog ? el("div", { class: "ck-log", text: state.cacheLog }) : null,
    ]),

    el("div", { class: "ck-section" }, [
      el("h3", { text: "一键同步与发布线上画廊" }),
      el("div", { class: "ck-actions" }, [
        el("button", { class: "ck-btn primary", disabled: state.publishBusy, text: "重新发布到线上画廊", onclick: () => handlePublish(false) }),
        el("button", { class: "ck-btn", disabled: state.publishBusy, text: "拉取上游 Muse 更新并发布", onclick: () => handlePublish(true) }),
        el("button", { class: "ck-btn", text: "打开线上画廊 ↗", onclick: () => safeOpenUrl(state.siteUrl) }),
      ]),
      state.publishLog ? el("div", { class: "ck-log", text: state.publishLog }) : null,
    ]),

    el("div", { class: "ck-section" }, [
      el("h3", { text: "插件自动更新（GitHub 同步）" }),
      el("div", {
        class: `ck-note ${state.meta?.pluginUpdate?.status === "updated" ? "ok" : state.meta?.pluginUpdate?.status === "error" || state.meta?.pluginUpdate?.status === "dirty" ? "warn" : "info"}`,
        style: "margin-bottom:10px;",
        text: state.meta?.pluginUpdate?.summary || "已通过 git clone 安装时，启动会自动检查更新",
      }),
      el("div", { class: "ck-actions" }, [
        el("button", {
          class: "ck-btn primary",
          disabled: state.updateBusy,
          text: state.updateBusy ? "检查中…" : "立即检查并拉取更新",
          onclick: async () => {
            state.updateBusy = true;
            state.updateLog = "正在向 GitHub 检查最新版本…";
            render();
            try {
              const res = await app.callServerTool({
                name: "app_check_plugin_update",
                arguments: { force: true },
              });
              const sc = res?.structuredContent;
              state.updateLog = sc?.summary || res?.content?.[0]?.text || "检查完成。";
              await loadAllData();
              showToast(sc?.status === "updated" ? "已拉取最新版" : "更新检查完成");
            } catch (err) {
              state.updateLog = `检查更新异常：${err.message}`;
            } finally {
              state.updateBusy = false;
              render();
            }
          },
        }),
      ]),
      state.updateLog ? el("div", { class: "ck-log", text: state.updateLog }) : null,
    ]),
  ]);
}

function buildWorkbenchContent(it) {
  const canMsg = Boolean(state.caps?.message);
  const canCtx = Boolean(state.caps?.updateModelContext);
  const promptText = state.modalLang === "zh"
    ? (it.promptZh || it.promptEn || it.notes || "")
    : (it.promptEn || it.promptZh || it.notes || "");

  const warns = [];
  if (it.needsRef) warns.push("提示词提到参考图 / 首帧，直接裸跑无法还原同款。");
  if (it.hasAgentNote) warns.push("原文混入原作者给 Agent 的验收口令，使用时只取画面描写。");
  if ((it.len || 0) >= 3000) warns.push("原文超 3000 字（逐帧反推），实战建议精简为 300–800 字。");

  const aiLine = formatAiLine(it);
  const promptBox = el("pre", {
    class: "ck-prompt-box",
    id: "ck-prompt-box",
    text: state.modalLoading ? "正在读取完整提示词…" : promptText,
  });

  const switchLang = (lang) => {
    state.modalLang = lang;
    const nextTxt = lang === "zh"
      ? (it.promptZh || it.promptEn || it.notes || "")
      : (it.promptEn || it.promptZh || it.notes || "");
    const pb = document.getElementById("ck-prompt-box");
    if (pb) pb.textContent = nextTxt;
    const bz = document.getElementById("ck-lang-zh");
    const be = document.getElementById("ck-lang-en");
    if (bz) bz.classList.toggle("active", lang === "zh");
    if (be) be.classList.toggle("active", lang === "en");
  };

  return [
    el("div", { class: "ck-wb-head" }, [
      el("div", {}, [
        el("h2", { class: "ck-wb-title", text: it.title }),
        el("div", {
          class: "ck-wb-meta",
          text: `${it.source === "custom" ? "自建" : "Muse"} · ${it.kind === "image" ? "图片" : it.kind === "guide" ? "创作" : "视频"} · ${it.model || "未标"} · ${it.ratio || "未标"} · ${it.topicZh}`,
        }),
      ]),
      el("button", { class: "ck-close", text: "×", onclick: closeModal }),
    ]),
    it.notes ? el("div", { class: "ck-note info", text: `创作笔记：${it.notes}` }) : null,
    warns.length
      ? el("div", { class: "ck-note warn", text: `提醒：${warns.join(" ")}` })
      : (it.kind !== "guide" ? el("div", { class: "ck-note ok", text: "纯文生可直接复制测试（不同模型表现会有差异）。" }) : null),
    el("div", { class: "ck-actions" }, [
      canMsg ? el("button", {
        class: "ck-btn primary",
        text: "发送到当前对话改写",
        onclick: () => sendToChat(aiLine, "已发到当前对话"),
      }) : null,
      canCtx ? el("button", {
        class: "ck-btn",
        text: "挂到下条消息",
        onclick: () => attachToNextMessage(`${aiLine}\n\n${it.promptZh || it.promptEn || ""}`.slice(0, 6000), `参考：${it.title}`),
      }) : null,
      el("button", {
        class: canMsg ? "ck-btn" : "ck-btn primary",
        text: "复制 AI 口令",
        onclick: () => copyText(aiLine, "已复制短口令"),
      }),
      el("button", {
        class: "ck-btn",
        text: "复制原词",
        onclick: () => {
          const curTxt = state.modalLang === "zh"
            ? (it.promptZh || it.promptEn || it.notes || "")
            : (it.promptEn || it.promptZh || it.notes || "");
          copyText(curTxt, "已复制完整原词");
        },
      }),
    ]),
    el("div", { class: "ck-actions" }, [
      it.promptZh ? el("button", { id: "ck-lang-zh", class: `ck-btn sm ${state.modalLang === "zh" ? "active" : ""}`, text: "中文原词", onclick: () => switchLang("zh") }) : null,
      it.promptEn ? el("button", { id: "ck-lang-en", class: `ck-btn sm ${state.modalLang === "en" ? "active" : ""}`, text: "English", onclick: () => switchLang("en") }) : null,
      isSafeUrl(it.urlZh) ? el("button", { class: "ck-btn sm", text: "Muse 官网页 ↗", onclick: () => safeOpenUrl(it.urlZh) }) : null,
      isSafeUrl(it.sourceUrl) ? el("button", { class: "ck-btn sm", text: "X 原帖 ↗", onclick: () => safeOpenUrl(it.sourceUrl) }) : null,
    ]),
    promptBox,
    el("div", { style: "font-size:11px;color:var(--ck-text-3);", text: "快捷键：← / → 切条 · Space 播放/暂停 · Esc 关闭" }),
  ];
}

function updateModalWorkbench() {
  const wb = document.getElementById("ck-wb-body");
  if (!wb || !state.modalItem) return;
  wb.innerHTML = "";
  for (const child of buildWorkbenchContent(state.modalItem)) {
    if (child) wb.appendChild(child);
  }
}

function renderModal() {
  const existing = document.getElementById("ck-modal-root");
  if (!existing) return;
  clearModalPrefetchTimer();
  if (state.modalVideoEl) {
    try { state.modalVideoEl.pause(); } catch {}
    state.modalVideoEl.removeAttribute("src");
    try { state.modalVideoEl.load(); } catch {}
    state.modalVideoEl = null;
  }
  existing.innerHTML = "";
  const it = state.modalItem;
  if (!it) return;

  const hasMedia = it.kind !== "guide" || Boolean(it.thumbUrl || it.mediaUrl);
  const openOrigUrl = it.remoteMediaUrl || it.mediaUrl;
  const items = getFilteredItems();
  const hasNav = items.length > 1;
  let stageNode = null;

  if (hasMedia) {
    const view = el("div", { class: "ck-stage-view" });
    let controlsBar = null;

    if (hasNav) {
      view.appendChild(el("button", { class: "ck-nav-arrow prev", text: "‹", title: "上一条 (←)", onclick: (e) => { e.stopPropagation(); stepModal(-1); } }));
      view.appendChild(el("button", { class: "ck-nav-arrow next", text: "›", title: "下一条 (→)", onclick: (e) => { e.stopPropagation(); stepModal(1); } }));
    }

    if (it.kind === "video" && isSafeUrl(it.mediaUrl)) {
      const loadingOverlay = el("div", { class: "ck-stage-loading" }, [
        el("div", { class: "ck-spin" }),
        el("span", { text: it.cached ? "读取本机缓存中…" : "首次拉取并缓存到本机 SSD…" }),
      ]);
      const badge = el("span", {
        class: `ck-cache-badge ${it.cached ? "hit" : ""}`,
        text: it.cached ? "⚡ 本机秒开" : "首次拉取并缓存中…",
      });
      const video = el("video", {
        controls: true,
        loop: true,
        playsinline: true,
        preload: "auto",
        referrerpolicy: "no-referrer",
        src: it.mediaUrl,
        poster: isSafeUrl(it.thumbUrl) ? it.thumbUrl : undefined,
      });
      video.playbackRate = state.modalRate;
      video.muted = state.modalMuted;
      state.modalVideoEl = video;

      let prefetchedNext = false;
      const scheduleNextPrefetch = () => {
        if (prefetchedNext) return;
        prefetchedNext = true;
        triggerNextVideosPrefetch(it.slug);
      };

      video.addEventListener("waiting", () => { loadingOverlay.hidden = false; });
      video.addEventListener("canplay", () => { loadingOverlay.hidden = true; });
      video.addEventListener("playing", () => {
        loadingOverlay.hidden = true;
        if (!it.cached) badge.textContent = "流式播放 · 同步缓存中";
        clearModalPrefetchTimer();
        state.modalPrefetchTimer = setTimeout(() => {
          scheduleNextPrefetch();
          refreshCacheStatsUI();
        }, 1500);
      });
      video.addEventListener("canplaythrough", () => {
        loadingOverlay.hidden = true;
        scheduleNextPrefetch();
      });
      video.addEventListener("error", () => {
        if (it.remoteMediaUrl && it.remoteMediaUrl !== it.mediaUrl && !video.dataset.fallback) {
          video.dataset.fallback = "1";
          badge.textContent = "回退源站直连";
          badge.classList.remove("hit");
          video.src = it.remoteMediaUrl;
          const pr = video.play();
          if (pr && typeof pr.catch === "function") pr.catch(() => {});
          return;
        }
        loadingOverlay.hidden = true;
        badge.textContent = "加载失败";
      });

      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (state.modalVideoEl !== video) return;
          video.muted = true;
          state.modalMuted = true;
          const p2 = video.play();
          if (p2 && typeof p2.catch === "function") p2.catch(() => {});
        });
      }
      view.append(video, loadingOverlay, badge);

      const speedBtns = [0.5, 1, 1.5].map((rate) => el("button", {
        class: `sb ${state.modalRate === rate ? "active" : ""}`,
        text: `${rate}x`,
        onclick: () => {
          state.modalRate = rate;
          video.playbackRate = rate;
          speedBtns.forEach((b) => b.classList.toggle("active", b.textContent === `${rate}x`));
        },
      }));
      const muteBtn = el("button", {
        class: "sb",
        text: state.modalMuted ? "已静音" : "声音开",
        onclick: () => {
          state.modalMuted = !video.muted;
          video.muted = state.modalMuted;
          muteBtn.textContent = video.muted ? "已静音" : "声音开";
        },
      });
      controlsBar = el("div", { class: "ck-stage-bar" }, [
        el("div", { style: "display:flex;gap:5px;align-items:center;" }, [...speedBtns, muteBtn]),
        el("button", { class: "sb", text: "新窗打开原片 ↗", onclick: () => safeOpenUrl(openOrigUrl) }),
      ]);
    } else if (it.thumbUrl || it.mediaUrl) {
      const imgSrc = (it.kind === "image" && isSafeUrl(it.remoteMediaUrl || it.mediaUrl))
        ? (it.remoteMediaUrl || it.mediaUrl)
        : it.thumbUrl;
      const imgEl = el("img", { src: imgSrc, alt: it.title, referrerpolicy: "no-referrer" });
      if (it.remoteThumbUrl && it.remoteThumbUrl !== imgSrc && isSafeUrl(it.remoteThumbUrl)) {
        imgEl.addEventListener("error", () => {
          if (imgEl.dataset.fallback) return;
          imgEl.dataset.fallback = "1";
          imgEl.src = it.remoteThumbUrl;
        });
      }
      view.appendChild(imgEl);
      if (isSafeUrl(openOrigUrl)) {
        controlsBar = el("div", { class: "ck-stage-bar" }, [
          el("span", { style: "color:#94a3b8;font-size:11px;", text: "高清原图预览" }),
          el("button", { class: "sb", text: "新窗看原图 ↗", onclick: () => safeOpenUrl(openOrigUrl) }),
        ]);
      }
    }
    stageNode = el("div", { class: "ck-stage" }, [view, controlsBar]);
  }

  const wb = el("div", { class: "ck-wb", id: "ck-wb-body" }, buildWorkbenchContent(it));
  const modal = el("div", { class: `ck-modal ${hasMedia ? "" : "text-only"}` }, [stageNode, wb]);
  const backdrop = el("div", {
    class: "ck-backdrop",
    onclick: (e) => { if (e.target === backdrop) closeModal(); },
  }, [modal]);
  existing.appendChild(backdrop);
}

function renderPublishTab() {
  const specs = state.meta?.publishSpecs || [];
  const canMsg = Boolean(state.caps?.message);
  const prepPrompt = "请帮我为这条成片准备多平台发布包：自动裁齐小红书、抖音、B 站、视频号、X 封面并检查安全区，各拟 2 个标题、简介与标签，然后通过 ChatCut 免费辅助上传（默认停在发布前让我确认）。";
  return el("div", {}, [
    el("div", { class: "ck-section" }, [
      el("h3", { text: "多平台封面硬规格 & 爆款包装速查" }),
      el("div", { class: "ck-note info", style: "margin-bottom:12px;" }, "固定红线：全平台只开「原创声明」，不勾「AI 生成声明」；国内 5 端默认停在发布前（handoff）或草稿箱等你扫一眼再点发布。"),
      el("div", { class: "ck-actions", style: "margin-bottom:12px;" }, [
        canMsg ? el("button", { class: "ck-btn primary", text: "发到当前对话：准备多平台发布包", onclick: () => sendToChat(prepPrompt) }) : null,
        el("button", { class: canMsg ? "ck-btn" : "ck-btn primary", text: "复制发布备料口令", onclick: () => copyText(prepPrompt, "已复制多平台发布口令") }),
      ]),
      el("div", { class: "ck-grid-2" }, specs.map((sp) => el("div", { class: "ck-skill-card" }, [
        el("div", { class: "ck-skill-layer", text: sp.ratio }),
        el("div", { class: "ck-skill-name", text: sp.platform }),
        el("div", { class: "ck-note warn", style: "font-size:11.5px;padding:6px 8px;", text: `安全区：${sp.safeZone}` }),
        el("div", { class: "ck-skill-desc", text: `封面：${sp.coverTip}\n标题/简介：${sp.copyTip}` }),
        el("div", { style: "font-size:11px;color:var(--ck-text-3);", text: `通道：${sp.channel}` }),
      ]))),
    ]),
  ]);
}

async function loadInboxData() {
  try {
    const res = await app.callServerTool({
      name: "app_get_inbox",
      arguments: { status: state.inboxFilter, limit: 80 },
    });
    if (res?.structuredContent?.ok) {
      state.inbox = res.structuredContent;
    } else if (res?.isError) {
      state.inboxErr = true;
      state.inboxMsg = res.content?.[0]?.text || "读取收集箱失败";
    }
  } catch (err) {
    state.inboxErr = true;
    state.inboxMsg = `读取收集箱失败：${err.message}`;
  }
}

function renderInboxTab() {
  const canMsg = Boolean(state.caps?.message);
  const inbox = state.inbox;
  const counts = inbox?.counts || { pending: 0, ready: 0, approved: 0, rejected: 0, unread: 0 };
  const items = inbox?.items || [];
  const platMap = { x: "X", douyin: "抖音", xiaohongshu: "小红书", bilibili: "B站", web: "网页" };
  const statusLabel = (s) => (s === "pending" ? "⏳ 待整理" : s === "ready" ? "🆕 新增待审" : s === "approved" ? "✅ 已收录" : "已忽略");

  const capInput = el("textarea", {
    placeholder: "粘贴抖音分享口令、X 链接、小红书链接或网页地址（不用手动删乱码）…",
    style: "min-height:66px;",
  });
  const capNote = el("input", { type: "text", placeholder: "可选备注（例如：这个转场很牛 / 光影参考）" });

  const handleCapture = async (e) => {
    e.preventDefault();
    const raw = capInput.value.trim();
    if (!raw) {
      state.inboxErr = true;
      state.inboxMsg = "请先粘贴分享文案或链接";
      render();
      return;
    }
    state.inboxBusy = true;
    state.inboxErr = false;
    state.inboxMsg = "正在收进收集箱并抓标题/封面…";
    render();
    try {
      const res = await app.callServerTool({
        name: "app_capture_link",
        arguments: { rawText: raw, note: capNote.value.trim() || undefined },
      });
      if (res?.isError) {
        state.inboxErr = true;
        state.inboxMsg = res.content?.[0]?.text || "收集失败";
      } else {
        state.inboxErr = false;
        state.inboxMsg = res?.content?.[0]?.text || "已收进收集箱";
        capInput.value = "";
        capNote.value = "";
        await loadInboxData();
        showToast("已收进收集箱");
      }
    } catch (err) {
      state.inboxErr = true;
      state.inboxMsg = `收集异常：${err.message}`;
    } finally {
      state.inboxBusy = false;
      render();
    }
  };

  const handleRefresh = async () => {
    state.inboxBusy = true;
    state.inboxMsg = "正在刷新收集箱…";
    state.inboxErr = false;
    render();
    await loadInboxData();
    state.inboxBusy = false;
    state.inboxMsg = "";
    render();
  };

  const handleEnrich = async () => {
    state.inboxBusy = true;
    state.inboxErr = false;
    state.inboxMsg = "正在自动整理待处理链接…";
    render();
    try {
      const res = await app.callServerTool({ name: "app_enrich_inbox", arguments: {} });
      state.inboxErr = Boolean(res?.isError);
      state.inboxMsg = res?.content?.[0]?.text || "整理完成";
      await loadInboxData();
      showToast("收集箱整理完成");
    } catch (err) {
      state.inboxErr = true;
      state.inboxMsg = `整理异常：${err.message}`;
    } finally {
      state.inboxBusy = false;
      render();
    }
  };

  const renderApproveForm = (it) => {
    const fTitle = el("input", { type: "text", value: it.title || "" });
    const fSlug = el("input", {
      type: "text",
      placeholder: "留空自动生成英文短标识",
      value: it.approvedSlug || "",
    });
    const fKind = el("select", {}, [
      el("option", { value: "video", selected: it.kind === "video", text: "视频灵感" }),
      el("option", { value: "image", selected: it.kind === "image", text: "图片风格" }),
      el("option", { value: "guide", selected: !it.kind || it.kind === "guide", text: "创作方法 / 笔记" }),
    ]);
    const fRatio = el("input", { type: "text", value: it.ratio || (it.platform === "douyin" ? "9:16" : "") });
    const fModel = el("input", { type: "text", value: it.modelName || "" });
    const fTags = el("input", { type: "text", value: Array.isArray(it.tags) ? it.tags.join(",") : "" });
    const fPrompt = el("textarea", { style: "min-height:80px;" });
    fPrompt.value = it.promptZh || "";
    const fNotes = el("textarea", { style: "min-height:66px;" });
    fNotes.value = it.notes || [it.note ? `我的备注：${it.note}` : "", it.rawContent || ""].filter(Boolean).join("\n");

    const submitApprove = async (e) => {
      e.preventDefault();
      const title = fTitle.value.trim();
      if (!title) { showToast("请先填写中文标题"); return; }
      const slug = fSlug.value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || `${it.platform || "item"}-${(it.id || Date.now().toString(36)).slice(0, 8)}`;
      state.inboxBusy = true;
      state.inboxMsg = `正在批准收录「${title}」…`;
      state.inboxErr = false;
      render();
      try {
        const res = await app.callServerTool({
          name: "app_approve_inbox_item",
          arguments: {
            id: it.id,
            slug,
            title,
            kind: fKind.value,
            ratio: fRatio.value.trim() || undefined,
            model: fModel.value.trim() || undefined,
            tags: fTags.value.trim() || undefined,
            promptZh: fPrompt.value.trim() || undefined,
            notes: fNotes.value.trim() || undefined,
            mediaUrl: it.mediaUrl || undefined,
            sourceUrl: it.url || undefined,
            thumbUrl: it.thumbUrl || undefined,
          },
        });
        if (res?.isError) {
          state.inboxErr = true;
          state.inboxMsg = res.content?.[0]?.text || "批准收录失败";
        } else {
          state.inboxEditId = "";
          state.inboxErr = false;
          state.inboxMsg = `已批准收录「${title}」，已进入灵感库！`;
          await Promise.all([loadAllData(), loadInboxData()]);
          showToast("已批准并加入灵感库");
        }
      } catch (err) {
        state.inboxErr = true;
        state.inboxMsg = `批准异常：${err.message}`;
      } finally {
        state.inboxBusy = false;
        render();
      }
    };

    return el("form", { class: "ck-approve-panel", onsubmit: submitApprove }, [
      el("div", { style: "font-size:12.5px;font-weight:700;margin-bottom:8px;", text: "确认入库信息（批准后进入自建灵感）" }),
      el("div", { class: "ck-grid-2" }, [
        el("div", { class: "ck-field" }, [el("label", { text: "中文标题 *" }), fTitle]),
        el("div", { class: "ck-field" }, [el("label", { text: "英文 slug（可选）" }), fSlug]),
        el("div", { class: "ck-field" }, [el("label", { text: "类型" }), fKind]),
        el("div", { class: "ck-field" }, [el("label", { text: "画幅比例" }), fRatio]),
        el("div", { class: "ck-field" }, [el("label", { text: "模型 / 工具" }), fModel]),
        el("div", { class: "ck-field" }, [el("label", { text: "标签（逗号分隔）" }), fTags]),
      ]),
      el("div", { class: "ck-field" }, [el("label", { text: "中文提示词（没有可留空只写笔记）" }), fPrompt]),
      el("div", { class: "ck-field" }, [el("label", { text: "拉片要点 / 创作笔记" }), fNotes]),
      el("div", { class: "ck-actions" }, [
        el("button", { type: "submit", class: "ck-btn primary", disabled: state.inboxBusy, text: "确认批准加入灵感库" }),
        el("button", { type: "button", class: "ck-btn", text: "取消", onclick: () => { state.inboxEditId = ""; render(); } }),
      ]),
    ]);
  };

  const cfgUrl = el("input", { type: "text", placeholder: "https://your-inbox.workers.dev", value: inbox?.workerUrl || "" });
  const cfgTok = el("input", { type: "password", placeholder: "粘贴 INBOX_TOKEN（保存后仅留在本机 0600 文件）" });
  const handleSaveCfg = async (e) => {
    e.preventDefault();
    try {
      const res = await app.callServerTool({
        name: "app_save_inbox_config",
        arguments: { workerUrl: cfgUrl.value.trim(), token: cfgTok.value.trim() },
      });
      state.inboxCfgMsg = res?.content?.[0]?.text || "已保存";
      if (!res?.isError) {
        cfgTok.value = "";
        await loadInboxData();
        showToast("云端收集箱已连接");
      }
    } catch (err) {
      state.inboxCfgMsg = `保存失败：${err.message}`;
    }
    render();
  };

  return el("div", {}, [
    el("div", { class: "ck-section" }, [
      el("h3", {}, [
        document.createTextNode("随手收链接 / 分享口令"),
        el("span", {
          class: `ck-pill ${inbox?.configured ? "ok" : ""}`,
          text: inbox?.configured ? "☁️ 已连云端收集箱" : "本地收集模式",
        }),
      ]),
      el("form", { onsubmit: handleCapture }, [
        el("div", { class: "ck-field" }, [capInput]),
        el("div", { class: "ck-grid-2", style: "align-items:center;" }, [
          capNote,
          el("div", { class: "ck-actions" }, [
            el("button", { type: "submit", class: "ck-btn primary", disabled: state.inboxBusy, text: "丢进收集箱" }),
            el("button", { type: "button", class: "ck-btn", disabled: state.inboxBusy, text: "立即整理待审", onclick: handleEnrich }),
            el("button", { type: "button", class: "ck-btn", disabled: state.inboxBusy, text: "刷新", onclick: handleRefresh }),
          ]),
        ]),
      ]),
      state.inboxMsg ? el("div", { class: `ck-note ${state.inboxErr ? "warn" : "ok"}`, style: "margin-top:8px;", text: state.inboxMsg }) : null,
    ]),

    el("div", { class: "ck-section" }, [
      el("div", { class: "ck-actions", style: "justify-content:space-between;margin-bottom:10px;" }, [
        el("div", { class: "ck-actions" }, [
          ["unread", `待审新增 (${counts.unread})`],
          ["approved", `已批准收录 (${counts.approved})`],
          ["rejected", `已忽略 (${counts.rejected})`],
          ["all", "全部"],
        ].map(([k, label]) => el("button", {
          class: `ck-btn sm ${state.inboxFilter === k ? "primary" : ""}`,
          text: label,
          onclick: async () => { state.inboxFilter = k; await loadInboxData(); render(); },
        }))),
        el("span", { style: "font-size:11.5px;color:var(--ck-text-3);", text: "先审后入：只有点「确认批准」才会进入灵感库" }),
      ]),
      !items.length
        ? el("div", { class: "ck-empty" }, [
            el("h3", { text: "这个分组暂时是空的" }),
            el("p", { text: state.inboxFilter === "unread" ? "去手机抖音/X 点分享收几条，或在上面直接粘贴链接。" : "切换筛选查看其他记录。" }),
          ])
        : el("div", { class: "ck-inbox-list" }, items.map((it) => el("div", { class: "ck-inbox-card" }, [
            it.thumbProxyUrl && isSafeUrl(it.thumbProxyUrl)
              ? el("img", {
                  class: "ck-inbox-thumb",
                  src: it.thumbProxyUrl,
                  alt: it.title || "",
                  onerror: (e) => { e.target.style.display = "none"; },
                })
              : null,
            el("div", { class: "ck-inbox-body" }, [
              el("div", { class: "ck-inbox-title", text: it.title || it.rawText || it.url || "未命名灵感" }),
              el("div", { class: "ck-inbox-meta" }, [
                el("span", { class: `ck-pill ${it.status === "ready" || it.status === "pending" ? "new" : it.status === "approved" ? "ok" : ""}`, text: statusLabel(it.status) }),
                el("span", { class: "ck-pill", text: platMap[it.platform] || it.platform || "网页" }),
                it.author ? el("span", { text: it.author }) : null,
                it.modelName ? el("span", { class: "ck-pill", text: it.modelName }) : null,
                it.createdAt ? el("span", { text: it.createdAt.slice(0, 16).replace("T", " ") }) : null,
              ]),
              it.note ? el("div", { class: "ck-note info", style: "padding:5px 8px;font-size:11.5px;", text: `备注：${it.note}` }) : null,
              (it.promptZh || it.notes || it.rawContent)
                ? el("div", { class: "ck-inbox-text", text: it.promptZh || it.notes || it.rawContent })
                : null,
              el("div", { class: "ck-actions" }, [
                it.status !== "approved"
                  ? el("button", {
                      class: "ck-btn sm primary",
                      text: state.inboxEditId === it.id ? "收起编辑" : "编辑并批准收录",
                      onclick: () => { state.inboxEditId = state.inboxEditId === it.id ? "" : it.id; render(); },
                    })
                  : (it.approvedSlug ? el("button", { class: "ck-btn sm", text: "在画廊中查看", onclick: () => { state.tab = "gallery"; state.q = it.approvedSlug; render(); } }) : null),
                canMsg ? el("button", {
                  class: "ck-btn sm",
                  text: "发给 AI 提炼提示词",
                  onclick: () => sendToChat(`请帮我分析并提炼这条从收集箱挑出的灵感，整理成中文标题、标签、拉片要点和可复用中文提示词（若原帖无提示词就拆解镜头与思路）：\n- 平台：${platMap[it.platform] || it.platform}\n- 链接：${it.url || "无"}\n- 标题：${it.title || ""}\n- 备注：${it.note || "无"}\n- 原文：\n${(it.rawContent || it.notes || it.rawText || "").slice(0, 1600)}`),
                }) : null,
                it.url && isSafeUrl(it.url) ? el("button", { class: "ck-btn sm", text: "打开原帖 ↗", onclick: () => safeOpenUrl(it.url) }) : null,
                it.status !== "rejected" && it.status !== "approved"
                  ? el("button", {
                      class: "ck-btn sm",
                      text: "忽略",
                      onclick: async () => {
                        await app.callServerTool({ name: "app_reject_inbox_item", arguments: { id: it.id } });
                        await loadInboxData();
                        showToast("已移入已忽略");
                        render();
                      },
                    })
                  : null,
              ]),
              state.inboxEditId === it.id ? renderApproveForm(it) : null,
            ]),
          ]))),
    ]),

    el("div", { class: "ck-section" }, [
      el("div", { class: "ck-actions", style: "justify-content:space-between;" }, [
        el("h3", { style: "margin:0;", text: "手机云端收集箱配置（可选，仅存本机）" }),
        el("button", {
          class: "ck-btn sm",
          text: state.inboxCfgOpen ? "收起" : "展开配置",
          onclick: () => { state.inboxCfgOpen = !state.inboxCfgOpen; render(); },
        }),
      ]),
      state.inboxCfgOpen ? el("form", { onsubmit: handleSaveCfg, style: "margin-top:10px;" }, [
        el("div", { class: "ck-grid-2" }, [
          el("div", { class: "ck-field" }, [el("label", { text: "Cloudflare Worker 地址" }), cfgUrl]),
          el("div", { class: "ck-field" }, [el("label", { text: "私有访问口令（INBOX_TOKEN）" }), cfgTok]),
        ]),
        el("div", { class: "ck-actions" }, [
          el("button", { type: "submit", class: "ck-btn primary", text: "保存并连接" }),
          inbox?.workerUrl ? el("button", { type: "button", class: "ck-btn", text: "打开手机收集箱网页 ↗", onclick: () => safeOpenUrl(inbox.workerUrl) }) : null,
        ]),
        state.inboxCfgMsg ? el("div", { class: "ck-note info", style: "margin-top:8px;", text: state.inboxCfgMsg }) : null,
      ]) : null,
    ]),
  ]);
}

function render() {
  const root = document.getElementById("ck-root");
  if (!root) return;
  root.innerHTML = "";
  const unreadCount = state.inbox?.counts?.unread || 0;

  const header = el("header", { class: "ck-header" }, [
    el("div", { class: "ck-header-inner" }, [
      el("div", { class: "ck-brand" }, [
        logoSvgNode(),
        el("span", { class: "ck-brand-name", text: "AI 创作套件" }),
        el("span", { class: "ck-count-pill", text: `${state.gallery?.total ?? "…"}` }),
      ]),
      el("nav", { class: "ck-tabs" }, [
        ["gallery", "灵感画廊"],
        ["inbox", "收集箱"],
        ["realism", "写实手艺"],
        ["mj", "MJ V9 速查"],
        ["publish", "多平台发布"],
        ["manage", "管理与扩容"],
      ].map(([id, label]) => el("button", {
        class: `ck-tab ${state.tab === id ? "active" : ""}`,
        onclick: async () => {
          state.tab = id;
          if (id === "inbox") {
            render();
            await loadInboxData();
          }
          render();
        },
      }, [
        document.createTextNode(label),
        id === "inbox" && unreadCount > 0 ? el("span", { class: "ck-tab-badge", text: `${unreadCount}` }) : null,
      ]))),
    ]),
  ]);

  let body;
  if (state.loading) {
    body = el("div", { class: "ck-empty", style: "margin-top:24px;" }, [
      el("h3", { text: "正在加载 AI 创作套件…" }),
      el("p", { text: "读取灵感库与创作模板中" }),
    ]);
  } else if (state.tab === "inbox") {
    body = renderInboxTab();
  } else if (state.tab === "realism") {
    body = renderRealismTab();
  } else if (state.tab === "mj") {
    body = renderMjTab();
  } else if (state.tab === "publish") {
    body = renderPublishTab();
  } else if (state.tab === "manage") {
    body = renderManageTab();
  } else {
    body = renderGalleryTab();
  }

  root.appendChild(header);
  root.appendChild(el("main", { class: "ck-main" }, [body]));
  root.appendChild(el("div", { id: "ck-modal-root" }));
  renderModal();
}

async function loadAllData() {
  const [idxRes, metaRes] = await Promise.all([
    app.callServerTool({ name: "app_get_gallery_index", arguments: {} }),
    app.callServerTool({ name: "app_get_studio_meta", arguments: {} }),
  ]);
  if (idxRes?.structuredContent) {
    state.gallery = idxRes.structuredContent;
    if (idxRes.structuredContent.siteUrl) state.siteUrl = idxRes.structuredContent.siteUrl;
    if (idxRes.structuredContent.cacheStats) state.cacheStats = idxRes.structuredContent.cacheStats;
  }
  if (metaRes?.structuredContent) {
    state.meta = metaRes.structuredContent;
  }
  await loadInboxData();
  state.loading = false;
}

let resizeTimer = null;
window.addEventListener("resize", () => {
  if (state.tab !== "gallery") return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(renderMasonryOnly, 140);
});
document.addEventListener("keydown", (e) => {
  if (!state.modalItem) return;
  const tag = (document.activeElement && document.activeElement.tagName) || "";
  const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  if (e.key === "Escape") { closeModal(); return; }
  if (inInput) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); stepModal(-1); }
  else if (e.key === "ArrowRight") { e.preventDefault(); stepModal(1); }
  else if (e.key === " " && state.modalVideoEl) {
    e.preventDefault();
    if (state.modalVideoEl.paused) {
      const p = state.modalVideoEl.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } else {
      state.modalVideoEl.pause();
    }
  }
});

injectStyles();
document.body.innerHTML = `<div id="ck-root"></div>`;
render();

// Register handlers BEFORE connect() so no host notification is missed.
app.ontoolinput = ({ arguments: args }) => {
  if (args?.tab && ["gallery", "inbox", "realism", "mj", "publish", "manage"].includes(args.tab)) state.tab = args.tab;
  if (typeof args?.query === "string") state.q = args.query;
};
app.ontoolresult = (result) => {
  const sc = result?.structuredContent;
  if (sc?.tab && ["gallery", "inbox", "realism", "mj", "publish", "manage"].includes(sc.tab)) state.tab = sc.tab;
  if (typeof sc?.query === "string" && sc.query) state.q = sc.query;
  if (sc?.slug) queueMicrotask(() => openDetail(sc.slug));
  if (!state.loading) render();
};
app.onhostcontextchanged = (ctx) => applyTheme(ctx);

await app.connect();
applyTheme(app.getHostContext());
state.caps = app.getHostCapabilities() || {};

try {
  await loadAllData();
} catch (err) {
  state.loading = false;
  showToast(`加载数据失败：${err.message}`);
}
render();
