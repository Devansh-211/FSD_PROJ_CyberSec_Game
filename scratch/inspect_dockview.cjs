const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:3000');
  await page.waitForTimeout(500);

  await page.evaluate(async () => {
    const profileStore = (await import('/src/store/profileStore.ts')).useProfileStore;
    const gameStore = (await import('/src/store/gameStore.ts')).useGameStore;
    const uiStore = (await import('/src/store/uiStore.ts')).useUIStore;
    let p = profileStore.getState().currentProfile;
    if (!p) p = await profileStore.getState().createProfile('GhostBit');
    gameStore.getState().generateContracts(100);
    const contract = gameStore.getState().contractsList[0];
    await gameStore.getState().startOperation(p.id, contract);
    uiStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(2000);

  const panels = await page.$$eval('[class*="groupview"], [class*="dockview-panel"]', els =>
    els.map(e => ({
      class: e.className,
      rect: { top: e.offsetTop, left: e.offsetLeft, width: e.offsetWidth, height: e.offsetHeight },
      text: e.innerText.substring(0, 100).replace(/\n/g, ' ')
    }))
  );

  console.log('Panels found:', JSON.stringify(panels, null, 2));

  // Also check if any element has scroll height > window height or overflow
  const bodyInfo = await page.evaluate(() => ({
    bodyScrollHeight: document.body.scrollHeight,
    windowInnerHeight: window.innerHeight,
    bodyScrollWidth: document.body.scrollWidth,
    windowInnerWidth: window.innerWidth,
  }));
  console.log('Body info:', bodyInfo);

  await browser.close();
})();
