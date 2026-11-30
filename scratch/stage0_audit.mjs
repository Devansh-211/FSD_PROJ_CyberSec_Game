// scratch/stage0_audit.mjs
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const outDir = 'C:/Users/gupta/.gemini/antigravity-ide/brain/9ce30ff8-74b1-4edf-ae4b-8d5c62b953a1/screenshots/stage0';
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 1440, height: 900, label: '1440x900' },
  { width: 1920, height: 1080, label: '1920x1080' },
  { width: 2560, height: 1440, label: '2560x1440' }
];

const SUITES = [
  { id: 'network', name: 'graph' },
  { id: 'loot', name: 'evidence' },
  { id: 'soc', name: 'soc_siem' },
  { id: 'social', name: 'social' },
  { id: 'code_audit', name: 'code_audit' },
  { id: 'briefing', name: 'objectives' }
];

async function runAudit() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(1000);

  // Initialize profile and operation directly in stores
  await page.evaluate(async () => {
    const profStore = window.useProfileStore.getState();
    await profStore.loadAllProfiles();
    let currentProf = window.useProfileStore.getState().currentProfile;
    if (!currentProf) {
      const list = window.useProfileStore.getState().profilesList || [];
      if (list.length > 0) {
        await window.useProfileStore.getState().selectProfile(list[0].id);
        currentProf = window.useProfileStore.getState().currentProfile;
      } else {
        const p = await window.useProfileStore.getState().createProfile('SPECTER');
        currentProf = p;
      }
    }

    await window.useProfileStore.getState().acceptSafetyNotice();
    window.useUIStore.getState().closeModal();

    const gStore = window.useGameStore.getState();
    gStore.generateContracts(10, true);
    const contracts = window.useGameStore.getState().contractsList;
    const starterContract = contracts.find(c => c.difficulty >= 2) || contracts[0];

    await gStore.startOperation(currentProf.id, starterContract);
    window.useUIStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(1200);

  console.log('Workspace Screen Initialized. Title:', await page.title());

  const auditReport = [];

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(500);

    // 1. Screenshot Terminal + Compass
    const termScreenshot = path.join(outDir, `terminal_compass_${vp.label}.png`);
    await page.screenshot({ path: termScreenshot });

    // 2. Screenshots & text audit of each suite
    for (const suite of SUITES) {
      await page.evaluate((tabId) => {
        window.useUIStore.getState().setWorkspaceTab(tabId);
      }, suite.id);

      await page.waitForTimeout(400);

      const suiteScreenshot = path.join(outDir, `suite_${suite.name}_${vp.label}.png`);
      await page.screenshot({ path: suiteScreenshot });

      // Run auditText on this view
      const issues = await page.evaluate(() => {
        if (typeof window.auditText === 'function') {
          return window.auditText();
        }
        return [];
      });

      if (issues.length > 0) {
        auditReport.push({
          viewport: vp.label,
          suite: suite.name,
          issueCount: issues.length,
          issues: issues
        });
      }
    }
  }

  await browser.close();
  fs.writeFileSync(path.join(outDir, 'audit_report.json'), JSON.stringify(auditReport, null, 2));
  console.log(`Audited ${VIEWPORTS.length} viewports and ${SUITES.length} suites.`);
  console.log(`Total issues recorded in audit_report.json:`, auditReport.reduce((acc, r) => acc + r.issueCount, 0));
}

runAudit().catch(err => {
  console.error('Audit execution error:', err);
  process.exit(1);
});
