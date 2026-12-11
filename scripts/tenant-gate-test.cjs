const puppeteer = require('puppeteer');
const BASE = 'http://localhost:5199';

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--no-sandbox', '--window-size=1440,900'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  async function demoLoginAs(roleLabel) {
    await page.evaluate(() => sessionStorage.removeItem('glasshouse-demo-user')).catch(() => {});
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(b => b.textContent?.trim() === 'Demo Access'), { timeout: 30000 });
    await page.evaluate(() => Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Demo Access')?.click());
    await new Promise(r => setTimeout(r, 300));
    await page.evaluate(label => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.toLowerCase().includes(label.toLowerCase()));
      if (btn) btn.click();
    }, roleLabel);
    await new Promise(r => setTimeout(r, 1500));
  }

  // 1) acme tenant: finance portal disabled → "Portal not enabled"
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('glasshouse-tenant', 'acme'));
  await demoLoginAs('Finance');
  const disabled = await page.evaluate(() => document.body.innerText.includes('Portal not enabled'));
  const disabledText = await page.evaluate(() => document.body.innerText.match(/part of the .* subscription/)?.[0] || 'no match');
  console.log('ACME finance → Portal not enabled:', disabled, '| text:', disabledText);
  await page.screenshot({ path: '/tmp/tenant-disabled.png' });

  // 2) acme tenant: FM enabled → dashboard loads
  await page.evaluate(() => localStorage.setItem('glasshouse-tenant', 'acme'));
  await demoLoginAs('Facility Manager');
  await new Promise(r => setTimeout(r, 1500));
  const fmOk = await page.evaluate(() => !document.body.innerText.includes('Portal not enabled') && window.location.pathname.startsWith('/fm'));
  console.log('ACME facility manager → FM dashboard:', fmOk, await page.evaluate(() => window.location.pathname));

  // 3) default tenant (no override): finance works normally
  await page.evaluate(() => localStorage.removeItem('glasshouse-tenant'));
  await demoLoginAs('Finance');
  const defOk = await page.evaluate(() => window.location.pathname.startsWith('/finance'));
  console.log('DEFAULT finance → /finance:', defOk, await page.evaluate(() => window.location.pathname));

  // 4) ?tenant=acme URL param path (fresh load, no localStorage)
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(`${BASE}/login?tenant=acme`, { waitUntil: 'domcontentloaded' });
  const resolved = await page.evaluate(() => localStorage.getItem('glasshouse-tenant'));
  // resolution happens at module load; check the page resolved to acme by logging a demo user
  await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(b => b.textContent?.trim() === 'Demo Access'), { timeout: 30000 });
  await page.evaluate(() => Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Demo Access')?.click());
  await new Promise(r => setTimeout(r, 300));
  await page.evaluate(() => Array.from(document.querySelectorAll('button')).find(b => b.textContent?.toLowerCase().includes('finance'))?.click());
  await new Promise(r => setTimeout(r, 1500));
  const paramDisabled = await page.evaluate(() => document.body.innerText.includes('Portal not enabled'));
  console.log('?tenant=acme URL param → finance disabled:', paramDisabled);

  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
