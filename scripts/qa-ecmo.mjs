import { chromium } from "playwright";

const url = process.argv[2] || "http://127.0.0.1:8080/";
const out = process.argv[3] || "/workspace/screenshots/qa.png";

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

await page.goto(url, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Free play" }).click();
await page.waitForTimeout(800);
await page.screenshot({ path: "/workspace/screenshots/sim-play.png", fullPage: true });

const body = await page.locator("body").innerText();
const hasSpo2 = /SpO₂/.test(body);
const hasFlow = /ECMO flow|Q\s/.test(body);
const hasRpm = /RPM/.test(body);

// Raise RPM via slider
const sliders = page.locator('input[type="range"]');
const n = await sliders.count();
if (n > 0) {
  await sliders.nth(0).evaluate((el) => {
    el.value = "4200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
await page.waitForTimeout(1600);

// Mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: "/workspace/screenshots/sim-mobile.png", fullPage: true });
const overflow = await page.evaluate(() => {
  return {
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  };
});

await page.screenshot({ path: out, fullPage: false });
await browser.close();

console.log(
  JSON.stringify(
    {
      hasSpo2,
      hasFlow,
      hasRpm,
      sliderCount: n,
      errors,
      overflow,
      bodySample: body.slice(0, 400),
    },
    null,
    2,
  ),
);
if (errors.length) process.exit(1);
