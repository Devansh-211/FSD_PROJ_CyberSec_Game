import { chromium } from 'playwright';

async function debugScreen() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  page.on('console', msg => console.log('[LOG]', msg.type(), msg.text()));
  page.on('pageerror', err => console.error('[PAGEERROR]', err));

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

  const res = await page.evaluate(async () => {
    let prof = window.useProfileStore.getState().currentProfile;
    if (!prof) {
      await window.useProfileStore.getState().createProfile('OPERATOR');
      prof = window.useProfileStore.getState().currentProfile;
    }
    window.useGameStore.getState().generateContracts(5, true);
    const contracts = window.useGameStore.getState().contractsList;
    const op0 = contracts.find(c => c.id === 'op_tutorial_01') || contracts[0];
    await window.useGameStore.getState().startOperation(prof.id, op0);
    window.useUIStore.getState().setScreen('workspace');

    return {
      buttons: Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim()),
      devDiagExists: Array.from(document.querySelectorAll('button')).some(b => b.textContent?.includes('DEV DIAG'))
    };
  });

  console.log('Page state:', res);
  await page.screenshot({ path: 'scratch/debug_screen.png' });
  await browser.close();
}

debugScreen().catch(console.error);
