// src/engine/ai/fallbackKnowledge.ts
// Offline Deterministic Knowledge Base & Context-Aware Assistant Engine

export interface CommandDoc {
  command: string;
  category: string;
  description: string;
  syntax: string;
  flags: string;
  noise: string;
  example: string;
  whenToUse: string;
}

export const COMMAND_DOCS: CommandDoc[] = [
  {
    command: 'nmap',
    category: 'Network Reconnaissance',
    description: 'Probes remote IP addresses and subnets for open TCP/UDP listening ports, banner versions, and services.',
    syntax: 'nmap [flags] <target_ip_or_subnet>',
    flags: '-sS (SYN scan), -sV (version detection), -p <ports> (custom port range), --top-ports 100',
    noise: '+15% Network Heat. Triggers perimeter IDS alerts if repeated rapidly.',
    example: 'nmap -sV 10.0.1.25',
    whenToUse: 'Use at the beginning of an engagement to map which ports (e.g. 22 SSH, 80 HTTP, 445 SMB) are listening on a target.',
  },
  {
    command: 'curl',
    category: 'Web Reconnaissance & Exploitation',
    description: 'Command-line HTTP client used to fetch web pages, probe REST APIs, inspect response headers, or test parameters.',
    syntax: 'curl [flags] <url>',
    flags: '-i (include headers), -X POST (custom method), -d <data> (POST body), -H "Header: value"',
    noise: '+5% Network Heat.',
    example: 'curl http://10.0.1.25/robots.txt',
    whenToUse: 'Use when port 80 or 443 is open to explore web directories, read robots.txt, or test web endpoints.',
  },
  {
    command: 'ssh',
    category: 'Lateral Pivot & Remote Access',
    description: 'Connects to a remote system over an encrypted SSH shell using a valid username and password or SSH key.',
    syntax: 'ssh <user>@<target_ip>',
    flags: '-p <port> (custom port if not 22)',
    noise: '+8% Network Heat on connection.',
    example: 'ssh operator@10.0.1.25',
    whenToUse: 'Use once you discover or crack credentials to gain an interactive remote shell on a target host.',
  },
  {
    command: 'sudo',
    category: 'Privilege Escalation',
    description: 'Executes commands with superuser (root) privileges. "sudo -l" checks what commands you are allowed to run without a password.',
    syntax: 'sudo -l   OR   sudo <command>',
    flags: '-l (list allowed privileges), -u <user> (run as specific user)',
    noise: '+10% Host Heat if executing high-impact binaries.',
    example: 'sudo -l',
    whenToUse: 'Run immediately upon landing on any Linux host to check for NOPASSWD misconfigurations in /etc/sudoers.',
  },
  {
    command: 'hashcat',
    category: 'Credential Recovery',
    description: 'High-speed offline password cracker utilizing CPU/GPU to match password hashes against dictionary wordlists.',
    syntax: 'hashcat -m <hash_type> <hash_file> <wordlist>',
    flags: '-m 1000 (NTLM), -m 0 (MD5), -m 1800 (SHA512-crypt)',
    noise: '+0% Stealth (completely offline on operator rig).',
    example: 'hashcat -m 1000 operator.hash rockyou.txt',
    whenToUse: 'Use when you obtain password hashes from memory, /etc/shadow, or databases to recover cleartext passwords.',
  },
  {
    command: 'crack',
    category: 'Interactive Rig Assistant',
    description: 'Convenience wrapper that dispatches offline GPU cracking against any discovered user hash in your evidence board.',
    syntax: 'crack <username_or_hash>',
    flags: 'None',
    noise: '+0% Stealth (runs offline on operator rig hardware).',
    example: 'crack operator',
    whenToUse: 'Quickest way to queue a cracking job without typing full hashcat flags.',
  },
  {
    command: 'ls',
    category: 'Filesystem Navigation',
    description: 'Lists files and directories. "ls -la" reveals hidden dotfiles (like .bash_history, .ssh keys, and config files).',
    syntax: 'ls [-la] [path]',
    flags: '-l (long listing with permissions), -a (include hidden files starting with .)',
    noise: '+0% Stealth.',
    example: 'ls -la',
    whenToUse: 'Always check directories with "ls -la" to find forgotten scratchpads, keys, or scripts.',
  },
  {
    command: 'cat',
    category: 'File Inspection',
    description: 'Outputs the contents of one or more text files directly to the terminal.',
    syntax: 'cat <filepath>',
    flags: 'None',
    noise: '+0% Stealth.',
    example: 'cat scope.txt',
    whenToUse: 'Use to read brief files, configuration documents, notes, or flags.',
  },
  {
    command: 'grep',
    category: 'Pattern Searching',
    description: 'Searches text streams or files for lines matching a specified keyword or regular expression.',
    syntax: 'grep -i <pattern> <file>',
    flags: '-i (case-insensitive), -r (recursive across subdirectories), -n (show line numbers)',
    noise: '+0% Stealth.',
    example: 'grep -i password notes.txt',
    whenToUse: 'Fastest way to find passwords, keys, or endpoints across extensive log files or developer notes.',
  },
  {
    command: 'whoami',
    category: 'Identity Verification',
    description: 'Prints the effective username of the current terminal session.',
    syntax: 'whoami',
    flags: 'None',
    noise: '+0% Stealth.',
    example: 'whoami',
    whenToUse: 'Check whether your session is running as "operator" or elevated to "root".',
  },
  {
    command: 'id',
    category: 'Identity & Group Verification',
    description: 'Prints detailed user ID (UID), group ID (GID), and all secondary group memberships (like sudo or docker).',
    syntax: 'id',
    flags: 'None',
    noise: '+0% Stealth.',
    example: 'id',
    whenToUse: 'Verify if your user account belongs to privileged groups (e.g., sudo, wheel, adm, docker).',
  },
  {
    command: 'find',
    category: 'System Discovery',
    description: 'Searches the directory tree for files matching criteria such as permissions, ownership, or SUID bits.',
    syntax: 'find <path> [options]',
    flags: '-perm -4000 (find SUID binaries), -name <pattern>, -type f',
    noise: '+0% Stealth.',
    example: 'find / -perm -4000 2>/dev/null',
    whenToUse: 'Standard Linux privilege escalation enumeration technique to find vulnerable SUID programs.',
  },
  {
    command: 'ps',
    category: 'Process Triage',
    description: 'Displays a snapshot of current running processes, process IDs (PID), and executing command lines.',
    syntax: 'ps aux',
    flags: 'aux (show all processes across all users)',
    noise: '+0% Stealth.',
    example: 'ps aux',
    whenToUse: 'Check if proprietary daemons, background cron tasks, or high-privilege scripts are actively running.',
  },
  {
    command: 'loot',
    category: 'GRIDSHIELD Engine',
    description: 'Displays the operator Evidence Board: discovered facts, harvested credentials, and loot items.',
    syntax: 'loot',
    flags: 'None',
    noise: '+0% Stealth.',
    example: 'loot',
    whenToUse: 'Review all recovered passwords, flags, and system knowledge gathered during the current engagement.',
  },
  {
    command: 'compass',
    category: 'GRIDSHIELD Engine',
    description: 'Inspects your active Kill-Chain phase, objective requirements, and tactical suggestions for next actions.',
    syntax: 'compass',
    flags: 'None',
    noise: '+0% Stealth.',
    example: 'compass',
    whenToUse: 'Whenever you are unsure what to do next in a mission.',
  },
  {
    command: 'soc',
    category: 'GRIDSHIELD Engine',
    description: 'Inspects blue team defensive telemetry and detection meters (Network, Host, Identity, Web, Email).',
    syntax: 'soc',
    flags: 'None',
    noise: '+0% Stealth.',
    example: 'soc',
    whenToUse: 'Monitor your OpSec footprint so your session does not get burned by defensive countermeasures.',
  },
];

/**
 * Searches offline docs for matching command information
 */
export function lookupCommandDoc(commandName: string): CommandDoc | undefined {
  const clean = commandName.trim().toLowerCase().split(' ')[0];
  return COMMAND_DOCS.find(d => d.command === clean);
}

/**
 * Generates an offline context-aware reply to user query
 */
export function generateOfflineAnswer(
  userQuery: string,
  context: {
    lastExecutedCommand?: string;
    recommendedCommand?: string;
    activeMissionTitle?: string;
    activeHostIp?: string;
  }
): string {
  const queryLower = userQuery.toLowerCase().trim();

  // 1. Direct command lookup
  for (const doc of COMMAND_DOCS) {
    if (
      queryLower === doc.command ||
      queryLower.includes(`what does ${doc.command}`) ||
      queryLower.includes(`how to use ${doc.command}`) ||
      queryLower.includes(`explain ${doc.command}`) ||
      queryLower.startsWith(`${doc.command} `)
    ) {
      return (
        `### 📖 **Command Guide: \`${doc.command}\`** (${doc.category})\n\n` +
        `**Purpose**: ${doc.description}\n\n` +
        `• **Syntax**: \`${doc.syntax}\`\n` +
        `• **Key Flags**: ${doc.flags}\n` +
        `• **Noise / Heat**: ${doc.noise}\n` +
        `• **Example**: \`${doc.example}\`\n\n` +
        `💡 **Tactical Tip**: ${doc.whenToUse}`
      );
    }
  }

  // 2. Query about "what did I just run" or "last command"
  if (
    queryLower.includes('last command') ||
    queryLower.includes('previous command') ||
    queryLower.includes('what did i just run') ||
    queryLower.includes('my command')
  ) {
    if (context.lastExecutedCommand) {
      const binary = context.lastExecutedCommand.trim().split(' ')[0];
      const doc = lookupCommandDoc(binary);
      return (
        `### ⚡ **Your Last Executed Command**: \`${context.lastExecutedCommand}\`\n\n` +
        (doc
          ? `**Binary**: \`${doc.command}\` (${doc.category})\n` +
            `**Description**: ${doc.description}\n` +
            `**Noise / Heat Rating**: ${doc.noise}\n\n` +
            `💡 **How to proceed**: ${doc.whenToUse}`
          : `You recently executed \`${context.lastExecutedCommand}\` on target host \`${context.activeHostIp || 'workstation'}\`. Check terminal output or type \`loot\` to review evidence.`)
      );
    } else {
      return `You haven't executed a terminal command in this engagement yet! Try starting with reconnaissance: \`nmap ${context.activeHostIp || '10.0.1.25'}\` or inspect local directives with \`cat scope.txt\`.`;
    }
  }

  // 3. Query about "what should I run" or "next command" or "recommended"
  if (
    queryLower.includes('what should i') ||
    queryLower.includes('next command') ||
    queryLower.includes('recommend') ||
    queryLower.includes('stuck') ||
    queryLower.includes('what next') ||
    queryLower.includes('help me')
  ) {
    const nextCmd = context.recommendedCommand || 'nmap -sV 10.0.1.25';
    const binary = nextCmd.trim().split(' ')[0];
    const doc = lookupCommandDoc(binary);

    return (
      `### 🎯 **Recommended Next Action**\n\n` +
      `**Suggested Command**: \`${nextCmd}\`\n\n` +
      (doc
        ? `**Why run this?**: ${doc.description}\n` +
          `**Example Usage**: \`${doc.example}\`\n` +
          `**Noise Profile**: ${doc.noise}\n\n`
        : `Run this in your Red Lab terminal to advance your current objective.\n\n`) +
      `📌 *Tip*: You can also run the built-in \`compass\` command inside the terminal for a full kill-chain briefing.`
    );
  }

  // 4. General fallback with suggestions
  return (
    `### 🤖 **GRIDSHIELD Tactical Field Assistant (Offline Mode)**\n\n` +
    `I can answer questions regarding any terminal command, your recent execution, or recommended mission steps.\n\n` +
    `**Quick Questions You Can Ask:**\n` +
    `• *"What does \`${context.lastExecutedCommand?.split(' ')[0] || 'nmap'}\` do?"*\n` +
    `• *"What is the recommended next command?"*\n` +
    `• *"Explain sudo -l"* or *"How does hashcat work?"*\n` +
    `• *"What did I just run?"*\n\n` +
    (context.recommendedCommand
      ? `👉 **Current Recommendation**: \`${context.recommendedCommand}\`\n\n`
      : '') +
    `*Note*: To enable full live conversational AI responses, click the ⚙️ icon above and input your Groq, Gemini, ChatGPT, or Claude API key.`
  );
}
