import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENTRY = path.join(__dirname, "src", "app.js");
const SERVER_ENTRY = path.join(__dirname, "server.mjs");
const OUT_DIR = path.join(__dirname, "dist");
const OUT_HTML = path.join(OUT_DIR, "studio.html");
const OUT_SERVER = path.join(OUT_DIR, "server.bundle.mjs");

fs.mkdirSync(OUT_DIR, { recursive: true });

const res = await esbuild.build({
  entryPoints: [ENTRY],
  bundle: true,
  format: "esm",
  minify: true,
  target: ["es2022"],
  write: false,
  platform: "browser",
});

const bundleJs = res.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<link rel="dns-prefetch" href="https://img.museaigen.com" />
<link rel="preconnect" href="https://img.museaigen.com" crossorigin />
<link rel="dns-prefetch" href="https://video.twimg.com" />
<link rel="preconnect" href="https://video.twimg.com" crossorigin />
<title>AI 创作套件</title>
</head>
<body>
<script type="module">${bundleJs}</script>
</body>
</html>
`;

fs.writeFileSync(OUT_HTML, html, "utf-8");
console.log(`Built ${OUT_HTML} (${Math.round(Buffer.byteLength(html) / 1024)} KB)`);

await esbuild.build({
  entryPoints: [SERVER_ENTRY],
  bundle: true,
  format: "esm",
  minify: false,
  target: ["node18"],
  platform: "node",
  outfile: OUT_SERVER,
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

const serverStat = fs.statSync(OUT_SERVER);
console.log(`Built ${OUT_SERVER} (${Math.round(serverStat.size / 1024)} KB)`);
