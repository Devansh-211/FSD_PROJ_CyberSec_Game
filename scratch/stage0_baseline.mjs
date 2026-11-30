// scratch/stage0_baseline.mjs
import { chromium } from 'playwright';

async function auditBaseline() {
  console.log('[STAGE 0] Starting Baseline Health Audit...');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleLogs = [];
  const networkErrors = [];

  page.on('console', msg => {
    const text = msg.text();
    const type = msg.type();
    consoleLogs.push({ type, text, location: msg.location() });
  });

  page.on('requestfailed', req => {
    networkErrors.push({ url: req.url(), failure: req.failure()?.errorText });
  });

  page.on('pageerror', err => {
    consoleLogs.push({ type: 'pageerror', text: err.message, stack: err.stack });
  });

  const screensToTest = [
    { name: 'Landing', screen: 'landing' },
    { name: 'ProfileSelect', screen: 'profile_select' },
    { name: 'HubOperations', screen: 'hub' },
    { name: 'HubDojo', screen: 'dojo' },
    { name: 'Workspace', screen: 'workspace' },
    { name: 'Debrief', screen: 'debrief' }
  ];

  await page.goto('http://localhost:3000/');
  await page.waitForTimeout(600);

  // Check Dexie database
  const dexieCheck = await page.evaluate(async () => {
    try {
      const db = window.db;
      if (!db) return { ok: false, error: 'window.db missing' };
      await db.open();
      const tables = db.tables.map(t => t.name);
      
      // Test fresh profile creation
      const testProf = await window.useProfileStore.getState().createProfile('BASE_TEST');
      const loaded = await db.profiles.get(testProf.id);

      return {
        ok: true,
        isOpen: db.isOpen(),
        version: db.verno,
        tables,
        createdProfileId: testProf.id,
        persistedOk: loaded?.handle === 'BASE_TEST'
      };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });

  console.log('Dexie check:', JSON.stringify(dexieCheck, null, 2));

  // Exercise each screen
  for (const s of screensToTest) {
    console.log(`Auditing screen: ${s.name}`);
    await page.evaluate(async (screenName) => {
      // Setup contract if going to workspace or debrief
      const prof = window.useProfileStore.getState().currentProfile;
      if (prof && (screenName === 'workspace' || screenName === 'debrief')) {
        const gStore = window.useGameStore.getState();
        gStore.generateContracts(5, true);
        const contracts = gStore.contractsList;
        if (contracts.length > 0 && !gStore.activeOperation) {
          await gStore.startOperation(prof.id, contracts[0]);
        }
      }
      window.useUIStore.getState().setScreen(screenName);
    }, s.screen);

    await page.waitForTimeout(600);

    // Dismiss any modals
    const modalClose = await page.$('button[title="Close"], button:has-text("UNDERSTOOD"), button:has-text("ACKNOWLEDGE")');
    if (modalClose) {
      await modalClose.click();
      await page.waitForTimeout(200);
    }
  }

  // Exercise Settings and Help Modals
  console.log('Auditing Modals: Settings, Codex, Help Ladder...');
  await page.evaluate(() => {
    window.useUIStore.getState().openModal('settings');
  });
  await page.waitForTimeout(400);

  await page.evaluate(() => {
    window.useUIStore.getState().openModal('codex');
  });
  await page.waitForTimeout(400);

  await page.evaluate(() => {
    window.useUIStore.getState().openModal('about');
  });
  await page.waitForTimeout(400);

  await page.evaluate(() => {
    window.useUIStore.getState().closeModal();
  });
  await page.waitForTimeout(400);

  const errors = consoleLogs.filter(l => l.type === 'error' || l.type === 'pageerror');
  const warnings = consoleLogs.filter(l => l.type === 'warning');
  const reactWarnings = consoleLogs.filter(l => 
    l.text.includes('Warning:') || 
    l.text.includes('validateDOMNesting') || 
    l.text.includes('unique "key" prop') ||
    l.text.includes('unmounted component')
  );

  console.log(`Audit Summary:
- Console Errors: ${errors.length}
- Console Warnings: ${warnings.length}
- React Warnings: ${reactWarnings.length}
- Network Errors: ${networkErrors.length}`);

  if (errors.length > 0) {
    console.log('Errors:', JSON.stringify(errors, null, 2));
  }
  if (reactWarnings.length > 0) {
    console.log('React Warnings:', JSON.stringify(reactWarnings, null, 2));
  }
  if (networkErrors.length > 0) {
    console.log('Network Errors:', JSON.stringify(networkErrors, null, 2));
  }

  await browser.close();
}

auditBaseline().catch(err => {
  console.error('Audit failed:', err);
  process.exit(1);
});
