const assert = require('node:assert/strict');
const puppeteer = require('puppeteer');
const widths = [320, 360, 375, 390, 414, 430, 768, 844, 1024, 1280, 1440];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox'] });
  let checks = 0;
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.setRequestInterception(true);
    page.on('request', req => new URL(req.url()).hostname.endsWith('supabase.co') ? req.abort() : req.continue());
    await page.goto('http://127.0.0.1:5173/login');
    await page.evaluate(async () => {
      const { MOCK_USERS } = await import('/src/data/mockData.ts');
      sessionStorage.setItem('glasshouse-demo-user', MOCK_USERS.find(u => u.role === 'admin').id);
    });
    await page.goto('http://127.0.0.1:5173/admin/leasing');
    await page.waitForSelector('.lease-workspace h1', { timeout: 20000 }).catch(async e => { throw new Error(`${e.message}\n${errors.join('\n')}\n${await page.$eval('body', b => b.innerText.slice(0, 3000))}`); });
    const press = async (text, root = '.lease-workspace') => {
      const found = await page.evaluate(({ text, root }) => { const b = [...document.querySelectorAll(root + ' button')].find(b => b.textContent.trim() === text && !b.disabled); if (!b) return false; b.click(); return true; }, { text, root });
      assert.ok(found, `Button exists: ${text}`); checks++; await wait(80);
    };
    const field = async (label, value) => {
      const found = await page.evaluate(({ label, value }) => {
        const l = [...document.querySelectorAll('.lease-dialog label')].find(l => l.firstChild?.textContent.trim() === label);
        const input = l?.querySelector('input,textarea'); if (!input) return false;
        const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(input, String(value));
        input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); return true;
      }, { label, value });
      assert.ok(found, `Field exists: ${label}`); await wait(40);
    };
    const layout = async label => {
      const result = await page.evaluate(() => {
        const main = document.querySelector('.app-main');
        const errors = [];
        if (document.documentElement.scrollWidth > innerWidth + 1 || (main && main.scrollWidth > main.clientWidth + 1)) errors.push('horizontal page overflow');
        for (const overlay of document.querySelectorAll('.app-overlay')) {
          if (overlay.parentElement !== document.body) errors.push('overlay not portalled');
          const panel = overlay.querySelector('.lease-dialog');
          if (panel) { const r = panel.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1 || panel.scrollWidth > panel.clientWidth + 1) errors.push(`dialog overflow ${r.width}/${innerWidth}`); }
        }
        return errors;
      });
      assert.deepEqual(result, [], label); checks++;
    };
    for (const section of ['Overview', 'Tenants', 'Billing', 'Collections', 'Leases']) {
      await press(section);
      for (const width of widths) { await page.setViewport({ width, height: 900 }); await wait(50); await layout(`${section} at ${width}px`); }
    }
    await press('Overview');
    const selected = await page.evaluate(() => { const b = document.querySelector('.lease-segment[title]'); b?.click(); return Boolean(b); });
    assert.ok(selected); await wait(100); assert.ok(await page.$('.lease-overview aside .lease-stat')); checks++;
    if (process.env.LEASE_SCREENSHOTS) { await page.screenshot({ path: process.env.LEASE_SCREENSHOTS + '/lease-desktop.png', fullPage: true }); }
    for (const action of ['Record payment', 'New lease', 'Billing and tax settings']) {
      if (action === 'Billing and tax settings') {
        await page.evaluate(() => [...document.querySelectorAll('.lease-workspace button')].find(b => b.textContent.trim() === 'Billing and tax settings').click());
      } else await press(action);
      await page.waitForSelector('.lease-dialog');
      for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 900]]) { await page.setViewport({ width, height }); await wait(80); await layout(`${action} ${width}x${height}`); }
      await page.keyboard.press('Escape'); await wait(60); assert.equal(await page.$('.lease-dialog'), null); checks++;
    }
    await page.setViewport({ width: 1280, height: 900 });
    await press('Record payment');
    await field('Amount received (₦)', 1000); await field('Bank / authorisation reference', 'SMOKE-RECEIPT-001');
    await press('Post receipt', '.lease-dialog');
    await page.waitForFunction(() => !document.querySelector('.lease-dialog'));
    await press('Collections');
    assert.ok(await page.evaluate(() => document.querySelector('.lease-workspace').textContent.includes('SMOKE-RECEIPT-001'))); checks++;
    await press('Tenants');
    await press('Record security');
    await field('Amount received (₦)', 2000); await field('Bank / authorisation reference', 'SMOKE-SECURITY-001');
    await press('Save', '.lease-dialog'); await page.waitForFunction(() => !document.querySelector('.lease-dialog'));
    await press('Apply deposit to arrears');
    await field('Cash deposit to apply (₦)', 500); await field('Bank / authorisation reference', 'SMOKE-AUTHORISATION');
    await page.click('.lease-dialog input[type=checkbox]');
    await press('Apply deposit', '.lease-dialog'); await page.waitForFunction(() => !document.querySelector('.lease-dialog'));
    await press('Request rent');
    const email = await page.$eval('.lease-dialog input[type=email]', el => el.value);
    if (!email) await field('To', 'accounts@example.test');
    for (const width of [320, 390, 844, 1280]) { await page.setViewport({ width, height: 844 }); await wait(60); await layout(`notice at ${width}px`); }
    await press('Save notice for delivery', '.lease-dialog');
    await page.waitForFunction(() => document.querySelector('#lease-dialog-title')?.textContent === 'Saved notice');
    assert.ok(await page.$('.lease-paper')); assert.ok(await page.$('a[href^="mailto:"]')); checks++;
    await page.emulateMediaType('print');
    assert.ok(await page.$eval('.lease-paper', el => getComputedStyle(el).display !== 'none')); checks++;
    await page.emulateMediaType('screen'); await page.keyboard.press('Escape');
    await press('Leases'); await press('Log prospect');
    await field('Prospect name', 'Smoke prospect'); await field('Notes', 'Viewed; awaiting offer');
    await press('Save', '.lease-dialog'); await page.waitForFunction(() => !document.querySelector('.lease-dialog'));
    assert.ok(await page.evaluate(() => document.querySelector('.lease-workspace').textContent.includes('Smoke prospect'))); checks++;
    await press('New lease');
    await field('New tenant name', 'Smoke new tenant'); await field('Rent / m² p.a. (₦)', 12000); await field('Service charge / m² p.a. (₦)', 4000);
    await page.click('.lease-dialog input[type=checkbox]');
    await press('Create lease', '.lease-dialog'); await page.waitForFunction(() => !document.querySelector('.lease-dialog'));
    await press('Tenants');
    assert.ok(await page.evaluate(() => { const b = [...document.querySelectorAll('.lease-account-list button')].find(b => b.querySelector('strong')?.textContent.includes('Smoke new tenant')); b?.click(); return Boolean(b); })); checks++; await wait(120);
    await press('End lease'); await page.click('.lease-dialog input[type=checkbox]');
    await press('Yes, end lease', '.lease-dialog'); await page.waitForFunction(() => !document.querySelector('.lease-dialog'));
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.lease-account-header~section .lease-badge')].some(b => b.textContent === 'Ended'))); checks++;
    await page.evaluate(async () => {
      const { MOCK_USERS } = await import('/src/data/mockData.ts');
      sessionStorage.setItem('glasshouse-demo-user', MOCK_USERS.find(u => u.role === 'landlord').id);
    });
    await page.goto('http://127.0.0.1:5173/landlord/leasing');
    await page.waitForSelector('.lease-workspace');
    const forbidden = await page.evaluate(() => [...document.querySelectorAll('.lease-workspace button')].filter(b => ['New lease', 'Record payment', 'Billing and tax settings'].includes(b.textContent.trim())).map(b => b.textContent));
    assert.deepEqual(forbidden, []); checks++;
    assert.deepEqual(errors, [], 'No browser exceptions');
    console.log(`PASS: ${checks} lease workspace checks covering five sections at 11 widths, portal dialogs, receipts, cash security, drawdowns, notice snapshots, prospects, letting, ending and read-only landlord controls. Demo data only; Supabase blocked.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
