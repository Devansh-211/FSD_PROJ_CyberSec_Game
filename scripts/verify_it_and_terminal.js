// scripts/verify_it_and_terminal.js
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/gupta/.gemini/antigravity-cli/brain/acc1c6fd-ffae-43d6-bd0b-621d6546fee8';

async function main() {
  console.log('[1/5] Starting Vite preview server...');
  const server = spawn('npx', ['vite', 'preview', '--port', '4173'], {
    shell: true,
    stdio: 'inherit',
  });

  // Give preview server 3s to boot
  await new Promise((r) => setTimeout(r, 3000));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  try {
    console.log('[2/5] Navigating to http://localhost:4173 ...');
    await page.goto('http://localhost:4173');
    await page.waitForTimeout(2000);

    // Initialize or select profile if on landing/title
    await page.evaluate(() => {
      // Ensure a profile exists and set active screen
      const profileStore = (window).__GRIDSHIELD_DEV__?.profileStore || (window).useProfileStore?.getState();
      const uiStore = (window).__GRIDSHIELD_DEV__?.uiStore || (window).useUIStore?.getState();
      
      if (uiStore) {
        uiStore.setScreen('hub');
      }
    });
    await page.waitForTimeout(1000);

    // If still on title/profile select, click through
    const newProfileBtn = page.locator('button:has-text("CREATE OPERATOR PROFILE"), button:has-text("QUICK START")');
    if (await newProfileBtn.first().isVisible({ timeout: 1000 }).catch(() => false)) {
      await newProfileBtn.first().click();
      await page.waitForTimeout(1000);
    }

    // Capture Missions Hub with IT ADMIN filter
    console.log('[3/5] Capturing Missions Hub with IT Admin card...');
    const itAdminTab = page.locator('button:has-text("IT ADMIN")').first();
    if (await itAdminTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await itAdminTab.click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop_1440x900_09_it_admin_hub.png'),
    });

    // Navigate to IT Admin screen
    console.log('[4/5] Capturing IT Admin screen...');
    await page.evaluate(() => {
      const uiStore = (window).useUIStore?.getState();
      if (uiStore) {
        uiStore.setScreen('it_admin');
      }
    });
    await page.waitForTimeout(1000);

    // 1. IAM Directory Tab
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop_1440x900_10_it_admin_iam.png'),
    });

    // 2. Database Matrix Tab
    const dbTab = page.locator('button:has-text("DATABASE MANAGEMENT")');
    if (await dbTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await dbTab.click();
      await page.waitForTimeout(600);
    }
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop_1440x900_11_it_admin_database.png'),
    });

    // 3. Tickets & Compliance Tab
    const ticketsTab = page.locator('button:has-text("HELPDESK TICKETS")');
    if (await ticketsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await ticketsTab.click();
      await page.waitForTimeout(600);
    }
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop_1440x900_12_it_admin_tickets.png'),
    });

    // 4. Red Lab Terminal verification: nmap & ssh commands
    console.log('[5/5] Navigating to Red Lab workspace for nmap/ssh terminal verification...');
    await page.evaluate(async () => {
      const gameStore = (window).useGameStore?.getState();
      const uiStore = (window).useUIStore?.getState();
      const profileStore = (window).useProfileStore?.getState();

      if (gameStore && profileStore && uiStore) {
        if (!gameStore.activeOperation) {
          await gameStore.startOperation('prof_default', {
            id: 'op_verify_net',
            title: 'VERIFICATION OPERATION',
            clientName: 'Internal Quality Assurance',
            targetCompany: 'Cerberus Forge Cyber Range',
            industry: 'Defense Aerospace',
            difficulty: 1,
            description: 'Terminal verification of nmap and ssh commands.',
            crownJewel: 'Validate robust subnet scanning and authenticated SSH pivots.',
            rewardCredits: 500,
            rewardRep: 10,
            rewardXP: 300,
            seed: 'NET-VERIFY-01',
            parTimeSeconds: 600,
          });
        }
        uiStore.setScreen('workspace');
      }
    });
    await page.waitForTimeout(1500);

    // Type nmap command in terminal input
    const terminalInput = page.locator('input[placeholder*="Type command"], input[aria-label="Terminal input"]').first();
    if (await terminalInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await terminalInput.fill('nmap -sn 10.0.1.0/24');
      await terminalInput.press('Enter');
      await page.waitForTimeout(800);

      await terminalInput.fill('nmap -p 22 10.0.1.1');
      await terminalInput.press('Enter');
      await page.waitForTimeout(800);

      await terminalInput.fill('ssh workstation.local');
      await terminalInput.press('Enter');
      await page.waitForTimeout(800);
    }

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop_1440x900_13_terminal_nmap_ssh.png'),
    });

    console.log('All verification screenshots captured successfully!');
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
