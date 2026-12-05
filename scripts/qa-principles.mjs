import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

await page.goto("http://127.0.0.1:8080/principles", { waitUntil: "networkidle" });
await page.waitForTimeout(400);
const text = await page.innerText("main");
const needed = [
  "Cardiohelp",
  "Pven",
  "ΔP",
  "Recirculation is a pattern",
  "North–South",
  "Avalon",
  "Hoffman",
  "1 L/min",
  "Hand-crank",
  "post-membrane",
  "distal perfusion",
  "Wean",
];
const missing = needed.filter((s) => !text.includes(s));
await page.screenshot({ path: "/workspace/screenshots/principles-top.png" });
await page.locator("#console").scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: "/workspace/screenshots/principles-console.png" });
await page.locator("#hybrid").scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: "/workspace/screenshots/principles-hybrid.png" });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:8080/principles", { waitUntil: "networkidle" });
await page.waitForTimeout(300);
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
await page.screenshot({ path: "/workspace/screenshots/principles-mobile.png" });

await browser.close();
console.log(JSON.stringify({ missing, overflow, errors, chars: text.length }, null, 2));
if (errors.length || missing.length || overflow > 8) process.exit(1);
