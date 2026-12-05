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

await page.goto("http://127.0.0.1:8080/sim/ecmo-01", { waitUntil: "networkidle" });
await page.waitForTimeout(700);
const t1 = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/handover-01.png", fullPage: false });

await page.goto("http://127.0.0.1:8080/sim/ecmo-25", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
const t25 = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/handover-25.png", fullPage: false });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:8080/sim/ecmo-23", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
const t23 = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/handover-23-mobile.png", fullPage: true });
const overflow = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
}));

await browser.close();
console.log(
  JSON.stringify(
    {
      c01: {
        handover: /Handover/.test(t1),
        influenza: /influenza ARDS/.test(t1),
        goals: /SpO₂ ≥ 88%/.test(t1),
        guided: /Guided/.test(t1),
      },
      c25: {
        handover: /Handover/.test(t25),
        hoffman: /Hoffman/.test(t25),
        qart: /Qart/.test(t25),
      },
      c23: {
        avalon: /Avalon Elite/.test(t23),
        tricuspid: /tricuspid/.test(t23),
      },
      overflow,
      errors,
    },
    null,
    2,
  ),
);
if (errors.length) process.exit(1);
if (!/Handover/.test(t1) || !/influenza ARDS/.test(t1)) process.exit(1);
