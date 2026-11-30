const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  
  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err));

  await page.goto('http://localhost:3000/profiles');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'screenshots/profiles_page.png' });

  // Create or select profile
  const profileCards = await page.$$('[title*="profile"], button:has-text("CREATE"), button:has-text("SELECT")');
  console.log('Profile buttons count:', profileCards.length);

  // Click create profile button
  const newProfileBtn = await page.$('button:has-text("CREATE DOSSIER"), button:has-text("NEW PROFILE"), button:has-text("INITIALIZE")');
  if (newProfileBtn) {
    await newProfileBtn.click();
    await page.waitForTimeout(500);
    const input = await page.$('input[placeholder*="handle"], input[type="text"]');
    if (input) {
      await input.fill('GhostOperator');
      const submit = await page.$('button:has-text("CONFIRM"), button:has-text("CREATE"), button[type="submit"]');
      if (submit) await submit.click();
      await page.waitForTimeout(1000);
    }
  }

  // Go to Hub
  await page.goto('http://localhost:3000/hub');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'screenshots/hub_page.png' });

  // Start contract
  const deployBtn = await page.$('button:has-text("DEPLOY"), button:has-text("LAUNCH"), button:has-text("START")');
  if (deployBtn) {
    console.log('Clicking Deploy...');
    await deployBtn.click();
    await page.waitForTimeout(2000);
  }

  await page.screenshot({ path: 'screenshots/workspace_actual.png' });
  console.log('Workspace URL:', page.url());

  // Check what panels are rendered
  const panels = await page.$$eval('.dockview-panel, [class*="dockview"]', els => els.map(e => ({ class: e.className, text: e.innerText.substring(0, 50) })));
  console.log('Dockview panels rendered count:', panels.length);

  // Check any text or elements on the page
  const bodyText = await page.$eval('body', el => el.innerText);
  console.log('Body text sample:\n', bodyText.substring(0, 500));

  await browser.close();
})();
