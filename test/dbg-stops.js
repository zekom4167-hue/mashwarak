'use strict';
const puppeteer = require('puppeteer-core');
const BASE = 'https://zekom4167-hue.github.io/mashwarak/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(browser, hash, geo) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(BASE.replace(/\/$/, ''), ['geolocation']);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR: ' + e.message.slice(0, 140)));
  page.on('console', (m) => { if (m.type() === 'error' || /ride|stop/i.test(m.text())) console.log('CONSOLE: ' + m.text().slice(0, 140)); });
  await page.setViewport({ width: 430, height: 900 });
  await page.setGeolocation(geo);
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('mashwarak.splash', '1'); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(3000);
  return page;
}
async function pickResult(page, text) {
  await page.waitForSelector('.results button[data-lat]', { timeout: 30000 });
  await page.evaluate((t) => {
    const b = Array.from(document.querySelectorAll('.results button[data-lat]')).find((e) => e.textContent.includes(t));
    (b || document.querySelector('.results button[data-lat]')).click();
  }, text);
  await sleep(1200);
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const rider = await boot(browser, '#/home', { latitude: 30.0444, longitude: 31.2357, accuracy: 20 });
    const driver = await boot(browser, '#/drive', { latitude: 30.0550, longitude: 31.2420, accuracy: 12 });
    await driver.evaluate(() => document.querySelector('#onlineSwitch').click());
    await sleep(2500);
    await rider.evaluate(() => { location.hash = '#/ride'; });
    await sleep(2000);
    await rider.evaluate(() => document.querySelector('[data-pick="pickup"]').click()); await pickResult(rider, 'التحرير');
    await rider.evaluate(() => document.querySelector('[data-pick="dropoff"]').click()); await pickResult(rider, 'مدينة نصر');
    await rider.evaluate(() => { const b = document.querySelector('[data-addstop]'); if (b) b.click(); });
    await sleep(1200);
    await pickResult(rider, 'المعادي');
    await rider.waitForFunction(() => !!document.querySelector('#reqBtn'), { timeout: 30000 });
    await rider.evaluate(() => document.querySelector('#reqBtn').click());
    await sleep(9000);
    const r = await rider.evaluate(() => { const s = window.MSW.state(); return { status: (s.ride || {}).status, remoteId: (s.ride || {}).remoteId, stops: ((s.ride || {}).stops || []).length, toast: (document.querySelector('.toast') || {}).textContent }; });
    console.log('RIDER: ' + JSON.stringify(r));
    const d = await driver.evaluate(async () => {
      const s = window.MSW.state();
      const c = window.MSW.remote.client();
      const res = await c.rpc('list_open_rides');
      return { online: s.driver.online, open: (s.openRides || []).length, rpcErr: res.error && res.error.message, rpcRows: (res.data || []).length, accept: !!document.querySelector('#acceptBtn') };
    });
    console.log('DRIVER: ' + JSON.stringify(d));
  } catch (e) { console.log('dbg failed: ' + e.message.slice(0, 150)); }
  finally { await browser.close(); }
})();
