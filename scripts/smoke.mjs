// 网页版启动冒烟检查：加载构建产物，断言应用能启动（防 M-01 类事故）。
// 用法：node scripts/smoke.mjs [dist 目录] —— 需要系统 Chrome/Chromium。
import { spawn, execSync } from "node:child_process";
import puppeteer from "puppeteer-core";

const dist = process.argv[2] ?? "dist";
const port = 8932;

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    try {
      return execSync(`which ${name}`, { encoding: "utf8" }).trim();
    } catch { /* 继续找下一个 */ }
  }
  throw new Error("找不到系统 Chrome/Chromium");
}

const server = spawn("python3", ["-m", "http.server", String(port), "-d", dist], { stdio: "ignore" });
try {
  await new Promise((r) => setTimeout(r, 1200));
  const browser = await puppeteer.launch({ executablePath: chromePath(), args: ["--no-sandbox"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(`console: ${m.text()}`); });
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) errors.push(`http ${r.status()}: ${r.url()}`); });
  await page.goto(`http://localhost:${port}/`, { waitUntil: "networkidle0", timeout: 30000 });
  await new Promise((r) => setTimeout(r, 2000));
  const state = await page.evaluate(() => ({
    failed: document.body.textContent?.includes("could not start") ?? false,
    spriteOk: Array.from(document.images).some((i) => i.complete && i.naturalWidth > 0),
  }));
  await browser.close();
  const fatal = errors;
  if (state.failed || !state.spriteOk || fatal.length) {
    console.error("冒烟失败：", JSON.stringify({ state, fatal }, null, 1));
    process.exit(1);
  }
  console.log("冒烟通过：应用可启动，精灵图已加载。");
} finally {
  server.kill();
}
