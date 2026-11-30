import { chromium } from 'playwright';

async function inspectUI() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', msg => console.log('[BROWSER]', msg.type(), msg.text()));

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

  // Setup profile and start Operation 0
  await page.evaluate(async () => {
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
  });

  // Dismiss any primer / rules modal
  try {
    const agreeBtn = page.locator('button:has-text("I ACKNOWLEDGE & AGREE")');
    if (await agreeBtn.isVisible({ timeout: 1000 })) {
      await agreeBtn.click();
      await page.waitForTimeout(400);
    }
  } catch (e) {}

  try {
    const closePrimer = page.locator('button:has-text("ACKNOWLEDGE")');
    if (await closePrimer.isVisible({ timeout: 1000 })) {
      await closePrimer.click();
      await page.waitForTimeout(400);
    }
  } catch (e) {}

  // Take screenshot of workspace
  await page.screenshot({ path: 'scratch/workspace_initial.png' });
  console.log('Saved scratch/workspace_initial.png');

  // Check what nodes exist in DOM for ReactFlow
  const flowNodesCount = await page.locator('.react-flow__node').count();
  console.log('ReactFlow nodes count in DOM:', flowNodesCount);
  if (flowNodesCount > 0) {
    const box = await page.locator('.react-flow__node').first().boundingBox();
    console.log('First node bounding box:', box);
  }

  // Check idea buttons
  const ideaButtons = await page.locator('button:has(code:has-text("ls"))').all();
  console.log('Idea buttons with code count:', ideaButtons.length);
  if (ideaButtons.length > 0) {
    console.log('Clicking first Idea button (ls)...');
    await ideaButtons[0].click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'scratch/after_idea_click.png' });
    console.log('Saved scratch/after_idea_click.png');
  }

  // Check terminal output lines count
  const termLines = await page.locator('.terminal-output, [class*="terminal"] p').allInnerTexts();
  console.log('Terminal text lines:', termLines);

  await browser.close();
}

inspectUI().catch(err => {
  console.error('Inspect failed:', err);
  process.exit(1);
});
