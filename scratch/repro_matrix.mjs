// scratch/repro_matrix.mjs
import { chromium } from 'playwright';

const VIEWPORTS = [
  { width: 1024, height: 600, name: '1024x600' },
  { width: 1280, height: 720, name: '1280x720' },
  { width: 1440, height: 900, name: '1440x900' },
  { width: 2576, height: 688, name: '2576x688' },
];

async function runAudit() {
  console.log('[STAGE 0] Running Comprehensive Overlay & Layout Audit...');
  const browser = await chromium.launch({ headless: true });

  const failureRecords = [];

  for (const vp of VIEWPORTS) {
    console.log(`\n--- Testing Viewport: ${vp.name} ---`);
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    await page.goto('http://localhost:3000/');
    await page.waitForTimeout(600);

    // Initialize state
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
          currentProf = await window.useProfileStore.getState().createProfile('AUDIT_OPERATOR');
        }
      }
      if (window.useProfileStore.getState().acceptSafetyNotice) {
        await window.useProfileStore.getState().acceptSafetyNotice();
      }
      window.useUIStore.getState().closeModal();

      const gStore = window.useGameStore.getState();
      gStore.generateContracts(10, true);
      const contracts = window.useGameStore.getState().contractsList;
      const contract = contracts.find(c => c && c.difficulty >= 2) || contracts[0];
      if (contract && currentProf) {
        await gStore.startOperation(currentProf.id, contract);
      }
      window.useUIStore.getState().setScreen('workspace');
    });

    await page.waitForTimeout(1000);

    // Switch to Network Centric preset to check the 2576x688 graph-above layout
    const presetRes = await page.evaluate(() => {
      const gGroup = Array.from(document.querySelectorAll('.dv-groupview'));
      return gGroup.length;
    });

    // 1. Audit dock group collapse
    // Apply "recon" preset (Network Centric)
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const recon = buttons.find(b => b.textContent?.includes('Network'));
      if (recon) recon.click();
    });
    await page.waitForTimeout(600);

    const groupHeights = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('.dv-groupview')).map((g, i) => {
        const rect = g.getBoundingClientRect();
        const content = g.querySelector('.dv-content-container')?.getBoundingClientRect();
        const tabs = Array.from(g.querySelectorAll('.dv-tab')).map(t => t.textContent?.trim());
        return {
          index: i,
          tabs,
          height: rect.height,
          contentHeight: content?.height || 0,
          isHeaderOnly: (content?.height || 0) < 40,
        };
      });
    });

    console.log(`Groups in ${vp.name}:`, JSON.stringify(groupHeights, null, 2));
    const headerOnly = groupHeights.filter(g => g.isHeaderOnly);
    if (headerOnly.length > 0) {
      failureRecords.push({
        viewport: vp.name,
        overlay: 'Dock Groups (Terminal/Evidence)',
        status: 'Collapsed to header-only',
        rootCause: 'No minimumHeight constraint on dockview groups; split squeezes lower group to tabstrip',
      });
    }

    // 2. Select host node and test NodeDetailInspector
    await page.evaluate(() => {
      const hostNodes = Array.from(document.querySelectorAll('.react-flow__node'));
      if (hostNodes.length > 0) {
        hostNodes[0].click();
      }
    });
    await page.waitForTimeout(500);

    const inspectorAudit = await page.evaluate(() => {
      // Find element containing "LISTENING PORTS"
      const el = document.querySelector('.w-80.bg-\\[\\#121215\\], .w-80.bg-\\[\\#0B0E14\\], .w-80');
      if (!el) return { found: false };
      const rect = el.getBoundingClientRect();
      const parent = el.parentElement?.getBoundingClientRect();
      const scrollableChild = el.querySelector('.overflow-y-auto');
      const scrollInfo = scrollableChild ? {
        clientHeight: scrollableChild.clientHeight,
        scrollHeight: scrollableChild.scrollHeight,
        canScroll: scrollableChild.scrollHeight > scrollableChild.clientHeight,
      } : null;

      return {
        found: true,
        rect: { top: rect.top, bottom: rect.bottom, height: rect.height },
        parentRect: parent ? { top: parent.top, bottom: parent.bottom, height: parent.height } : null,
        isClippedByParent: parent ? rect.bottom > parent.bottom : false,
        isClippedByWindow: rect.bottom > window.innerHeight,
        scrollInfo,
      };
    });

    console.log(`Inspector in ${vp.name}:`, JSON.stringify(inspectorAudit, null, 2));
    if (inspectorAudit.found && (inspectorAudit.isClippedByParent || inspectorAudit.isClippedByWindow)) {
      failureRecords.push({
        viewport: vp.name,
        overlay: 'NodeDetailInspector',
        status: 'Clipped mid-content',
        rootCause: 'absolute top-3 right-3 inside panel with overflow-hidden and max-h-[60vh]',
      });
    }

    // 3. Check Edge Legend
    await page.evaluate(() => {
      const legendToggle = Array.from(document.querySelectorAll('div, button')).find(el => el.textContent?.includes('Edge Legend'));
      if (legendToggle) legendToggle.click();
    });
    await page.waitForTimeout(300);

    const legendAudit = await page.evaluate(() => {
      const legend = Array.from(document.querySelectorAll('div')).find(el => el.textContent?.includes('Session (Cyan)'));
      if (!legend) return { found: false };
      const rect = legend.getBoundingClientRect();
      return {
        found: true,
        rect: { top: rect.top, bottom: rect.bottom, height: rect.height },
        isClipped: rect.bottom > window.innerHeight,
      };
    });
    console.log(`Legend in ${vp.name}:`, JSON.stringify(legendAudit, null, 2));

    // 4. Check Window Menu
    await page.evaluate(() => {
      const winBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('WINDOW'));
      if (winBtn) winBtn.click();
    });
    await page.waitForTimeout(300);

    const windowMenuAudit = await page.evaluate(() => {
      const menu = document.querySelector('.w-64.bg-\\[\\#121215\\]');
      if (!menu) return { found: false };
      const rect = menu.getBoundingClientRect();
      return {
        found: true,
        rect: { top: rect.top, bottom: rect.bottom, height: rect.height },
        isClipped: rect.bottom > window.innerHeight,
      };
    });
    console.log(`Window Menu in ${vp.name}:`, JSON.stringify(windowMenuAudit, null, 2));

    await page.screenshot({ path: `screenshots/audit_repro_${vp.name}.png` });
    await context.close();
  }

  console.log('\n=== STAGE 0 AUDIT COMPLETE: FAILURE SUMMARY ===');
  console.table(failureRecords);
  await browser.close();
}

runAudit().catch(console.error);
