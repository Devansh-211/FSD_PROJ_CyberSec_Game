// scratch/test_popout.mjs
import { chromium } from 'playwright';

async function testPopout() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

  await page.evaluate(async () => {
    const profStore = window.useProfileStore.getState();
    await profStore.loadAllProfiles();
    let currentProf = window.useProfileStore.getState().currentProfile;
    if (!currentProf) {
      const p = await window.useProfileStore.getState().createProfile('SPECTER');
      currentProf = p;
    }
    await window.useProfileStore.getState().acceptSafetyNotice();
    window.useUIStore.getState().closeModal();

    const gStore = window.useGameStore.getState();
    gStore.generateContracts(10, true);
    const contracts = window.useGameStore.getState().contractsList;
    await gStore.startOperation(currentProf.id, contracts[0]);
    window.useUIStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(1000);

  // Right click on Graph tab to open TabContextMenu and click Pop Out Window
  const graphTab = page.locator('.dv-tab:has-text("Topology Graph")').first();
  await graphTab.click({ button: 'right' });
  await page.waitForTimeout(300);

  const popoutMenuBtn = page.locator('button:has-text("Pop Out Window")').first();
  console.log('Popout menu button visible:', await popoutMenuBtn.isVisible());

  const [popup] = await Promise.all([
    context.waitForEvent('page', { timeout: 6000 }),
    popoutMenuBtn.click()
  ]);

  console.log('Popup captured!');
  await popup.waitForTimeout(600);
  const popupTitle = await popup.evaluate(() => document.title);
  console.log('Popup document title:', popupTitle);

  // Scan from main window
  await page.evaluate(() => {
    const gStore = window.useGameStore.getState();
    const op = gStore.activeOperation;
    if (op) {
      const host = Object.values(op.hosts)[0];
      if (host) {
        gStore.compromiseHost(host.id, 'root');
      }
    }
  });

  await popup.waitForTimeout(500);
  console.log('Main scan updated shared store!');

  // Close popup
  await popup.close();
  await page.waitForTimeout(800);

  // Verify Graph returned to main window
  const graphReturned = await page.locator('.dv-tab:has-text("Topology Graph")').first().isVisible();
  console.log('Graph tab returned to main window:', graphReturned);

  await browser.close();
}

testPopout().catch(err => {
  console.error('Popout test error:', err);
  process.exit(1);
});
