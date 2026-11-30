import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 2576, height: 688 } });
  const page = await context.newPage();
  
  await page.goto('http://localhost:3000');
  await page.waitForTimeout(600);

  // 1. Click 'SELECT OR CREATE PROFILE' or pick profile
  const selBtn = page.locator('button:has-text("SELECT OR CREATE PROFILE")').first();
  if (await selBtn.isVisible()) {
    await selBtn.click();
    await page.waitForTimeout(500);
  }

  // 2. Click 'NEW OPERATOR' or 'INITIALIZE NEW DOSSIER'
  const newOpBtn = page.getByRole('button', { name: /NEW OPERATOR/i }).or(page.getByText('INITIALIZE NEW DOSSIER')).first();
  if (await newOpBtn.isVisible()) {
    await newOpBtn.click();
    await page.waitForTimeout(400);
  }

  // 3. Fill handle
  const handleInput = page.locator('input[placeholder*="ghost_operator"]').first();
  if (await handleInput.isVisible()) {
    await handleInput.fill('Specter');
    await page.click('button:has-text("CREATE DOSSIER"), button[type="submit"]');
    await page.waitForTimeout(800);
  }

  // 4. Now on Operations Hub! Click 'INITIALIZE ENGAGEMENT'
  const initBtn = page.locator('button:has-text("INITIALIZE ENGAGEMENT")').first();
  if (await initBtn.isVisible()) {
    await initBtn.click();
    await page.waitForTimeout(1000);
  }

  // 5. Dismiss Mental Model Primer if shown
  const primerBtn = page.locator('button:has-text("PROCEED TO WORKSPACE")').first();
  if (await primerBtn.isVisible()) {
    await primerBtn.click();
    await page.waitForTimeout(500);
  }

  // 6. Switch to Network Centric preset: Click 'Network' in the top strip
  const reconBtn = page.locator('button:has-text("Network")').first();
  if (await reconBtn.isVisible()) {
    await reconBtn.click();
    await page.waitForTimeout(800);
  }

  // 7. Click the first host node
  const node = page.locator('.react-flow__node').first();
  if (await node.isVisible()) {
    await node.click({ force: true });
    await page.waitForTimeout(500);
  }

  await page.screenshot({ path: 'screenshots/repro_2576x688_workspace_network_centric.png' });
  console.log('Successfully captured Network Centric workspace at 2576x688');
  await browser.close();
})();
