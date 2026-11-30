const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  
  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err));

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'screenshots/01_landing.png' });

  // Check buttons
  const buttons = await page.$$eval('button', els => els.map(e => e.innerText.trim()));
  console.log('Buttons on landing:', buttons);

  // Click Initialize Operator or Select Profile
  const enterBtn = await page.$('button');
  for (const b of await page.$$('button')) {
    const text = await b.innerText();
    if (text.includes('INITIALIZE') || text.includes('ENTER') || text.includes('START') || text.includes('OPERATOR')) {
      console.log('Clicking button:', text);
      await b.click();
      break;
    }
  }

  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'screenshots/02_after_click.png' });

  // If there's an input for profile handle
  const input = await page.$('input');
  if (input) {
    console.log('Found input, typing test operator...');
    await input.fill('Ghost_Zero');
    const submitBtn = await page.$('button[type="submit"], button:has-text("CREATE"), button:has-text("CONFIRM")');
    if (submitBtn) {
      await submitBtn.click();
      await page.waitForTimeout(1000);
    }
  }

  await page.screenshot({ path: 'screenshots/03_profile.png' });

  // Check if we can navigate to hub or workspace
  await page.evaluate(() => {
    window.location.pathname = '/workspace';
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'screenshots/04_workspace.png' });

  console.log('Final URL:', page.url());
  await browser.close();
})();
