// scratch/stage2_verify.mjs
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const OUT_DIR = 'C:/Users/gupta/.gemini/antigravity-ide/brain/9ce30ff8-74b1-4edf-ae4b-8d5c62b953a1/screenshots/stage2';
fs.mkdirSync(OUT_DIR, { recursive: true });

const TEST_WIDTHS = [280, 360, 480, 720, 1100];
const TABS = ['network', 'loot', 'soc', 'code_audit', 'social', 'briefing'];

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

  // Initialize profile with difficulty 2 contract so Code Audit & Social are unlocked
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
    const contract = contracts.find(c => c.difficulty >= 2) || contracts[0];

    await gStore.startOperation(currentProf.id, contract);
    window.useUIStore.getState().setScreen('workspace');
  });

  await page.waitForTimeout(600);

  // Dismiss primer if shown
  const dismissBtn = await page.$('button:has-text("UNDERSTOOD"), button:has-text("ACKNOWLEDGE")');
  if (dismissBtn) {
    await dismissBtn.click();
    await page.waitForTimeout(300);
  }

  const results = [];

  for (const tab of TABS) {
    // Select tab
    await page.evaluate((t) => {
      window.useUIStore.getState().setWorkspaceTab(t);
    }, tab);
    await page.waitForTimeout(400);

    for (const width of TEST_WIDTHS) {
      // Resize right panel directly via style or resize the viewport
      await page.evaluate((w) => {
        const rightCol = document.querySelector('div.flex.flex-col.bg-\\[\\#0F141C\\].overflow-hidden.transition-all');
        if (rightCol) {
          rightCol.style.width = `${w}px`;
          rightCol.style.minWidth = `${w}px`;
          rightCol.style.maxWidth = `${w}px`;
        }
      }, width);

      await page.waitForTimeout(300);

      // Take screenshot of panel
      const shotName = `panel_${tab}_${width}px.png`;
      const rightColHandle = await page.$('div.flex.flex-col.bg-\\[\\#0F141C\\].overflow-hidden.transition-all');
      if (rightColHandle) {
        await rightColHandle.screenshot({ path: path.join(OUT_DIR, shotName) });
      }

      // Check overflow & narrow one-word-per-line issues inside panel
      const audit = await page.evaluate((w) => {
        const rightCol = document.querySelector('div.flex.flex-col.bg-\\[\\#0F141C\\].overflow-hidden.transition-all');
        if (!rightCol) return { error: 'No rightCol found' };

        const issues = [];
        const elements = Array.from(rightCol.querySelectorAll('*'));

        // Check horizontal overflow of panel
        if (rightCol.scrollWidth > rightCol.clientWidth + 2) {
          issues.push(`PANEL_OVERFLOW: scrollWidth ${rightCol.scrollWidth} > clientWidth ${rightCol.clientWidth}`);
        }

        // Check for one-word-per-line in descriptions or headers (>4 words where width < 80px)
        for (const el of elements) {
          const text = (el.textContent || '').trim();
          const words = text.split(/\s+/).filter(Boolean);
          if (words.length >= 4 && el.children.length === 0) {
            const rect = el.getBoundingClientRect();
            // If element has height > 3x line height and very narrow width
            if (rect.width > 0 && rect.width < 70 && rect.height > 60) {
              issues.push(`NARROW_WRAPPING: ${el.tagName}.${el.className} text: "${text.slice(0, 30)}..." width: ${rect.width}`);
            }
          }
        }

        return {
          panelWidth: w,
          actualClientWidth: rightCol.clientWidth,
          issuesCount: issues.length,
          issues
        };
      }, width);

      results.push({ tab, width, audit });
    }
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT_DIR, 'stage2_audit_report.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
