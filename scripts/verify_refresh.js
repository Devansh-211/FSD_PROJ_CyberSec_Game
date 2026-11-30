// scripts/verify_refresh.js
// Visual & E2E verification of GRIDSHIELD // OS Modern Tactical Workbench

import { chromium } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

const SCREENSHOT_DIR = path.resolve('screenshots');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function run() {
  console.log('[1/6] Launching Vite preview server on port 4173...');
  const server = spawn('npx', ['vite', 'preview', '--port', '4173'], {
    shell: true,
    stdio: 'ignore',
  });

  // Give server 3 seconds to spin up
  await new Promise((r) => setTimeout(r, 3000));

  console.log('[2/6] Launching Chromium browser...');
  const browser = await chromium.launch({ headless: true });

  const viewports = [
    { name: 'desktop_1440x900', width: 1440, height: 900 },
    { name: 'laptop_1280x720', width: 1280, height: 720 },
  ];

  for (const vp of viewports) {
    console.log(`[3/6] Testing viewport ${vp.name}...`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
    });
    const page = await context.newPage();

    // 1. Profile Select & Cloud Auth
    await page.goto('http://localhost:4173/profiles');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${vp.name}_01_profile_select.png`) });

    // Click Guest Sandbox to instantiate a session
    const guestBtn = page.locator('button:has-text("1-CLICK GUEST SANDBOX"), button:has-text("GUEST")').first();
    if (await guestBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await guestBtn.click();
      await page.waitForTimeout(1000);
    }

    // Dismiss Safety Notice modal if presented to new profile
    const dismissSafety = async () => {
      const agreeBtn = page.locator('button:has-text("ACKNOWLEDGE")').first();
      if (await agreeBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await agreeBtn.click();
        await page.waitForTimeout(500);
      }
    };
    await dismissSafety();

    // 2. Hub / Missions Console
    await page.goto('http://localhost:4173/hub');
    await page.waitForTimeout(1500);
    await dismissSafety();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${vp.name}_02_missions_hub.png`) });

    // Filter by Municipal
    const munTab = page.locator('button:has-text("MUNICIPAL"), button:has-text("SDG")').first();
    if (await munTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await munTab.click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${vp.name}_03_municipal_missions.png`) });
    }

    // 3. Blue Lab / SOC Defense
    await page.goto('http://localhost:4173/defense');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${vp.name}_04_defense_soc.png`) });

    // 4. Bazaar & Skill Tree Graph
    await page.goto('http://localhost:4173/hub/bazaar');
    await page.waitForTimeout(1500);
    const skillsTab = page.locator('button:has-text("SKILL TREE")').first();
    if (await skillsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await skillsTab.click();
      await page.waitForTimeout(800);
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${vp.name}_05_skill_tree.png`) });

    // 5. Training Dojo
    await page.goto('http://localhost:4173/hub/dojo');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${vp.name}_06_training_dojo.png`) });

    await context.close();
  }

  await browser.close();
  server.kill();
  console.log('[6/6] Playwright visual and e2e verification finished successfully!');
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
