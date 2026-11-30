import { chromium } from 'playwright';

async function checkDock() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

  const state = await page.evaluate(async () => {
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
      activeOp: !!window.useGameStore.getState().activeOperation,
      hosts: window.useGameStore.getState().activeOperation?.hosts,
      screen: window.useUIStore.getState().currentScreen
    };
  });

  console.log('State:', state);
  await page.waitForTimeout(1000);

  // Check tab titles in dockview
  const tabs = await page.locator('.dockview-tab .dockview-tab-title, .dockview-tab span').allTextContents();
  console.log('Dock tabs:', tabs);

  // Check if graph tab exists
  const graphTab = page.locator('text=Topology Graph').first();
  const graphTabExists = await graphTab.count();
  console.log('Graph tab exists count:', graphTabExists);

  if (graphTabExists > 0) {
    console.log('Clicking Topology Graph tab...');
    await graphTab.click();
    await page.waitForTimeout(1000);
    const flowNodes = await page.locator('.react-flow__node').count();
    console.log('ReactFlow nodes after selecting Graph tab:', flowNodes);
    await page.screenshot({ path: 'scratch/graph_tab_clicked.png' });
  }

  // Check Compass / Next Ideas
  const nextIdeasText = await page.locator('[data-testid="next-ideas"], .next-ideas, text=Next Ideas').allTextContents();
  console.log('Next Ideas elements:', nextIdeasText);

  const buttons = await page.locator('button').allTextContents();
  console.log('All buttons on screen:', buttons.filter(b => b.trim().length > 0));

  await browser.close();
}

checkDock().catch(console.error);
