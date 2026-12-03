// Renders public/glasshouse-mark.svg into the PNG icon set used by the app
// (favicons, apple touch icon, PWA icons, letterhead logo).
// Usage: node scripts/generate-brand-icons.cjs
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const MARK = path.join(PUBLIC, 'glasshouse-mark.svg');
const CHROME_PATH = process.env.CHROME_PATH
  || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const SIZES = [
  { name: 'favicon-32.png', size: 32 },
  { name: 'favicon-64.png', size: 64 },
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'pwa-192.png', size: 192 },
  { name: 'pwa-512.png', size: 512 },
  { name: 'maskable-512.png', size: 512, scale: 0.78 }, // extra safe-area padding for maskable
];

(async () => {
  const svg = fs.readFileSync(MARK, 'utf8');
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  for (const icon of SIZES) {
    const inner = Math.round(icon.size * (icon.scale ?? 1));
    const pad = Math.round((icon.size - inner) / 2);
    await page.setViewport({ width: icon.size, height: icon.size, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html><body style="margin:0;padding:${pad}px;width:${inner}px;height:${inner}px">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    const el = await page.$('svg');
    await el.screenshot({ path: path.join(PUBLIC, icon.name), omitBackground: !icon.scale });
    console.log(`wrote ${icon.name}`);
  }
  // Wide lockup for letterheads / login: mark + wordmark on transparent bg.
  await page.setViewport({ width: 640, height: 168, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><html><body style="margin:0;display:flex;align-items:center;gap:20px;font-family:'Sora','Segoe UI',system-ui,sans-serif">
    <div style="width:132px;height:132px">${svg}</div>
    <div>
      <div style="font-size:56px;font-weight:800;letter-spacing:-0.02em;color:#0B3D2C;line-height:1">Glasshouse</div>
      <div style="font-size:19px;font-weight:600;letter-spacing:.24em;text-transform:uppercase;color:#0E9F6E;margin-top:8px">Works Management</div>
    </div>
  </body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(PUBLIC, 'glasshouse-logo.png'), omitBackground: true });
  console.log('wrote glasshouse-logo.png');
  await browser.close();
})().catch(err => { console.error(err); process.exit(1); });
