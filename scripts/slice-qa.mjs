import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
mkdirSync("/workspace/screenshots", { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

async function run(name, viewport) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(2000);
  const canvas = page.locator("canvas").first();
  await canvas.waitFor({ timeout: 10000 });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas box");

  const pts = [
    [0.5, 0.46],
    [0.48, 0.4],
    [0.52, 0.52],
    [0.5, 0.58],
    [0.45, 0.5],
  ];
  for (const [nx, ny] of pts) {
    const x = box.x + box.width * nx;
    const y = box.y + box.height * ny;
    await page.mouse.move(x - 30, y - 10);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 20, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  }

  await page.waitForTimeout(600);
  const afterSlice = await page.locator("text=/cuts/").innerText();
  await page.screenshot({ path: `/workspace/screenshots/${name}.png` });

  await page.getByRole("button", { name: "Smash" }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `/workspace/screenshots/${name}-smash.png` });

  await page.getByRole("button", { name: "Reset" }).click();
  await page.waitForTimeout(400);
  const afterReset = await page.locator("text=/cuts/").innerText();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  console.log(JSON.stringify({ name, viewport, afterSlice, afterReset, errors, overflow }));
  await page.close();
}

await run("slice-desktop", { width: 1280, height: 800 });
await run("slice-mobile", { width: 390, height: 844 });
await browser.close();
