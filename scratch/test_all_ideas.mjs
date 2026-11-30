import { chromium } from 'playwright';

async function testAllIdeas() {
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

  await page.waitForTimeout(800);

  // Dismiss any rules / primer modal
  try {
    const agreeBtn = page.locator('button:has-text("I ACKNOWLEDGE & AGREE")');
    if (await agreeBtn.isVisible({ timeout: 500 })) {
      await agreeBtn.click();
      await page.waitForTimeout(300);
    }
  } catch (e) {}

  console.log('Testing 6 successive idea clicks...');

  for (let step = 1; step <= 6; step++) {
    const goalText = await page.locator('.micro-label:has-text("GOAL:")').locator('..').innerText().catch(() => 'no goal');
    console.log(`\n--- STEP ${step} --- Goal:`, goalText.trim());

    // Find idea button with code inside
    const ideaButton = page.locator('div:has-text("NEXT IDEAS:") button:has(code)').first();
    const count = await ideaButton.count();
    if (count === 0) {
      console.log('No idea button with code found!');
      break;
    }

    const cmdText = await ideaButton.locator('code').innerText();
    console.log(`Step ${step}: Clicking idea [${cmdText}]`);
    await ideaButton.click();
    await page.waitForTimeout(600);

    // Check terminal output
    const lastOutput = await page.locator('.terminal-output').last().innerText().catch(() => 'none');
    console.log(`Step ${step} Last terminal line:`, lastOutput.substring(0, 100));
  }

  await page.screenshot({ path: 'scratch/all_ideas_step6.png' });
  console.log('Saved scratch/all_ideas_step6.png');

  await browser.close();
}

testAllIdeas().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
