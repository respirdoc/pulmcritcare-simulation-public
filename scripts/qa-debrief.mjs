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

await page.goto("http://127.0.0.1:8080/sim/ecmo-21", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /Guided/ }).click();

const picks = ["Structured wean trial", "Structured with a recannulation plan", "Lungs recovered and circuit support is already low"];
for (const label of picks) {
  await page.getByRole("button", { name: label }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
}

await page.waitForTimeout(600);
const dialog = page.getByRole("dialog");
const visible = await dialog.isVisible();
const title = await dialog.innerText();
await page.screenshot({ path: "/workspace/screenshots/debrief-overlay.png", fullPage: false });

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(200);
await page.screenshot({ path: "/workspace/screenshots/debrief-mobile.png", fullPage: false });

await browser.close();
console.log(
  JSON.stringify(
    { visible, hasStabilized: /Stabilized/.test(title), hasComplete: /Case complete/.test(title), errors },
    null,
    2,
  ),
);
if (!visible || !/Stabilized/.test(title) || errors.length) process.exit(1);
