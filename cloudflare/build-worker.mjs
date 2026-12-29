import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const dist = resolve(root, "dist");
const html = await readFile(resolve(dist, "index.html"), "utf8");
const scriptPath = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/)?.[1];
const stylePath = html.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/)?.[1];
if (!scriptPath || !stylePath) throw new Error("Expected Vite JS and CSS assets in dist/index.html");
const js = await readFile(resolve(dist, scriptPath.replace(/^\//, "")), "utf8");
const css = await readFile(resolve(dist, stylePath.replace(/^\//, "")), "utf8");
const icon = await readFile(resolve(dist, "mark.svg"));
const inlineJs = js.replaceAll("</script", "<\\/script");
const page = html
  .replace('href="/mark.svg"', `href="data:image/svg+xml;base64,${icon.toString("base64")}"`)
  .replace(/<link[^>]+href="[^"]+\.css"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, () => `<script type="module">${inlineJs}</script>`)
  .replace("</head>", '<meta name="pace-runtime" content="worker"></head>');
if (!page.includes(inlineJs) || page.includes(`src="${scriptPath}"`))
  throw new Error("Worker HTML did not preserve the complete inline game script");
const template = await readFile(resolve(root, "cloudflare/worker.template.js"), "utf8");
if (!template.includes("__PACE_PAGE__")) throw new Error("Worker template is missing its page marker");
const entry = template.replace('"__PACE_PAGE__"', () => JSON.stringify(page));
const server = resolve(dist, "server");
await mkdir(server, { recursive: true });
await writeFile(resolve(server, "index.js"), entry);
console.log(`Built Worker entry (${Buffer.byteLength(entry)} bytes)`);
