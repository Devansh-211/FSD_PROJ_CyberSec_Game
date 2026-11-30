// src/components/workspace/CommandGuidePanel.tsx
// Goal-Based Command Guide organized by operator intent (Copy-Only Reference, No Auto-Execute)

import React, { useState, useMemo } from 'react';
import {
  Search,
  Terminal,
  Copy,
  Check
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { audioSynth } from '../../engine/audio';

export interface CommandGuideEntry {
  command: string;
  category: 'find_here' | 'network' | 'access' | 'identity' | 'lateral' | 'cracking' | 'stealth' | 'defense' | 'help';
  categoryLabel: string;
  purpose: string;
  whenToUse: string;
  example: string;
  expectedResult: string;
  noiseLevel: 'Quiet' | 'Medium' | 'Loud';
  noiseReason: string;
  commonMistakes: string[];
  requiredSkill?: string;
  isUnlockedDefault?: boolean;
}

export const COMMAND_GUIDE_CATALOG: CommandGuideEntry[] = [
  // Find out what is here
  {
    command: 'ls',
    category: 'find_here',
    categoryLabel: 'Find out what is here',
    purpose: 'Lists the files and folders stored in your current directory.',
    whenToUse: 'Use this whenever you arrive at a new machine or folder to see what exists.',
    example: 'ls -la',
    expectedResult: 'Names of files, hidden files (.bashrc), and subdirectories.',
    noiseLevel: 'Quiet',
    noiseReason: 'Local filesystem query; generates zero network telemetry.',
    commonMistakes: [
      'Forgetting that hidden files begin with a dot and require "ls -la".',
      'Typing "dir" instead of "ls" on Linux systems.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'cat',
    category: 'find_here',
    categoryLabel: 'Find out what is here',
    purpose: 'Prints the entire contents of a file directly to your terminal.',
    whenToUse: 'Use this to read notes, configuration files, or stolen credentials.',
    example: 'cat readme.txt',
    expectedResult: 'The raw text lines contained within the target file.',
    noiseLevel: 'Quiet',
    noiseReason: 'Standard file read; negligible EDR footprint unless reading protected vault files.',
    commonMistakes: [
      'Attempting to "cat" large binary files or directory folders.',
      'Forgetting to specify the full or relative path to the file.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'grep',
    category: 'find_here',
    categoryLabel: 'Find out what is here',
    purpose: 'Searches through text files to find lines matching a specific keyword or pattern.',
    whenToUse: 'Use this to hunt for leaked passwords, API tokens, or usernames in notes.',
    example: 'grep -i password notes.txt',
    expectedResult: 'Lines containing the search term with matches highlighted.',
    noiseLevel: 'Quiet',
    noiseReason: 'Local text search; completely invisible to network sensors.',
    commonMistakes: [
      'Forgetting the "-i" flag which makes searches case-insensitive.',
      'Searching for exact strings when the file uses variations like "pwd" or "pass".',
    ],
    isUnlockedDefault: true,
  },

  // Discover the network
  {
    command: 'nmap',
    category: 'network',
    categoryLabel: 'Discover the network',
    purpose: 'Finds which ports are open and what software is listening on a remote host.',
    whenToUse: 'Use this when you have an IP address and want to know what services are exposed.',
    example: 'nmap 10.0.1.25',
    expectedResult: 'A table of open ports, states (open/closed), and service names (SSH, HTTP, SMB).',
    noiseLevel: 'Medium',
    noiseReason: 'Sends TCP SYN probe packets across the subnet that perimeter firewalls log.',
    commonMistakes: [
      'Scanning without checking whether the IP belongs to your authorized scope.',
      'Running aggressive scans when low-and-slow timing is required.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'curl',
    category: 'network',
    categoryLabel: 'Discover the network',
    purpose: 'Fetches web pages or API responses from HTTP and HTTPS servers.',
    whenToUse: 'Use this when port 80 or 443 is open to inspect web applications and headers.',
    example: 'curl -I http://10.0.1.25',
    expectedResult: 'HTTP response headers revealing web server software versions and endpoints.',
    noiseLevel: 'Quiet',
    noiseReason: 'Standard web traffic; logged by WAF/Nginx access logs.',
    commonMistakes: [
      'Not specifying the http:// protocol prefix.',
      'Missing API endpoints or hidden directories revealed in robots.txt.',
    ],
    isUnlockedDefault: true,
  },

  // Get access
  {
    command: 'ssh',
    category: 'access',
    categoryLabel: 'Get access',
    purpose: 'Logs into a remote computer terminal using encrypted credentials or private keys.',
    whenToUse: 'Use this when port 22 is open and you have discovered a username and password.',
    example: 'ssh operator@10.0.1.25',
    expectedResult: 'A remote command prompt executing commands directly on the target host.',
    noiseLevel: 'Quiet',
    noiseReason: 'Standard administrative protocol, though auth events trigger Identity SIEM rules.',
    commonMistakes: [
      'Entering the password on the wrong host.',
      'Omitting the username prefix (user@ip).',
    ],
    isUnlockedDefault: true,
  },

  // Learn who I am / what I can do
  {
    command: 'whoami',
    category: 'identity',
    categoryLabel: 'Learn who I am',
    purpose: 'Tells you the username of the account your shell is currently operating under.',
    whenToUse: 'Run this immediately after accessing a new system to check your permission tier.',
    example: 'whoami',
    expectedResult: 'The active user string (e.g. "operator", "www-data", "root").',
    noiseLevel: 'Quiet',
    noiseReason: 'Built-in shell binary query; virtually silent.',
    commonMistakes: [
      'Assuming you have administrative rights before checking whoami or id.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'sudo -l',
    category: 'identity',
    categoryLabel: 'Learn who I am',
    purpose: 'Lists the administrative commands your user is permitted to execute via sudo.',
    whenToUse: 'Use this to check for misconfigured sudoers rules to escalate privileges.',
    example: 'sudo -l',
    expectedResult: 'List of allowed commands, especially those with NOPASSWD exemptions.',
    noiseLevel: 'Medium',
    noiseReason: 'Logged locally to /var/log/auth.log and monitored by host auditd SIEM rules.',
    commonMistakes: [
      'Typing an uppercase "L" instead of lowercase "sudo -l".',
      'Forgetting that certain binaries allow shell escapes or privileged reads.',
    ],
    isUnlockedDefault: true,
  },

  // Crack and decode
  {
    command: 'hash-identify',
    category: 'cracking',
    categoryLabel: 'Crack and decode',
    purpose: 'Analyzes a password hash string to determine its cryptographic algorithm and Hashcat mode.',
    whenToUse: 'Run this on a captured hash before invoking hashcat so you select the right -m mode.',
    example: 'hash-identify $6$rounds=5000$salt$hash',
    expectedResult: 'Detected algorithm (e.g. NTLM -m 1000, Kerberos TGS -m 13100, SHA-512 crypt -m 1800).',
    noiseLevel: 'Quiet',
    noiseReason: 'Executed offline on your local operator machine; zero network telemetry.',
    commonMistakes: [
      'Guessing the hash mode without checking hash length or prefix markers ($6$, $krb5tgs$).',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'hashcat',
    category: 'cracking',
    categoryLabel: 'Crack and decode',
    purpose: 'Recovers plaintext passwords from captured password hashes using dictionary rules.',
    whenToUse: 'Use this offline when you dump /etc/shadow, NTLM hashes, or Kerberos TGS tickets.',
    example: 'hashcat -m 1000 ntlm_hashes.txt rockyou.txt',
    expectedResult: 'The recovered plaintext password string.',
    noiseLevel: 'Quiet',
    noiseReason: 'Executed entirely offline on your local Rig GPU; zero target network noise.',
    commonMistakes: [
      'Using the wrong hash mode (-m) for the hash format.',
      'Running brute force on complex passwords instead of targeted wordlists.',
    ],
    isUnlockedDefault: true,
  },

  // Active Directory & Lateral Movement
  {
    command: 'GetUserSPNs.py',
    category: 'lateral',
    categoryLabel: 'Move around the network',
    purpose: 'Requests Kerberos Ticket Granting Service (TGS) tickets for service accounts (Kerberoasting).',
    whenToUse: 'Use this in an Active Directory domain to harvest SPN ticket hashes for offline cracking.',
    example: 'GetUserSPNs.py corp.internal/operator -request',
    expectedResult: 'Kerberos $krb5tgs$ hashes ready for offline cracking with hashcat -m 13100.',
    noiseLevel: 'Medium',
    noiseReason: 'Triggers Windows Event ID 4769 (Kerberos service ticket requested) in Identity SIEM.',
    commonMistakes: [
      'Requesting tickets without valid domain member credentials.',
      'Forgetting -request to capture the crackable ticket cipher.',
    ],
    requiredSkill: 'kerberos_golden_ticket',
    isUnlockedDefault: true,
  },

  // Stay hidden
  {
    command: 'status',
    category: 'stealth',
    categoryLabel: 'Stay hidden',
    purpose: 'Displays your current engagement detection metrics, heat levels, and active hosts.',
    whenToUse: 'Check this periodically to evaluate defender SIEM suspicion.',
    example: 'status',
    expectedResult: 'Breakdown of Network, Host, Identity, and Web detection percentages.',
    noiseLevel: 'Quiet',
    noiseReason: 'Internal operator console command.',
    commonMistakes: [],
    isUnlockedDefault: true,
  },

  // Blue Team Defense & Investigation (Dual-Hat)
  {
    command: 'logs',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Inspects security, firewall, and auth logs on a defended host (Blue Lab).',
    whenToUse: 'Run this in Blue Lab to uncover attacker source IPs, compromised users, or exploit paths.',
    example: 'logs fw01',
    expectedResult: 'Timestamped raw host telemetry lines showing malicious activity.',
    noiseLevel: 'Quiet',
    noiseReason: 'Read-only Blue Team forensic log query.',
    commonMistakes: [
      'Skipping log inspection and guessing targets blindly.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'ps',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Lists active processes running on a target host (or local session).',
    whenToUse: 'Use in Blue Lab (ps <host>) to locate rogue PIDs, or Red Lab (ps aux) for service recon.',
    example: 'ps app01',
    expectedResult: 'Process table with PID, user, CPU, and binary command line.',
    noiseLevel: 'Quiet',
    noiseReason: 'Standard process inspection telemetry.',
    commonMistakes: [
      'Killing a legitimate system PID without verifying the suspicious command line first.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'inspect',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Displays full raw log evidence, MITRE mapping, and investigation clues for a SIEM alert.',
    whenToUse: 'Use in Blue Lab to examine an active incident before issuing a containment command.',
    example: 'inspect inc_01',
    expectedResult: 'Detailed incident dossier with raw telemetry and remediation context.',
    noiseLevel: 'Quiet',
    noiseReason: 'Read-only SOC analyst investigation query.',
    commonMistakes: [
      'Using an incorrect incident ID instead of checking the SIEM feed card.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'block',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Drops all inbound/outbound traffic from a malicious source IP at the perimeter firewall.',
    whenToUse: 'Use in Blue Lab after identifying an external scanner, brute-forcer, or C2 IP in logs.',
    example: 'block 185.220.101.42',
    expectedResult: 'Perimeter firewall ACL updated; active threat traffic blocked.',
    noiseLevel: 'Quiet',
    noiseReason: 'Defensive containment action (MITRE D3FEND D3-NTF).',
    commonMistakes: [
      'Blocking an internal corporate IP instead of the external attacker source IP.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'isolate',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Applies host microsegmentation to quarantine a compromised machine from lateral movement.',
    whenToUse: 'Use in Blue Lab when a host exhibits active malware beaconing or ransomware spread.',
    example: 'isolate app01',
    expectedResult: 'Host network interfaces quarantined while preserving forensic state.',
    noiseLevel: 'Quiet',
    noiseReason: 'Defensive containment action (MITRE D3FEND D3-NI).',
    commonMistakes: [
      'Isolating healthy core infrastructure unnecessarily.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'patch',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Applies a security patch to remediate a specific exploited CVE vulnerability.',
    whenToUse: 'Use in Blue Lab after inspecting SIEM logs to identify the targeted CVE identifier.',
    example: 'patch CVE-2024-3094',
    expectedResult: 'Vulnerability remediated and exploitation vector closed.',
    noiseLevel: 'Quiet',
    noiseReason: 'Defensive remediation action (MITRE D3FEND D3-SU).',
    commonMistakes: [
      'Omitting the CVE prefix or mistyping the CVE year/number.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'revoke',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Revokes active sessions, tokens, and credentials for a compromised user account.',
    whenToUse: 'Use in Blue Lab when logs reveal unauthorized logins, Kerberoasting, or token theft.',
    example: 'revoke svc_backup',
    expectedResult: 'Active Kerberos/OAuth tokens invalidated and account locked.',
    noiseLevel: 'Quiet',
    noiseReason: 'Defensive identity containment (MITRE D3FEND D3-AR).',
    commonMistakes: [
      'Revoking the wrong username instead of the compromised account from logs.',
    ],
    isUnlockedDefault: true,
  },
  {
    command: 'kill',
    category: 'defense',
    categoryLabel: 'Blue Lab Defense & Investigation',
    purpose: 'Terminates a malicious process or background job by its Process ID (PID).',
    whenToUse: 'Use in Blue Lab after running "ps <host>" to identify a rogue implant PID.',
    example: 'kill 4412',
    expectedResult: 'Rogue process terminated from memory.',
    noiseLevel: 'Quiet',
    noiseReason: 'Defensive process termination (MITRE D3FEND D3-PT).',
    commonMistakes: [
      'Typing the process name instead of the numeric PID.',
    ],
    isUnlockedDefault: true,
  },
];

interface CommandGuidePanelProps {
  unlockedSkills?: string[];
  filterQuery?: string;
}

export const CommandGuidePanel: React.FC<CommandGuidePanelProps> = ({
  unlockedSkills = [],
  filterQuery: initialQuery = '',
}) => {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set(COMMAND_GUIDE_CATALOG.map(c => c.category));
    return ['all', ...Array.from(set)];
  }, []);

  const filteredCommands = useMemo(() => {
    return COMMAND_GUIDE_CATALOG.filter(entry => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = entry.command.toLowerCase().includes(q);
        const matchesPurpose = entry.purpose.toLowerCase().includes(q);
        const matchesWhen = entry.whenToUse.toLowerCase().includes(q);
        const matchesCategory = entry.categoryLabel.toLowerCase().includes(q);
        return matchesName || matchesPurpose || matchesWhen || matchesCategory;
      }
      return true;
    });
  }, [searchQuery, selectedCategory]);

  const handleCopyExample = (example: string, commandKey: string) => {
    audioSynth.playKeystroke();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(example).catch(() => {});
    }
    setCopiedCommand(commandKey);
    setTimeout(() => {
      setCopiedCommand(prev => (prev === commandKey ? null : prev));
    }, 1800);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] border border-[#27272A] rounded-md overflow-hidden font-mono text-xs select-none">
      {/* Header & Search Bar */}
      <div className="p-3 bg-[#121215] border-b border-[#27272A] space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal size={14} className="text-[#38BDF8]" />
            <span className="font-bold text-[#FAFAFA] text-xs tracking-wider uppercase">
              GOAL-BASED COMMAND GUIDE (COPY-ONLY REFERENCE)
            </span>
          </div>
          <Badge variant="cyan" size="sm">
            {filteredCommands.length} COMMANDS
          </Badge>
        </div>

        {/* Intent Search Bar */}
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-2.5 text-[#A1A1AA]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by intent (e.g. 'hash', 'scan ports', 'logs', 'isolate')..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#09090B] border border-[#27272A] rounded text-[#FAFAFA] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#38BDF8] text-xs"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                audioSynth.playKeystroke();
                setSelectedCategory(cat);
              }}
              className={`px-2.5 py-0.5 rounded capitalize whitespace-nowrap transition-colors text-xs ${
                selectedCategory === cat
                  ? 'bg-[#38BDF8] text-[#09090B] font-bold'
                  : 'text-[#A1A1AA] bg-[#18181B] border border-[#27272A] hover:text-[#FAFAFA]'
              }`}
            >
              {cat.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Command Cards List */}
      <div className="flex-1 p-3 overflow-y-auto space-y-3">
        {filteredCommands.length === 0 ? (
          <div className="p-6 text-center text-[#A1A1AA] text-xs">
            No commands found matching &ldquo;{searchQuery}&rdquo;. Try searching for &ldquo;files&rdquo;, &ldquo;ports&rdquo;, &ldquo;hash&rdquo;, or &ldquo;logs&rdquo;.
          </div>
        ) : (
          filteredCommands.map((entry) => {
            const isUnlocked = entry.isUnlockedDefault || (entry.requiredSkill && unlockedSkills.includes(entry.requiredSkill));
            const isCopied = copiedCommand === entry.command;

            return (
              <div
                key={entry.command}
                className={`p-3 rounded-md border transition-colors ${
                  isUnlocked
                    ? 'bg-[#121215] border-[#27272A] hover:border-[#3F3F46]'
                    : 'bg-[#121215]/60 border-[#27272A] opacity-75'
                }`}
              >
                {/* Command Title & Noise level */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#10B981]">
                      {entry.command}
                    </span>
                    <span className="text-xs text-[#A1A1AA]">
                      // {entry.categoryLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {entry.noiseLevel === 'Quiet' && (
                      <Badge variant="green" size="sm">QUIET NOISE</Badge>
                    )}
                    {entry.noiseLevel === 'Medium' && (
                      <Badge variant="amber" size="sm">MEDIUM NOISE</Badge>
                    )}
                    {entry.noiseLevel === 'Loud' && (
                      <Badge variant="crimson" size="sm">LOUD NOISE</Badge>
                    )}
                  </div>
                </div>

                {/* Plain purpose */}
                <p className="text-[#FAFAFA] text-xs font-semibold mb-1 break-words leading-relaxed">
                  {entry.purpose}
                </p>

                {/* When to use it */}
                <div className="text-xs text-[#D4D4D8] mb-2 leading-relaxed break-words">
                  <strong className="text-[#38BDF8]">When to use:</strong> {entry.whenToUse}
                </div>

                {/* Example with Copy Example button (R1: never auto-executes) */}
                <div className="bg-[#09090B] border border-[#27272A] rounded p-2 flex items-center justify-between gap-2 mb-2">
                  <code className="text-[#10B981] text-xs font-bold break-all">
                    {entry.example}
                  </code>
                  <Button
                    variant={isCopied ? 'primary' : 'secondary'}
                    size="sm"
                    icon={isCopied ? <Check size={12} /> : <Copy size={12} />}
                    onClick={() => handleCopyExample(entry.example, entry.command)}
                    className="text-xs py-1 px-2.5 shrink-0"
                  >
                    {isCopied ? 'Copied' : 'Copy Example'}
                  </Button>
                </div>

                {/* Noise reason & mistakes */}
                <div className="text-xs text-[#A1A1AA] space-y-1">
                  <div>• Telemetry impact: {entry.noiseReason}</div>
                  {entry.commonMistakes.length > 0 && (
                    <div>• Watch out: {entry.commonMistakes[0]}</div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
