import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

mkdirSync("/workspace/screenshots", { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-webgpu", "--enable-features=Vulkan,UseSkiaRenderer"],
});

const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForFunction(() => window.__box3d?.ready === true, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const canvas = page.locator("canvas").first();
await canvas.waitFor({ timeout: 10000 });
const box = await canvas.boundingBox();
if (!box) throw new Error("no canvas");

await page.screenshot({ path: "/workspace/screenshots/fx-idle.png" });

// Mid-drag screenshot of the 2D trail
const x0 = box.x + box.width * 0.32;
const y0 = box.y + box.height * 0.42;
const x1 = box.x + box.width * 0.68;
const y1 = box.y + box.height * 0.58;
await page.mouse.move(x0, y0);
await page.mouse.down();
await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 12 });
await page.screenshot({ path: "/workspace/screenshots/fx-trail.png" });
await page.mouse.move(x1, y1, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(180);
await page.screenshot({ path: "/workspace/screenshots/fx-slash.png" });

await page.waitForTimeout(500);
const afterCut = await page.evaluate(() => ({
  hud: document.body.innerText.match(/\d+\s+cuts[\s\S]{0,40}/)?.[0] ?? "",
  box3d: window.__box3d,
  glue: window.__glue,
  gpu: window.__gpuFx,
}));

await page.getByRole("button", { name: "Solid and wire" }).click();
await page.waitForTimeout(200);
await page.screenshot({ path: "/workspace/screenshots/fx-both.png" });

await page.getByLabel("Object").selectOption("table");
await page.waitForFunction(() => window.__box3d?.ready === true, { timeout: 10000 }).catch(() => {});
await page.waitForTimeout(800);

// Many table cuts to isolate an apron/rail
const tableCuts = [
  [0.5, 0.38, 0.72, 0.4],
  [0.38, 0.48, 0.4, 0.7],
  [0.62, 0.48, 0.64, 0.7],
  [0.42, 0.52, 0.6, 0.54],
  [0.35, 0.44, 0.7, 0.46],
];
for (const [ax, ay, bx, by] of tableCuts) {
  await page.mouse.move(box.x + box.width * ax, box.y + box.height * ay);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * bx, box.y + box.height * by, { steps: 14 });
  await page.mouse.up();
  await page.waitForTimeout(220);
}
await page.waitForTimeout(900);
await page.screenshot({ path: "/workspace/screenshots/fx-table.png" });

const tableState = await page.evaluate(() => ({
  hud: document.body.innerText.match(/\d+\s+cuts[\s\S]{0,60}/)?.[0] ?? "",
  glue: window.__glue,
  box3d: window.__box3d,
}));

const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
);

console.log(JSON.stringify({ afterCut, tableState, errors, overflow }, null, 2));
await browser.close();
if (errors.length) process.exit(2);
