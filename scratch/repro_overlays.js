const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 2576, height: 688 } });
  const page = await context.newPage();
  
  await page.goto('http://localhost:4173');
  await page.waitForTimeout(500);

  // Click INITIALIZE OPERATOR or RESUME
  const initBtn = page.locator('button:has-text("INITIALIZE OPERATOR"), button:has-text("RESUME AS")').first();
  if (await initBtn.isVisible()) {
    await initBtn.click();
    await page.waitForTimeout(400);
  }

  // Type handle in dossier modal if open
  const handleInput = page.locator('input[type="text"]').first();
  if (await handleInput.isVisible()) {
    await handleInput.fill('Specter');
    await page.waitForTimeout(200);
    const deployProfileBtn = page.locator('button:has-text("DEPLOY OPERATOR"), button:has-text("INITIALIZE OPERATOR"), button:has-text("CREATE")').first();
    if (await deployProfileBtn.isVisible()) {
      await deployProfileBtn.click();
      await page.waitForTimeout(800);
    }
  }

  // Look for contract deploy button
  const deployOpBtn = page.locator('button:has-text("DEPLOY OPERATION"), button:has-text("ACCEPT")').first();
  if (await deployOpBtn.isVisible()) {
    await deployOpBtn.click();
    await page.waitForTimeout(1000);
  }

  // Click Recon preset button in top bar if present
  const reconBtn = page.locator('button:has-text("Network")').first();
  if (await reconBtn.isVisible()) {
    await reconBtn.click();
    await page.waitForTimeout(600);
  }

  // Click a host node to open NodeDetailInspector
  const node = page.locator('.react-flow__node').first();
  if (await node.isVisible()) {
    await node.click();
    await page.waitForTimeout(500);
  }

  await page.screenshot({ path: 'screenshots/repro_2576x688_network_centric.png' });
  console.log('Network Centric captured at 2576x688');
  await browser.close();
})();
