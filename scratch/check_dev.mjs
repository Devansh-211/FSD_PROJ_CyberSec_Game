import { chromium } from 'playwright';

async function checkDev() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  page.on('console', msg => console.log('[LOG]', msg.type(), msg.text()));
  page.on('pageerror', err => console.error('[PAGEERROR]', err));

  await page.goto('http://localhost:3000/');
  await page.waitForSelector('#root > *', { timeout: 4000 }).catch(e => console.log('Timeout waiting for root child'));

  const res = await page.evaluate(() => {
    return {
      buttons: Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim()),
      rootHTML: document.getElementById('root')?.innerHTML.slice(0, 300)
    };
  });
  console.log('Result:', res);
  await browser.close();
}

checkDev().catch(console.error);
