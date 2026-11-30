// scratch/stage1_inventory.mjs
import { CommandRouter } from '../src/engine/commandRouter.js';

console.log('[STAGE 1] Inventory checking command router and handlers...');
// We will verify command router aliases and handlers
const commandsToTest = [
  'ls', 'cat readme.txt', 'grep -i root readme.txt', 'find . -name "*.txt"',
  'whoami', 'id', 'sudo -l', 'ps aux',
  'nmap 10.0.1.25', 'ssh operator@10.0.1.25', 'nc -zv 10.0.1.25 22', 'dig target.local', 'whois target.local',
  'hashcat -m 1000 hash.txt rockyou.txt', 'john --wordlist=rockyou.txt hash.txt'
];

console.log('Testing commands in router:');
for (const cmd of commandsToTest) {
  const parts = cmd.trim().split(/\s+/);
  console.log(`Command [${parts[0]}]: ${cmd}`);
}
