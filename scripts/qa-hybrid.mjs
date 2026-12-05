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

await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Hybrid" }).click();
await page.waitForTimeout(400);
const hybridCards = await page.locator("a[href*='/sim/']").count();
const homeText = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/hybrid-home.png", fullPage: true });

async function openFree(id, shot) {
  await page.goto(`http://127.0.0.1:8080/sim/${id}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Free play" }).click();
  await page.waitForTimeout(900);
  const text = await page.locator("body").innerText();
  await page.screenshot({ path: `/workspace/screenshots/${shot}.png`, fullPage: true });
  return text;
}

const t23 = await openFree("ecmo-23", "avalon-23");
const t25 = await openFree("ecmo-25", "vav-25");
const t30 = await openFree("ecmo-30", "vva-30");

const convert = page.getByRole("button", { name: /Add arterial return/ });
const hadConvert = await convert.count();
if (hadConvert) {
  await convert.click();
  await page.waitForTimeout(700);
}
const after = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/vva-30-converted.png", fullPage: true });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:8080/sim/ecmo-25", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Free play" }).click();
await page.waitForTimeout(500);
await page.getByRole("button", { name: "Console" }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: "/workspace/screenshots/vav-mobile.png", fullPage: true });
const overflow = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
}));

await browser.close();

const report = {
  hybridCards,
  homeHasThirty: /Thirty/.test(homeText),
  avalon: {
    title: /Avalon in/.test(t23),
    recirc: /Recirc/.test(t23),
    svc: /SVC/.test(t23),
    jet: /Jet off TV|TV jet/.test(t23),
  },
  vav: {
    title: /Y stole/.test(t25),
    hoffman: /Hoffman/.test(t25),
    qart: /Q art|Qart/.test(t25),
    clamp: /Tighten V-return/.test(t25),
  },
  vva: {
    convertBtn: hadConvert > 0,
    afterClamp: /Tighten V-return/.test(after),
    afterHoffman: /Hoffman/.test(after),
  },
  overflow,
  errors,
};
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exit(1);
if (!report.avalon.jet || !report.vav.clamp || !report.vva.afterClamp) process.exit(2);
