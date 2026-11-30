import { chromium } from 'playwright';

async function testEventLog() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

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

  await page.waitForTimeout(600);

  // Open Diagnostics
  await page.locator('button:has-text("DEV DIAG")').click();
  await page.waitForTimeout(300);

  // Run command
  const input = page.locator('input[placeholder*="Command"]');
  await input.focus();
  await input.fill('nmap 10.0.1.25');
  await input.press('Enter');
  await page.waitForTimeout(600);

  const eventTypes = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('span.font-bold.text-\\[\\#00E5FF\\]')).map(el => el.textContent);
  });
  console.log('Captured event types:', eventTypes);

  await browser.close();
}

testEventLog().catch(console.error);
