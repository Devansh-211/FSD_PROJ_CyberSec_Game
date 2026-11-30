import { chromium } from 'playwright';

async function testViewport(width, height) {
  console.log(`\n=== AUDITING VIEWPORT ${width}x${height} ===`);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();

  await page.goto('http://localhost:3000');
  await page.waitForTimeout(600);

  // Setup profile and game state directly via stores
  await page.evaluate(async () => {
    const profStore = window.useProfileStore.getState();
    await profStore.loadAllProfiles();
    let currentProf = window.useProfileStore.getState().currentProfile;
    if (!currentProf) {
      const p = await window.useProfileStore.getState().createProfile('SPECTER');
      currentProf = p;
    }
    if (window.useProfileStore.getState().acceptSafetyNotice) {
      await window.useProfileStore.getState().acceptSafetyNotice();
    }
    window.useUIStore.getState().closeModal();

    const gStore = window.useGameStore.getState();
    gStore.generateContracts(10, true);
    const contracts = window.useGameStore.getState().contractsList;
    const contract = contracts.find(c => c.difficulty >= 2) || contracts[0];
    await gStore.startOperation(currentProf.id, contract);
    window.useUIStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(1000);

  // Switch to Network centric preset to test the 2576x688 layout where graph is above terminal & evidence
  const reconBtn = page.locator('button:has-text("Network")').first();
  if (await reconBtn.isVisible()) {
    await reconBtn.click();
    await page.waitForTimeout(600);
  }

  // Click on a node in the graph to open NodeDetailInspector
  const node = page.locator('.react-flow__node').first();
  if (await node.isVisible()) {
    await node.click({ force: true });
    await page.waitForTimeout(500);
  }

  // Measure dockview groups and check if any collapsed to header-only
  const dockGroups = await page.evaluate(() => {
    const groups = Array.from(document.querySelectorAll('.dv-groupview')).map((g, idx) => {
      const rect = g.getBoundingClientRect();
      const tabs = Array.from(g.querySelectorAll('.dv-tab')).map(t => t.textContent?.trim());
      const body = g.querySelector('.dv-content-container');
      const bodyRect = body ? body.getBoundingClientRect() : null;
      return {
        idx,
        tabs,
        totalHeight: rect.height,
        bodyHeight: bodyRect ? bodyRect.height : 0,
        isHeaderOnly: (bodyRect ? bodyRect.height : 0) < 40
      };
    });
    return groups;
  });

  console.log('Dock Groups:', JSON.stringify(dockGroups, null, 2));

  // Check Node Detail Inspector bounds
  const inspectorCheck = await page.evaluate(() => {
    const el = document.querySelector('.w-80.bg-\\[\\#0B0E14\\], [data-panel-id="inspector"]');
    if (!el) {
      // Find by text "Host Details" or similar
      const allDivs = Array.from(document.querySelectorAll('div'));
      const header = allDivs.find(d => d.textContent?.includes('Host Details') || d.textContent?.includes('SYSTEM OVERVIEW') || d.textContent?.includes('LISTENING PORTS'));
      return { found: !!header, tag: header?.tagName };
    }
    const rect = el.getBoundingClientRect();
    const isClippedByViewport = rect.bottom > window.innerHeight;
    return {
      found: true,
      rect: { top: rect.top, bottom: rect.bottom, height: rect.height, clientHeight: el.clientHeight, scrollHeight: el.scrollHeight },
      isClippedByViewport,
      canScroll: el.scrollHeight > el.clientHeight
    };
  });

  console.log('Inspector Info:', JSON.stringify(inspectorCheck, null, 2));

  await page.screenshot({ path: `screenshots/audit_${width}x${height}.png` });
  await browser.close();
}

async function main() {
  await testViewport(1024, 600);
  await testViewport(1280, 720);
  await testViewport(1440, 900);
  await testViewport(2576, 688);
}

main().catch(console.error);
