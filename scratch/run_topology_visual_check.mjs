// scratch/run_topology_visual_check.mjs
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = 'screenshots/topology';
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log('Starting dev server on port 3000...');
  const server = spawn('npx', ['vite', '--port', '3000'], {
    shell: true,
    stdio: 'pipe',
  });

  server.stdout.on('data', data => {
    // console.log('[SERVER]', data.toString().trim());
  });

  await sleep(3000);

  const consoleErrors = [];
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error('[BROWSER ERROR]', msg.text());
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', err => {
      console.error('[BROWSER PAGEERROR]', err.message);
      consoleErrors.push(err.message);
    });

    console.log('Navigating to http://localhost:3000/ ...');
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
    await sleep(600);

    // Initialize Operator profile & Start Operation 0
    await page.evaluate(async () => {
      let prof = window.useProfileStore?.getState().currentProfile;
      if (!prof && window.useProfileStore) {
        await window.useProfileStore.getState().createProfile('OPERATOR');
        prof = window.useProfileStore.getState().currentProfile;
      }
      if (window.useGameStore && prof) {
        window.useGameStore.getState().generateContracts(5, true);
        const contracts = window.useGameStore.getState().contractsList;
        const op0 = contracts.find(c => c.id === 'op_tutorial_01') || contracts[0];
        await window.useGameStore.getState().startOperation(prof.id, op0);
      }
      if (window.useUIStore) {
        window.useUIStore.getState().setScreen('workspace');
      }
    });

    // Dismiss disclaimer / modals if present
    try {
      const agreeBtn = page.locator('button:has-text("I ACKNOWLEDGE & AGREE")');
      if (await agreeBtn.isVisible({ timeout: 800 })) {
        await agreeBtn.click();
        await sleep(300);
      }
    } catch (e) {}

    try {
      const ackBtn = page.locator('button:has-text("ACKNOWLEDGE")');
      if (await ackBtn.isVisible({ timeout: 800 })) {
        await ackBtn.click();
        await sleep(300);
      }
    } catch (e) {}

    // Switch to Network Graph Suite tab
    await page.evaluate(() => {
      if (window.useUIStore) {
        window.useUIStore.getState().setWorkspaceTab('network');
      }
    });
    await sleep(600);

    // Click Network Suite button in tab strip
    try {
      const netTabBtn = page.locator('button:has-text("Network")');
      if (await netTabBtn.isVisible()) {
        await netTabBtn.click();
        await sleep(500);
      }
    } catch (e) {}

    // Verify 4-host scenario screenshots across 3 panel widths: 480, 720, 1100
    const widths = [480, 720, 1100];
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 750 });
      await sleep(400);

      // Trigger recenter
      await page.evaluate(() => {
        const recenterBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Recenter'));
        recenterBtn?.click();
      });
      await sleep(350);

      const screenshotPath = path.join(SCREENSHOT_DIR, `topology_4nodes_w${w}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: false });
      console.log(`Saved screenshot: ${screenshotPath}`);
    }

    // Ingest 12 nodes into the store for 12-node visual check
    await page.evaluate(() => {
      const st = window.useGameStore.getState();
      if (!st.activeOperation) return;

      const baseHosts = { ...st.activeOperation.hosts };
      for (let i = 5; i <= 12; i++) {
        const isWs = i % 2 === 0;
        const id = isWs ? `host_ws_${i}` : `host_srv_${i}`;
        baseHosts[id] = {
          id,
          hostname: isWs ? `ws-dev0${i}.cerberusforge.corp` : `api-cluster0${i}.cerberusforge.corp`,
          ip: `10.0.2.${i}`,
          os: isWs ? 'Windows Server' : 'Ubuntu',
          subnet: '10.0.2.0/24',
          status: 'discovered',
          compromiseLevel: 'none',
          isPivoted: false,
          services: [{ port: 8080, protocol: 'tcp', name: 'http', version: 'NodeJS', state: 'open' }],
          files: {},
        };
      }

      window.useGameStore.setState({
        activeOperation: {
          ...st.activeOperation,
          hosts: baseHosts,
        }
      });
    });
    await sleep(600);

    // Screenshot at 720 and 1100 for 12 nodes
    for (const w of [720, 1100]) {
      await page.setViewportSize({ width: w, height: 800 });
      await sleep(350);
      await page.evaluate(() => {
        const recenterBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Recenter'));
        recenterBtn?.click();
      });
      await sleep(350);

      const screenshotPath = path.join(SCREENSHOT_DIR, `topology_12nodes_w${w}.png`);
      await page.screenshot({ path: screenshotPath });
      console.log(`Saved screenshot: ${screenshotPath}`);
    }

    // Ingest 50 nodes into the store for 50-node visual check
    await page.evaluate(() => {
      const st = window.useGameStore.getState();
      if (!st.activeOperation) return;

      const baseHosts = { ...st.activeOperation.hosts };
      for (let i = 13; i <= 50; i++) {
        const isWs = i % 2 === 0;
        const id = isWs ? `host_ws_${i}` : `host_srv_${i}`;
        baseHosts[id] = {
          id,
          hostname: isWs ? `ws-${i}.cerberusforge.corp` : `srv-node-${i}.cerberusforge.corp`,
          ip: `10.0.2.${i}`,
          os: isWs ? 'Windows Server' : 'Ubuntu',
          subnet: '10.0.2.0/24',
          status: 'discovered',
          compromiseLevel: 'none',
          isPivoted: false,
          services: [{ port: 8080, protocol: 'tcp', name: 'http', version: 'NodeJS', state: 'open' }],
          files: {},
        };
      }

      window.useGameStore.setState({
        activeOperation: {
          ...st.activeOperation,
          hosts: baseHosts,
        }
      });
    });
    await sleep(700);

    // Screenshot at 1100 width for 50 nodes
    await page.setViewportSize({ width: 1100, height: 900 });
    await sleep(400);
    await page.evaluate(() => {
      const recenterBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Recenter'));
      recenterBtn?.click();
    });
    await sleep(400);

    const screenshot50 = path.join(SCREENSHOT_DIR, `topology_50nodes_w1100.png`);
    await page.screenshot({ path: screenshot50 });
    console.log(`Saved screenshot: ${screenshot50}`);

    console.log('Total browser console errors:', consoleErrors.length);
  } finally {
    await browser.close();
    server.kill();
  }
}

run().catch(err => {
  console.error('Test runner failed:', err);
  process.exit(1);
});
