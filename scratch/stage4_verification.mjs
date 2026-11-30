// scratch/stage4_verification.mjs
import { chromium } from 'playwright';
import fs from 'fs';

const OUT_DIR = 'C:/Users/gupta/.gemini/antigravity-ide/brain/9ce30ff8-74b1-4edf-ae4b-8d5c62b953a1/screenshots/stage4';
fs.mkdirSync(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 }
];

const PRESET_VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 2560, height: 1440 }
];

const PRESETS = ['Standard', 'Reconnaissance', 'Pivot & Lateral Movement', 'Social Engineering', 'Code Auditor', 'Defender SIEM', 'Focus (Terminal Only)'];

async function runStage4() {
  console.log('[STAGE 4] Starting final verification and comprehensive screenshot run...');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: vp });
    const page = await context.newPage();

    await page.goto('http://localhost:3000/');
    await page.waitForTimeout(600);

    // Initialize profile with unlocked contracts
    await page.evaluate(async () => {
      const profStore = window.useProfileStore.getState();
      await profStore.loadAllProfiles();
      let currentProf = window.useProfileStore.getState().currentProfile;
      if (!currentProf) {
        currentProf = await window.useProfileStore.getState().createProfile('SPECTER');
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

    // Capture Terminal + Compass
    const vpKey = `${vp.width}x${vp.height}`;
    await page.screenshot({ path: `${OUT_DIR}/terminal_compass_${vpKey}.png` });

    console.log(`Captured main workspace at ${vpKey}`);
    await context.close();
  }

  // Preset captures at 1440x900 and 2560x1440
  for (const vp of PRESET_VIEWPORTS) {
    const vpKey = `${vp.width}x${vp.height}`;
    const context = await browser.newContext({ viewport: vp });
    const page = await context.newPage();

    await page.goto('http://localhost:3000/');
    await page.waitForTimeout(600);

    await page.evaluate(async () => {
      const profStore = window.useProfileStore.getState();
      await profStore.loadAllProfiles();
      let currentProf = window.useProfileStore.getState().currentProfile;
      if (!currentProf) {
        currentProf = await window.useProfileStore.getState().createProfile('SPECTER');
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

    await page.waitForTimeout(800);

    for (const presetName of PRESETS) {
      const cleanName = presetName.split(' ')[0].toLowerCase();
      // Click Window menu -> Click preset
      const winBtn = page.locator('button:has-text("WINDOW")').first();
      await winBtn.click();
      await page.waitForTimeout(250);

      const targetPreset = page.locator(`button:has-text("${presetName.split(' ')[0]}")`).first();
      if (await targetPreset.isVisible()) {
        await targetPreset.click();
        await page.waitForTimeout(600);
      } else {
        // Fallback click on quick preset buttons in bar
        const quickBtn = page.locator(`.hidden.lg\\:flex button:has-text("${presetName.split(' ')[0]}")`).first();
        if (await quickBtn.isVisible()) {
          await quickBtn.click();
          await page.waitForTimeout(600);
        }
      }

      await page.screenshot({ path: `${OUT_DIR}/preset_${cleanName}_${vpKey}.png` });
      console.log(`Captured preset ${cleanName} at ${vpKey}`);
    }

    await context.close();
  }

  await browser.close();
  console.log('[STAGE 4] All verification screenshots completed successfully.');
}

runStage4().catch(err => {
  console.error('Stage 4 error:', err);
  process.exit(1);
});
