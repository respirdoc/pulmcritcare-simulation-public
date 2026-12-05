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
await page.waitForTimeout(400);

async function countCards() {
  return page.getByText("Open console").count();
}

const all = await countCards();
await page.getByRole("button", { name: "VV", exact: true }).click();
await page.waitForTimeout(150);
const vv = await countCards();
await page.getByRole("button", { name: "Intro", exact: true }).click();
await page.waitForTimeout(150);
const vvIntro = await countCards();
await page.screenshot({ path: "/workspace/screenshots/filters-vv-intro.png" });

await page.getByRole("button", { name: "Hybrid", exact: true }).click();
await page.waitForTimeout(150);
const hybridIntro = await countCards();
await page.getByRole("button", { name: "Advanced", exact: true }).click();
await page.waitForTimeout(150);
const hybridAdv = await countCards();
await page.screenshot({ path: "/workspace/screenshots/filters-hybrid-adv.png" });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(300);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
await page.screenshot({ path: "/workspace/screenshots/filters-mobile.png" });

await browser.close();
console.log(JSON.stringify({ all, vv, vvIntro, hybridIntro, hybridAdv, overflow, errors }, null, 2));
if (errors.length) process.exit(1);
if (vvIntro >= vv || vv >= all) process.exit(2);
