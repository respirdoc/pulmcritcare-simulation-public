import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
const homeBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
await page.screenshot({ path: "/workspace/screenshots/theme-home.png", fullPage: false });

await page.goto("http://127.0.0.1:8080/sim/ecmo-01", { waitUntil: "networkidle" });
await page.waitForTimeout(400);
await page.screenshot({ path: "/workspace/screenshots/theme-brief.png", fullPage: false });
await page.getByRole("button", { name: /Free play/ }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: "/workspace/screenshots/theme-console.png", fullPage: false });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(300);
await page.screenshot({ path: "/workspace/screenshots/theme-home-mobile.png", fullPage: false });

await browser.close();
console.log(JSON.stringify({ homeBg, errors }, null, 2));
if (errors.length) process.exit(1);
