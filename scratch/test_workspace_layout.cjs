const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err));

  await page.goto('http://localhost:3000');
  await page.waitForTimeout(1000);

  // Initialize a profile and start an operation programmatically in browser memory
  await page.evaluate(async () => {
    // 1. Create profile if none
    const profileStore = window.__PROFILE_STORE__ || (await import('/src/store/profileStore.ts')).useProfileStore;
    const gameStore = window.__GAME_STORE__ || (await import('/src/store/gameStore.ts')).useGameStore;
    const uiStore = window.__UI_STORE__ || (await import('/src/store/uiStore.ts')).useUIStore;

    let p = profileStore.getState().currentProfile;
    if (!p) {
      p = await profileStore.getState().createProfile('GhostBit');
    }

    gameStore.getState().generateContracts(100);
    const contract = gameStore.getState().contractsList[0];
    await gameStore.getState().startOperation(p.id, contract);
    uiStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'screenshots/workspace_active_op.png' });

  // Get layout dimensions of panels
  const panelBoxes = await page.$$eval('.dockview-panel, .dockview-group-panel', els =>
    els.map(el => ({
      class: el.className,
      rect: el.getBoundingClientRect(),
      text: el.innerText.substring(0, 30).replace(/\n/g, ' ')
    }))
  );
  console.log('Panel boxes:', JSON.stringify(panelBoxes, null, 2));

  // Check if any error boundary is showing
  const errorText = await page.$$eval('[class*="error"], h1, h2', els => els.map(e => e.innerText));
  console.log('Error or heading elements:', errorText);

  await browser.close();
})();
