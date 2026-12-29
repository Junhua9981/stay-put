import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const auto = readFileSync('dist/auto.js', 'utf8');
const LONG = '<div style="height:3000px">long</div>';
const html = (body, { css = 'html,body{margin:0;height:100%;overflow:hidden}', attrs = '', script = true } = {}) =>
  `<!doctype html><meta name="viewport" content="width=device-width"><style>${css}</style>${script ? `<script ${attrs}>${auto}</script>` : ''}<body>${body}`;

async function open(page, content) {
  const logs = [];
  page.on('console', m => logs.push(m.text()));
  page.on('pageerror', e => logs.push('ERROR ' + e.message));
  await page.route('http://game.test/', r => r.fulfill({ contentType: 'text/html', body: content }));
  await page.goto('http://game.test/');
  await page.waitForTimeout(100);
  const cdp = await page.context().newCDPSession(page);
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  const drag = async (x, y, dx, dy) => {
    await send('touchStart', x, y);
    for (let i = 1; i <= 8; i++) { await send('touchMove', x + dx * i / 8, y + dy * i / 8); await page.waitForTimeout(8); }
    await send('touchEnd');
  };
  return { logs, drag, y: () => page.evaluate(() => scrollY) };
}
const GAME = '<canvas id="game" style="display:block;width:100%;height:100%"></canvas>';

test('rests off the top and survives 50 downward drags', async ({ page }) => {
  const { drag, y, logs } = await open(page, html(GAME));
  for (let i = 0; i < 50; i++) { await drag(150, 100, 0, 200); expect(await y()).toBeGreaterThan(0); }
  expect(logs).toEqual([]);
});

test('without the library the page sits at the top', async ({ page }) => {
  const { y } = await open(page, html(GAME, { script: false }));
  expect(await y()).toBe(0);
});

for (const [name, css] of Object.entries({
  'plain page': 'body{margin:0}',
  'fixed body': 'html,body{margin:0;height:100%;overflow:hidden}body{position:fixed;inset:0}',
  '100vh and smooth scrolling': 'html{scroll-behavior:smooth}body{margin:0;height:100vh;overflow:hidden}',
})) test('works with layout: ' + name, async ({ page }) => {
  const { drag, y } = await open(page, html(GAME.replace('height:100%', 'height:300px'), { css }));
  expect(await y()).toBeGreaterThan(0);
  await drag(150, 100, 0, 150);
  expect(await y()).toBeGreaterThan(0);
});

test('returns to 1px after something scrolls to the top or the screen resizes', async ({ page }) => {
  const { y } = await open(page, html(GAME));
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(y).toBeGreaterThan(0);
  await page.setViewportSize({ width: 653, height: 392 });
  await expect.poll(y).toBeGreaterThan(0);
});

test('a tap right after a swipe still clicks', async ({ page }) => {
  const { drag } = await open(page, html(GAME));
  await page.evaluate(() => { window.n = 0; document.querySelector('#game').onclick = () => n++; });
  for (let i = 0; i < 10; i++) { await drag(150, 200, 0, 144); await page.waitForTimeout(60); await page.touchscreen.tap(150, 250); await page.waitForTimeout(350); }
  expect(await page.evaluate(() => n)).toBe(10);
});

test('inner lists scroll both ways, and a drag at their top does not leak', async ({ page }) => {
  const { drag, y } = await open(page, html(`<div id="v" style="height:200px;overflow:auto">${LONG}</div><div id="h" style="width:300px;overflow:auto"><div style="width:2000px;height:80px"></div></div>`));
  const at = (id, p) => page.evaluate(([i, k]) => document.getElementById(i)[k], [id, p]);
  await drag(150, 180, 0, -120); await page.waitForTimeout(600);
  expect(await at('v', 'scrollTop')).toBeGreaterThan(50);
  await page.evaluate(() => { document.getElementById('v').scrollTop = 0; });
  await drag(150, 50, 0, 120);
  expect(await y()).toBeGreaterThan(0);
  await drag(250, 240, -150, 0); await page.waitForTimeout(600);
  expect(await at('h', 'scrollLeft')).toBeGreaterThan(50);
});

test('a scrolling page keeps scrolling, but never rests at the top', async ({ page }) => {
  const { drag, y } = await open(page, html(LONG, { css: 'body{margin:0}' }));
  await drag(150, 500, 0, -300); await page.waitForTimeout(800);
  expect(await y()).toBeGreaterThan(100);
  for (let i = 0; i < 6; i++) { await drag(150, 100, 0, 400); await page.waitForTimeout(500); }
  const end = await y(); expect(end).toBeGreaterThan(0); expect(end).toBeLessThan(3);
});

test('surface limits blocking to one element', async ({ page }) => {
  const { drag, y } = await open(page, html(`<div id="game" style="height:200px">game</div>${LONG}`, { css: 'body{margin:0}', attrs: 'data-surface="#game"' }));
  const before = await y();
  await drag(150, 180, 0, -150); await page.waitForTimeout(500);
  expect(await y()).toBe(before);
  await drag(150, 500, 0, -250); await page.waitForTimeout(500);
  expect(await y()).toBeGreaterThan(100);
});

test('range inputs still slide', async ({ page }) => {
  const { drag } = await open(page, html('<input type="range" value="0" style="width:300px;height:40px;margin:0">'));
  await drag(15, 20, 200, 0);
  expect(await page.evaluate(() => +document.querySelector('input').value)).toBeGreaterThan(30);
});

test('release removes the style and listeners', async ({ page }) => {
  const { y } = await open(page, html(GAME));
  await page.evaluate(() => stayPutGuard.release());
  await expect.poll(y).toBe(0);
  expect(await page.evaluate(() => document.querySelectorAll('style').length)).toBe(1);
});

test('debug warns when the protection is not in effect', async ({ page }) => {
  const { logs } = await open(page, html(GAME, { css: 'html{max-height:100%;position:fixed;inset:0;display:none}', attrs: 'data-debug' }));
  await expect.poll(() => logs.join()).toContain('Not protected');
});

test('does nothing on a mouse device, and imports on a server', async ({ browser }) => {
  const page = await (await browser.newContext({ isMobile: false, hasTouch: false })).newPage();
  const { y } = await open(page, html(GAME));
  expect(await y()).toBe(0);
  expect((await import('../dist/index.js')).stayPut().check()).toBe(true);
});
