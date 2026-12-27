/**
 * Gera as imagens de compartilhamento em public/ a partir da pagina
 * social.html, com a propria arte do jogo.
 *
 *   npm run assets
 *
 * Sobe um dev server sem abrir janela, abre um chromium headless dirigido
 * por CDP e captura cada imagem com o viewport emulado no tamanho exato.
 * A captura por linha de comando (--window-size=32,32) nao e confiavel em
 * tamanhos pequenos; o viewport emulado e.
 *
 * So Node 22+ (WebSocket nativo) e o chromium do sistema: nenhuma
 * dependencia nova.
 */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const DEBUG_PORT = 9334;
const CHROMIUM = "chromium";
const PROFILE = "node_modules/.cache/chromium-social-capture";
const WAIT_AFTER_NAVIGATE = 1200;

const IMAGES = [
  { card: "og", width: 1200, height: 630, file: "public/og.png" },
  { card: "touch", width: 180, height: 180, file: "public/apple-touch-icon.png" },
  { card: "favicon", width: 32, height: 32, file: "public/favicon.png" },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- dev server sem janela ----------------------------------------------------

const server = await createServer({
  configFile: "vite.config.ts",
  server: { open: false, port: 5199, strictPort: false },
});
await server.listen();

const base = server.resolvedUrls.local[0];
if (!base) throw new Error("dev server sem url local");

mkdirSync("public", { recursive: true });

// --- chromium headless por CDP --------------------------------------------------

const browser = spawn(CHROMIUM, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--no-default-browser-check",
  `--remote-debugging-port=${DEBUG_PORT}`,
  `--user-data-dir=${PROFILE}`,
  "--window-size=400,400",
  "about:blank",
], { stdio: "ignore" });

const finish = async () => {
  browser.kill("SIGTERM");
  await server.close();
};
process.on("exit", () => browser.kill("SIGTERM"));

for (let i = 0; i < 40; i++) {
  try {
    const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
    if (res.ok) break;
  } catch {}
  if (i === 39) {
    await finish();
    throw new Error("chromium nao abriu a porta de depuracao");
  }
  await sleep(250);
}

const target = await fetch(
  `http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURIComponent("about:blank")}`,
  { method: "PUT" },
).then((res) => res.json());

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve);
  ws.addEventListener("error", reject);
});

let nextId = 1;
const pending = new Map();

ws.addEventListener("message", (message) => {
  const data = JSON.parse(String(message.data));
  if (data.id && pending.has(data.id)) {
    pending.get(data.id)(data);
    pending.delete(data.id);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, (data) =>
      data.error ? reject(new Error(data.error.message)) : resolve(data.result),
    );
    ws.send(JSON.stringify({ id, method, params }));
  });

await send("Page.enable");

for (const { card, width, height, file } of IMAGES) {
  await send("Page.navigate", { url: `${base}social.html?card=${card}` });
  await send("Emulation.setDeviceMetricsOverride", {
    width, height, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(WAIT_AFTER_NAVIGATE);

  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(file, Buffer.from(shot.data, "base64"));
  console.log(`${file}: ${width}x${height}`);
}

ws.close();
await finish();
