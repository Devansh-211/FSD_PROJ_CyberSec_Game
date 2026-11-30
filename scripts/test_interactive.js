// scripts/test_interactive.js
import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.log('CONSOLE_ERR:', msg.text());
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    console.log('PAGE_ERR:', err.message);
    errors.push(err.message);
  });

  console.log('1. Testing Profiles & Guest Sandbox...');
  await page.goto('http://localhost:3000/profiles');
  await page.waitForTimeout(1000);
  const guestBtn = page.locator('button:has-text("1-CLICK GUEST SANDBOX")');
  if (await guestBtn.isVisible()) {
    await guestBtn.click();
    await page.waitForTimeout(1000);
  }

  // Dismiss Safety notice if appears
  const ackBtn = page.locator('button:has-text("ACKNOWLEDGE")');
  if (await ackBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await ackBtn.click();
    await page.waitForTimeout(500);
  }

  console.log('2. Testing Hub Mission category tabs...');
  await page.goto('http://localhost:3000/hub');
  await page.waitForTimeout(1000);
  const tabs = ['MUNICIPAL PACK', 'BLUE DEFENSE', 'FUNDAMENTALS DOJO', 'ALL'];
  for (const t of tabs) {
    const tabBtn = page.locator(`button:has-text("${t}")`).first();
    if (await tabBtn.isVisible()) {
      await tabBtn.click();
      await page.waitForTimeout(400);
    }
  }

  console.log('3. Testing Bazaar & Skill Tree view modes...');
  await page.goto('http://localhost:3000/hub/bazaar');
  await page.waitForTimeout(1000);
  const skillTab = page.locator('button:has-text("SKILL TREE")').first();
  if (await skillTab.isVisible()) {
    await skillTab.click();
    await page.waitForTimeout(500);
    const cardGridBtn = page.locator('button:has-text("CARD GRID")');
    if (await cardGridBtn.isVisible()) {
      await cardGridBtn.click();
      await page.waitForTimeout(400);
    }
    const treeGraphBtn = page.locator('button:has-text("TREE GRAPH")');
    if (await treeGraphBtn.isVisible()) {
      await treeGraphBtn.click();
      await page.waitForTimeout(400);
    }
  }

  console.log('4. Testing Training Dojo terminal execution...');
  await page.goto('http://localhost:3000/hub/dojo');
  await page.waitForTimeout(1000);
  const input = page.locator('input[placeholder*="Type"]');
  if (await input.isVisible()) {
    await input.fill('grep -i password config.env');
    await input.press('Enter');
    await page.waitForTimeout(500);
  }

  console.log('5. Testing Blue Lab Defense...');
  await page.goto('http://localhost:3000/defense');
  await page.waitForTimeout(1000);
  const harborviewScenarioBtn = page.locator('button:has-text("HARBORVIEW")');
  if (await harborviewScenarioBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
    await harborviewScenarioBtn.click();
    await page.waitForTimeout(800);
  }

  console.log('INTERACTIVE TESTS FINISHED. Total errors:', errors.length);
  await browser.close();
  if (errors.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FAILED]', err);
  process.exit(1);
});
