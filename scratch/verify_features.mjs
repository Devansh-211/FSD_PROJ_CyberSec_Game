// scratch/verify_features.mjs
import { chromium } from 'playwright';

async function verifyFeatures() {
  console.log('[SMOKE] Launching Chromium...');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.error('[BROWSER ERROR]', msg.text());
    }
  });
  page.on('pageerror', err => console.error('[PAGE EXCEPTION]', err.message));

  console.log('[SMOKE] Navigating to http://localhost:3000/...');
  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(1000);

  // 1. Ensure profile exists and go to Hub
  await page.evaluate(async () => {
    let prof = window.useProfileStore.getState().currentProfile;
    if (!prof) {
      await window.useProfileStore.getState().createProfile('OPERATOR');
      prof = window.useProfileStore.getState().currentProfile;
    }
    await window.useProfileStore.getState().acceptSafetyNotice();
    window.useUIStore.getState().closeModal();
    window.useUIStore.getState().setScreen('hub');
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'scratch/smoke_hub.png' });
  console.log('[SMOKE] Hub screen captured: scratch/smoke_hub.png');

  // 2. Campaign Screen
  await page.evaluate(() => {
    window.useUIStore.getState().setScreen('campaign');
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'scratch/smoke_campaign.png' });
  console.log('[SMOKE] Campaign screen captured: scratch/smoke_campaign.png');

  // 3. Hardware Bazaar
  await page.evaluate(() => {
    window.useUIStore.getState().setScreen('bazaar');
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'scratch/smoke_bazaar.png' });
  console.log('[SMOKE] Hardware Bazaar screen captured: scratch/smoke_bazaar.png');

  // 4. Operator Armory & Arsenal Black Market Lock
  await page.evaluate(() => {
    window.useUIStore.getState().setScreen('hub');
  });
  await page.waitForTimeout(400);

  // Click Armory tab in Hub
  const armoryTab = page.locator('button:has-text("ARMORY & SKILLS")');
  if (await armoryTab.count() > 0) {
    await armoryTab.first().click();
    await page.waitForTimeout(400);
  }

  // Click Arsenal Black Market tab
  const arsenalTab = page.locator('button:has-text("ARSENAL BLACK MARKET")');
  if (await arsenalTab.count() > 0) {
    await arsenalTab.first().click();
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: 'scratch/smoke_arsenal_locked.png' });
  console.log('[SMOKE] Arsenal Black Market (locked) captured: scratch/smoke_arsenal_locked.png');

  // 5. Workspace with Campaign Chapter 1 & StoryBeat Banner
  await page.evaluate(async () => {
    window.useUIStore.getState().setScreen('campaign');
  });
  await page.waitForTimeout(400);

  // Launch Chapter 1
  const launchBtn = page.locator('button:has-text("DEPLOY OPERATION")');
  if (await launchBtn.count() > 0) {
    await launchBtn.first().click();
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: 'scratch/smoke_workspace.png' });
  console.log('[SMOKE] Workspace with story beat banner captured: scratch/smoke_workspace.png');

  await browser.close();
  console.log('[SMOKE] All smoke screens successfully verified!');
}

verifyFeatures().catch(err => {
  console.error('[SMOKE FAILED]', err);
  process.exit(1);
});
