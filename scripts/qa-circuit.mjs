import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const errors = [];

async function shot(path, file, viewport = { width: 1280, height: 900 }) {
  const page = await browser.newPage({ viewport });
  page.on("pageerror", (e) => errors.push(`${file}: ${e}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`${file}: ${m.text()}`);
  });
  await page.goto(`http://127.0.0.1:8080${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const free = page.getByRole("button", { name: /Free play/ });
  if (await free.count()) await free.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `/workspace/screenshots/${file}` });
  await page.close();
}

await shot("/sim/ecmo-01", "circuit-vv.png");
await shot("/sim/ecmo-08", "circuit-va.png");
await shot("/sim/ecmo-23", "circuit-avalon.png");
await shot("/sim/ecmo-26", "circuit-vva.png");
await shot("/sim/ecmo-23", "circuit-avalon-mobile.png", { width: 390, height: 844 });

await browser.close();
console.log(JSON.stringify({ errors }, null, 2));
if (errors.length) process.exit(1);
