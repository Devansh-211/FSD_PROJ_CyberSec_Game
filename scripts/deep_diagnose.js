// scripts/deep_diagnose.js
import { chromium } from 'playwright';
import path from 'path';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    console.log('[CONSOLE]', msg.type(), msg.text());
  });

  page.on('pageerror', (err) => {
    console.error('[CRASH]', err.message);
  });

  console.log('1. Loading root...');
  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'screenshots/diag_01_root.png' });

  console.log('2. Clicking Guest Sandbox if present...');
  const guestBtn = page.locator('button:has-text("1-CLICK GUEST SANDBOX")');
  if (await guestBtn.isVisible()) {
    await guestBtn.click();
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: 'screenshots/diag_02_after_guest.png' });

  // Acknowledge safety notice if present
  const ackBtn = page.locator('button:has-text("ACKNOWLEDGE")');
  if (await ackBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
    console.log('Found safety notice modal, acknowledging...');
    await ackBtn.click();
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: 'screenshots/diag_03_hub_main.png' });

  // Look for Deploy button on Hub
  const buttons = await page.locator('button').allInnerTexts();
  console.log('All buttons on Hub screen:', buttons);

  // Check what screen is currently rendered
  const currentScreenState = await page.evaluate(() => {
    return {
      uiStoreScreen: window.useUIStore?.getState().currentScreen,
      profile: window.useProfileStore?.getState().currentProfile?.handle,
      activeOperation: window.useGameStore?.getState().activeOperation?.title,
      contractsCount: window.useGameStore?.getState().contractsList.length,
    };
  });
  console.log('Current store states:', currentScreenState);

  // Try clicking a mission and clicking its deploy button
  const missionItems = page.locator('div[class*="cursor-pointer"]');
  console.log('Mission items count:', await missionItems.count());
  if (await missionItems.count() > 0) {
    await missionItems.first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'screenshots/diag_04_mission_selected.png' });
    const buttonsAfterSelect = await page.locator('button').allInnerTexts();
    console.log('Buttons after mission select:', buttonsAfterSelect);
  }

  await browser.close();
}

main().catch(console.error);
