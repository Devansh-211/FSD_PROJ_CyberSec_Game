import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const VIEWPORTS = [
  { width: 1280, height: 720, name: '1280x720' },
  { width: 1440, height: 900, name: '1440x900' },
  { width: 1920, height: 1080, name: '1920x1080' },
  { width: 2560, height: 1440, name: '2560x1440' },
  { width: 750, height: 800, name: '750x800_narrow' }
];

const OUT_DIR = 'C:/Users/gupta/.gemini/antigravity-ide/brain/9ce30ff8-74b1-4edf-ae4b-8d5c62b953a1/screenshots/stage1';
fs.mkdirSync(OUT_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true
  });

  const report = [];

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    await page.goto('http://localhost:3000/');
    await page.waitForTimeout(600);

    // Initialize profile and operation in stores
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

    await page.waitForTimeout(600);

    // Dismiss primer if shown
    const dismissBtn = await page.$('button:has-text("UNDERSTOOD"), button:has-text("ACKNOWLEDGE")');
    if (dismissBtn) {
      await dismissBtn.click();
      await page.waitForTimeout(300);
    }

    // Take screenshot of compass strip and workspace
    const shotPath = path.join(OUT_DIR, `compass_${vp.name}.png`);
    await page.screenshot({ path: shotPath });

    // Measure Compass strip dimensions and overflow
    const compassMetrics = await page.evaluate(() => {
      const allDivs = Array.from(document.querySelectorAll('div'));
      const compassDiv = allDivs.find(d => d.textContent?.includes('GOAL:') && d.textContent?.includes('RISK:'));
      if (!compassDiv) return null;

      // Check all children for horizontal overflow
      const elements = Array.from(compassDiv.querySelectorAll('*'));
      const overflowingElements = elements.filter(el => {
        return el.scrollWidth > el.clientWidth + 2 && !el.classList.contains('overflow-x-auto');
      }).map(el => ({
        tag: el.tagName,
        className: el.className,
        text: el.textContent?.slice(0, 30),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth
      }));

      return {
        stripWidth: compassDiv.clientWidth,
        stripHeight: compassDiv.clientHeight,
        hasOverflow: compassDiv.scrollWidth > compassDiv.clientWidth + 1,
        overflowingElementsCount: overflowingElements.length,
        overflowingElements
      };
    });

    report.push({ viewport: vp.name, compassMetrics });
    await context.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT_DIR, 'compass_audit_report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
