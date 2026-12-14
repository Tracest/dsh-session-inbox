// Run only in the disposable Windows CI profile created by windows.yml.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const { RUNNER_TEMP: temp, DSH_HOME: home, DSH_VERSION: version } = process.env;
assert.equal(process.env.GITHUB_ACTIONS, 'true');
assert.equal(home, join(temp, 'inbox-dsh'));
const { chromium } = createRequire(join(temp, 'driver/package.json'))('playwright-core');
const plugin = JSON.parse(readFileSync(join(home, 'profiles/desktop/local-plugins/dsh-session-inbox/package.json'))).version;
const report = { version, plugin, platform: process.platform, arch: process.arch, checks: [], passed: false };
const app = spawn(join(temp, 'desktop/DeepSeek Harness.exe'), [
  '--remote-debugging-port=0', '--lang=zh-CN', '--user-data-dir=' + join(temp, 'inbox-user'),
], { stdio: ['ignore', 'ignore', 'pipe'] });
const endpoint = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(Error('Desktop did not expose its test endpoint')), 45000);
  app.once('error', reject);
  app.once('exit', code => reject(Error('Desktop exited: ' + code)));
  app.stderr.on('data', bytes => {
    const url = bytes.toString().match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\w-]+)/);
    if (url) { clearTimeout(timer); resolve(url[1]); }
  });
});
const browser = await chromium.connectOverCDP(endpoint);
let page;
try {
  for (let attempt = 0; attempt < 120 && !page; attempt++) {
    page = browser.contexts().flatMap(context => context.pages()).find(p => p.url().startsWith('dsh-app://app/'));
    if (!page) await delay(500);
  }
  assert.ok(page, 'Desktop workspace did not open');
  await page.bringToFront();
  await page.locator('.dsi-root').waitFor({ timeout: 45000 });
  const host = await page.evaluate(() => window.__DSH_SESSION_INBOX_HOST__);
  assert.equal(host.version, version);
  assert.equal(host.mode, 'adaptive');
  assert.equal(await page.locator('[data-inbox-fallback]').count(), 0);
  report.checks.push('Desktop loaded the packed plugin and enhanced the native workspace');
  const box = await page.locator('.dsi-root').boundingBox();
  assert.ok(box?.width > 100 && box?.height > 80, 'Workbench cannot be collapsed');
  report.sidebar = box;
  report.checks.push('Workbench has a visible sidebar');
  const search = page.locator('.dsi-search input');
  await search.fill('inbox-win-check', { timeout: 8000 });
  await page.locator('.dsi-search-summary').waitFor();
  await search.fill('');
  await page.locator('.dsi-search-summary').waitFor({ state: 'hidden' });
  report.checks.push('Search and clear');
  await page.locator('.dsi-original-toggle').click();
  await page.locator('.dsi-native-return').click();
  await search.waitFor();
  assert.equal(await page.evaluate(() => window.__DSH_SESSION_INBOX_BRIDGE__.enabled), true);
  assert.equal(await page.locator('[data-inbox-fallback]').count(), 0);
  report.checks.push('Original layout and back to workbench');
  // Both the brand and the dedicated button expose the same accessible name.
  const create = page.locator('button[class*="_newSession"]').and(
    page.getByRole('button', { name: /^(New Session|新建会话)$/i }));
  await create.click({ timeout: 8000 });
  const editor = page.locator('[contenteditable="true"]:visible').first();
  await editor.click({ timeout: 8000 });
  await page.keyboard.insertText('windows-inbox-input-test');
  assert.ok((await editor.innerText()).includes('windows-inbox-input-test'));
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  assert.ok(!(await editor.innerText()).includes('windows-inbox-input-test'));
  assert.equal(await page.locator('[data-inbox-fallback]').count(), 0);
  report.checks.push('New session accepts input and clears the draft without sending');
  report.passed = true;
} finally {
  writeFileSync('windows-desktop.json', JSON.stringify(report, null, 2));
  console.log(report);
  try {
    if (page && !report.passed) {
      console.log('UI state', await page.evaluate(() => ({
        reason: window.__DSH_SESSION_INBOX_BRIDGE__?.reason,
        mode: window.__DSH_SESSION_INBOX_HOST__?.mode,
        buttons: [...document.querySelectorAll('button')].slice(0, 15).map(button => button.ariaLabel || button.innerText.slice(0, 40)),
        editors: [...document.querySelectorAll('textarea,[contenteditable]')].map(el => [el.tagName,el.contentEditable]),
      })));
      // Electron on a hosted Windows desktop may lack a composited surface.
      const session = await page.context().newCDPSession(page);
      const capture = session.send('Page.captureScreenshot', { fromSurface: false, format: 'png' });
      const timeout = new Promise((_, reject) => {
        setTimeout(() => reject(Error('Windows screenshot timed out')), 8000).unref();
      });
      const { data } = await Promise.race([capture, timeout]);
      writeFileSync('windows-desktop.png', Buffer.from(data, 'base64'));
    }
  } catch (error) {
    console.warn('Optional screenshot unavailable', error.message);
  } finally {
    await browser.close();
    if (app.exitCode === null) execFileSync('taskkill', ['/pid', String(app.pid), '/t', '/f']);
  }
}
