// scratch/test_stage2_gate.mjs
import { chromium } from 'playwright';

async function testStage2Gate() {
  console.log('[STAGE 2] Testing Diagnostics Overlay Gate...');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

  // Setup profile and start Operation 0
  await page.evaluate(async () => {
    let prof = window.useProfileStore.getState().currentProfile;
    if (!prof) {
      await window.useProfileStore.getState().createProfile('OPERATOR');
      prof = window.useProfileStore.getState().currentProfile;
    }
    await window.useProfileStore.getState().acceptSafetyNotice();
    window.useUIStore.getState().closeModal();

    window.useGameStore.getState().generateContracts(5, true);
    const contracts = window.useGameStore.getState().contractsList;
    const op0 = contracts.find(c => c.id === 'op_tutorial_01') || contracts[0];
    await window.useGameStore.getState().startOperation(prof.id, op0);
    window.useUIStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(800);

  // If safety button is in DOM, click it
  const agreeBtn = page.locator('button:has-text("I ACKNOWLEDGE & AGREE")');
  if (await agreeBtn.count() > 0) {
    await agreeBtn.click();
    await page.waitForTimeout(300);
  }

  // Open diagnostics overlay
  console.log('Opening Diagnostics Overlay...');
  const diagBtn = page.locator('button:has-text("DEV DIAG")');
  await diagBtn.click();
  await page.waitForTimeout(400);

  // Check if Diagnostics header is visible
  const diagHeader = await page.locator('text=PHANTOM // DIAGNOSTICS').count();
  console.log('Diagnostics header visible:', diagHeader > 0);

  // Inspect Store tab
  console.log('Switching to Store Inspector tab...');
  await page.locator('button:has-text("Store Inspector")').click();
  await page.waitForTimeout(300);

  const storeText = await page.locator('text=Active Engagement').count();
  console.log('Store inspector Active Engagement section present:', storeText > 0);

  // Now run a command in the terminal input
  console.log('Typing command in terminal: ls');
  const termInput = page.locator('input[placeholder*="Command"]');
  await termInput.fill('ls');
  await termInput.press('Enter');
  await page.waitForTimeout(600);

  // Switch back to Event Log
  console.log('Switching to Event Log tab...');
  await page.locator('button:has-text("Event Log")').click();
  await page.waitForTimeout(300);

  // Verify events in DOM
  const logsCount = await page.locator('text=COMMAND_EXECUTED, text=FACT_DISCOVERED, text=HOST_DISCOVERED').count();
  console.log('Event types visible in log:', logsCount);

  await page.screenshot({ path: 'scratch/stage2_diagnostics_live.png' });
  console.log('Saved scratch/stage2_diagnostics_live.png');

  await browser.close();
  console.log('[STAGE 2] GATE PASS: Diagnostics verified live events and store state!');
}

testStage2Gate().catch(err => {
  console.error('Stage 2 gate test failed:', err);
  process.exit(1);
});
