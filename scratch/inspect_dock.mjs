// scratch/inspect_dock.mjs
import { chromium } from 'playwright';

async function run() {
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
      const list = window.useProfileStore.getState().profilesList || [];
      if (list.length > 0) {
        await window.useProfileStore.getState().selectProfile(list[0].id);
        currentProf = window.useProfileStore.getState().currentProfile;
      } else {
        const p = await window.useProfileStore.getState().createProfile('SPECTER');
        currentProf = p;
      }
    }
    await window.useProfileStore.getState().acceptSafetyNotice();
    window.useUIStore.getState().closeModal();

    const gStore = window.useGameStore.getState();
    gStore.generateContracts(10, true);
    const contracts = window.useGameStore.getState().contractsList;
    const contract = contracts.find(c => c.difficulty >= 2) || contracts[0];
    await gStore.startOperation(currentProf.id, contract);
    window.useUIStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(1000);

  // Inspect DOM elements in dockview
  // Inspect console errors and dockview panels
  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  await page.waitForTimeout(1000);

  const info = await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('.dv-tab')).map(el => el.textContent?.trim());
    return { tabs };
  });

  console.log('Dock tabs:', JSON.stringify(info, null, 2));
  await browser.close();
}

run();
