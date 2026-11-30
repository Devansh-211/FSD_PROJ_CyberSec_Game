// src/engine/geminiHydrator.ts
// Section 16 — Gemini API Content Enrichment & Fallback Architecture

import { OracleSolver } from './oracle';
import type { OperationState } from './types';

export interface GeminiEnrichmentResult {
  executiveBriefing: string;
  memos: Array<{ title: string; sender: string; recipient: string; date: string; content: string }>;
  npcDialogues: Record<string, string>;
  dualHatRemediationGuidance: string[];
  isAIGenerated: boolean;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
  enabled: boolean;
}

const STORAGE_KEY_GEMINI_KEY = 'phantom_gemini_api_key';
const STORAGE_KEY_GEMINI_ENABLED = 'phantom_gemini_enabled';

export function getStoredGeminiKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(STORAGE_KEY_GEMINI_KEY) || '';
}

export function setStoredGeminiKey(key: string): void {
  if (typeof window === 'undefined') return;
  if (!key) {
    localStorage.removeItem(STORAGE_KEY_GEMINI_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY_GEMINI_KEY, key.trim());
  }
}

export function isGeminiEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(STORAGE_KEY_GEMINI_ENABLED) === 'true';
}

export function setGeminiEnabled(val: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY_GEMINI_ENABLED, val ? 'true' : 'false');
}

/**
 * Validates generated content for safety and authenticity
 */
function sanitizeAndValidateResponse(rawText: string): GeminiEnrichmentResult | null {
  try {
    // Extract JSON block if wrapped in markdown
    const jsonMatch = rawText.match(/```json([\s\S]*?)```/) || rawText.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : rawText;
    const parsed = JSON.parse(jsonStr.trim());

    if (!parsed || typeof parsed !== 'object') return null;

    // Safety checks: Reject any real external domains or executable shellcode
    const forbiddenPatterns = [/google\.com/i, /microsoft\.com/i, /apple\.com/i, /amazon\.com/i, /\\x[0-9a-f]{2}/i];
    const textBlob = JSON.stringify(parsed);
    for (const pat of forbiddenPatterns) {
      if (pat.test(textBlob)) {
        return null;
      }
    }

    return {
      executiveBriefing: String(parsed.executiveBriefing || ''),
      memos: Array.isArray(parsed.memos) ? parsed.memos : [],
      npcDialogues: typeof parsed.npcDialogues === 'object' && parsed.npcDialogues ? parsed.npcDialogues : {},
      dualHatRemediationGuidance: Array.isArray(parsed.dualHatRemediationGuidance) ? parsed.dualHatRemediationGuidance : [],
      isAIGenerated: true,
    };
  } catch {
    return null;
  }
}

/**
 * Attempts Gemini API generation with deterministic algorithmic fallback
 */
export async function enrichTargetWithGemini(
  targetCompany: string,
  industry: string,
  crownJewel: string,
  apiKeyOverride?: string
): Promise<GeminiEnrichmentResult> {
  const apiKey = apiKeyOverride || getStoredGeminiKey();
  const enabled = isGeminiEnabled();

  // If no API key or disabled, immediately return algorithmic content (zero delay)
  if (!apiKey || !enabled) {
    return getAlgorithmicFallback(targetCompany, industry, crownJewel);
  }

  const systemInstruction = `
You are an educational cybersecurity narrative designer for GRIDSHIELD // OS.
RULES (MANDATORY & NON-NEGOTIABLE):
1. ALL entities (company, employees, domains, subnets) are 100% FICTIONAL.
2. Do NOT use real company names, real people, or real domains. Use fictional names (e.g., .corp, .internal).
3. Do NOT generate functional exploit code, malware, or shellcode.
4. Do NOT generate real credentials or private keys.
5. Focus on EDUCATIONAL realism explaining attack paths and defensive hardening.
6. Return ONLY a valid JSON object matching the requested schema.
`;

  const prompt = `
Generate in-world operational intel for a simulated authorized penetration test:
- Target Company: "${targetCompany}"
- Industry Sector: "${industry}"
- Crown Jewel Objective: "${crownJewel}"

Return JSON matching this exact structure:
{
  "executiveBriefing": "2-3 sentences explaining the authorized red team scope and test rules",
  "memos": [
    {
      "title": "Internal IT Memo / Incident Warning",
      "sender": "IT Security Lead",
      "recipient": "All Employees",
      "date": "2026-10-14",
      "content": "Realistic corporate memo with subtle operational clues"
    }
  ],
  "npcDialogues": {
    "admin": "Quote from sysadmin regarding recent system maintenance",
    "developer": "Quote from engineer about staging credentials or code deployment"
  },
  "dualHatRemediationGuidance": [
    "Immediate defensive fix 1",
    "Architectural hardening fix 2"
  ]
}
`;

  try {
    let candidateText: string | null = null;

    if (!apiKey) {
      // Attempt server-side proxy via /api/oracle if user is authenticated
      try {
        const proxyRes = await fetch('/api/oracle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `${systemInstruction}\n\n${prompt}`,
            model: 'gemini-2.5-flash',
          }),
        });
        if (proxyRes.ok) {
          const json = await proxyRes.json();
          candidateText = json.text;
        }
      } catch {
        // Fall back below
      }
    }

    if (!candidateText && apiKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000); // 6s timeout budget

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            { role: 'user', parts: [{ text: `${systemInstruction}\n\n${prompt}` }] }
          ],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
          }
        }),
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      }
    }

    if (!candidateText) {
      return getAlgorithmicFallback(targetCompany, industry, crownJewel);
    }

    const validated = sanitizeAndValidateResponse(candidateText);
    if (!validated) {
      return getAlgorithmicFallback(targetCompany, industry, crownJewel);
    }

    return validated;
  } catch {
    // Network error or timeout: seamlessly fall back without blocking gameplay
    return getAlgorithmicFallback(targetCompany, industry, crownJewel);
  }
}

/**
 * 100% Offline Algorithmic Fallback Generator
 */
export function getAlgorithmicFallback(targetCompany: string, industry: string, crownJewel: string): GeminiEnrichmentResult {
  return {
    executiveBriefing: `Authorized black-box red team assessment targeting ${targetCompany} (${industry}). Operators are authorized to probe perimeter endpoints, map internal network topologies, and validate objective controls without disrupting production workloads.`,
    memos: [
      {
        title: 'MANDATORY: Multi-Factor Authentication Rollout Notice',
        sender: 'SecOps Team <secops@target.internal>',
        recipient: 'All Engineering & Ops Personnel',
        date: '2026-10-12',
        content: `Reminder: Perimeter SSH and admin web gateways are undergoing staging migration. Temporary bypass credentials must not be stored in unencrypted scratchpads or public web roots.`
      },
      {
        title: 'Quarterly Infrastructure Maintenance Window',
        sender: 'DevOps Lead <devops@target.internal>',
        recipient: 'Infrastructure Distribution Group',
        date: '2026-10-15',
        content: `Database backups and staging API configurations have been rotated. Ensure /var/www backups are purged post-deployment.`
      }
    ],
    npcDialogues: {
      admin: "We noticed unexpected SYN sweeps last night, but logged them as routine perimeter monitoring.",
      developer: "Staging database credentials are synchronized with the primary cluster for testing."
    },
    dualHatRemediationGuidance: [
      "Eliminate cleartext credential files from shared volumes and enforce centralized secrets vaults.",
      "Implement zero-trust network microsegmentation between perimeter DMZ gateways and core database clusters.",
      "Enforce least-privilege sudoers policies with mandatory re-authentication."
    ],
    isAIGenerated: false
  };
}

/**
 * Interactive Terminal Oracle query interface with online Gemini reasoning
 * and robust offline educational concept analysis.
 */
export async function queryTerminalOracle(
  query: string,
  context?: { state?: OperationState }
): Promise<{ text: string; source: 'gemini' | 'algorithmic' | 'oracle' }> {
  const q = query.trim().toLowerCase();

  // 1. Tactical Next-Step Oracle Solver invocation
  if (!q || q === 'hint' || q === 'next' || q === 'step' || q === 'advice') {
    if (context?.state) {
      const step = OracleSolver.nextOptimalStep(context.state);
      let text = `[TACTICAL OBJECTIVE: ${step.label}]\nAction Kind: ${step.kind}\nGuidance: ${step.explanation}`;
      if (step.command) {
        text += `\nRecommended Command: ${step.command}`;
      }
      return { text, source: 'oracle' };
    }
    return {
      text: 'Tactical Oracle requires an active operation context or specific query topic (e.g. "oracle nmap", "oracle sqli", "oracle defense"). Deploy an operation or specify a query.',
      source: 'oracle'
    };
  }

  // 2. Online Gemini Query (if key configured and enabled)
  const apiKey = getStoredGeminiKey();
  const enabled = isGeminiEnabled();

  if (apiKey && enabled) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);

      const systemInstruction = `You are the PHANTOM // OS Terminal Oracle, an educational cybersecurity tactical advisor and MITRE ATT&CK instructor.
RULES:
1. Provide concise, actionable, educational cybersecurity guidance (max 2-3 paragraphs or bullet points).
2. All entities, IPs, domains must be fictional (.internal, .corp, RFC 5737 documentation IPs).
3. Do NOT provide real malicious weaponized exploits, real shellcode, or malicious payload binaries.
4. Focus on authorized penetration testing methodology, simulated tool usage, and defensive countermeasures.`;

      const activeHost = context?.state?.hosts[context?.state?.activeHostId];
      const hostInfo = activeHost ? `\nActive Target: ${activeHost.hostname} (${activeHost.ip})` : '';
      const prompt = `User query: "${query}"${hostInfo}`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            { role: 'user', parts: [{ text: `${systemInstruction}\n\n${prompt}` }] }
          ],
          generationConfig: {
            temperature: 0.7,
          }
        }),
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidateText && candidateText.trim().length > 0) {
          return { text: candidateText.trim(), source: 'gemini' };
        }
      }
    } catch {
      // Seamless fallback to offline educational guidance
    }
  }

  // 3. Offline Educational Cybersecurity Guidance
  return {
    text: getEducationalConceptGuidance(q),
    source: 'algorithmic'
  };
}

/**
 * Match keywords with word boundary checks or substring matching for paths/symbols
 */
function matchesKeyword(text: string, keywords: string[]): boolean {
  const norm = text.toLowerCase();
  return keywords.some(keyword => {
    const kw = keyword.toLowerCase();
    if (kw.includes('/') || kw.includes('*') || kw.includes(' ')) {
      return norm.includes(kw);
    }
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9_])${escaped}([^a-zA-Z0-9_]|$)`, 'i');
    return regex.test(norm);
  });
}

/**
 * Educational cybersecurity guidance dictionary for offline terminal oracle queries
 */
function getEducationalConceptGuidance(query: string): string {
  const q = query.toLowerCase().trim();

  // 1. Privilege Escalation & Sudo Auditing (Evaluated before general port recon so 'porthack' is not shadowed by 'port')
  if (matchesKeyword(q, ['porthack', 'root', 'privesc', 'privilege', 'privileges', 'sudo'])) {
    return `[CONCEPT: PRIVILEGE ESCALATION & SUDO AUDITING]
- Purpose: Elevate execution privileges from an unprivileged user account to root/administrator using legitimate misconfigurations rather than arcade shortcuts (PortHack is disabled in Educational Sandbox mode).
- Authentic Terminal Syntax:
  * "sudo -l"                : Check allowed sudo commands and NOPASSWD entries for current user.
  * "sudo su"                : Switch to root shell if authorized in /etc/sudoers.
  * "sudo cat /root/flag.txt": Execute authorized administrative file read directly.
- Defensive Hardening: Implement principle of least privilege, enforce sudo re-authentication, remove wildcard NOPASSWD rules, and audit SUID binaries.`;
  }

  // 2. Secure Shell (SSH) Access & Authentication (Evaluated before credential cracking so 'SSHcrack' is not shadowed by 'crack')
  if (matchesKeyword(q, ['sshcrack', 'ssh', 'sshd', 'openssh'])) {
    return `[CONCEPT: SECURE SHELL (SSH) ACCESS & AUTHENTICATION]
- Purpose: Port 22 provides encrypted remote terminal management. (SSHcrack is disabled in Educational Sandbox mode; authenticate with recovered credentials instead.)
- Authentic Terminal Syntax:
  * "nmap <ip>"              : Verify port 22/tcp (ssh) is open and check OpenSSH banner version.
  * "grep -i password <file>": Search local workspace files for exposed credentials.
  * "ssh <user@host>"        : Establish authenticated interactive shell session using recovered credentials.
- Defensive Hardening: Disable password authentication in sshd_config, enforce ed25519 public keys, restrict SSH ingress via firewall allowlists, and deploy Fail2ban.`;
  }

  // 3. File Transfer & Lateral Pivoting
  if (matchesKeyword(q, ['ftpbounce', 'ftp', 'vsftpd', 'chisel', 'scp'])) {
    return `[CONCEPT: FILE TRANSFER & LATERAL PIVOTING]
- Purpose: Transfer loot securely and pivot across segmented subnets (FTPBounce is disabled in Educational Sandbox mode).
- Authentic Terminal Syntax:
  * "nmap -sV <ip>"          : Enumerate exposed file transfer or proxy ports.
  * "chisel <args>"          : Establish reverse SOCKS5 tunnel into internal subnets.
  * "scp <remote_path>"      : Exfiltrate authorized proof artifacts with integrity verification.
- Defensive Hardening: Disable cleartext FTP in favor of SFTP/FTPS, restrict outbound SOCKS/WebSocket proxies, and enforce network microsegmentation.`;
  }

  // 4. Web Server Enumeration & HTTP Services (Evaluated so 'WebServerWorm' / 'http' is not shadowed or misclassified)
  if (matchesKeyword(q, ['webserverworm', 'webserver', 'http', 'https', 'nginx', 'apache', 'worm', 'curl'])) {
    return `[CONCEPT: WEB SERVER ENUMERATION & HTTP SERVICES]
- Purpose: Port 80/443 hosts HTTP web applications and REST endpoints that may expose sensitive paths or backup files (WebServerWorm is disabled in Educational Sandbox mode).
- Authentic Terminal Syntax:
  * "curl http://<ip>/robots.txt"     : Inspect disallowed administrative or backup paths.
  * "curl http://<ip>/config.php.bak" : Check for leaked backup configuration files in webroot.
- Defensive Hardening: Keep web server daemons patched, block serving .bak/.env/dotfiles, deploy Web Application Firewalls (WAF), and enforce HTTPS/TLS.`;
  }

  // 5. Simple Mail Transfer Protocol (SMTP) Enumeration
  if (matchesKeyword(q, ['smtpoverflow', 'smtp', 'postfix', 'sendmail'])) {
    return `[CONCEPT: SIMPLE MAIL TRANSFER PROTOCOL (SMTP) ENUMERATION]
- Purpose: Port 25 routes email across Mail Transfer Agents (SMTPoverflow is disabled in Educational Sandbox mode).
- Authentic Terminal Syntax:
  * "nmap -sV <ip>"          : Fingerprint SMTP daemon version and open mail ports.
  * "cat <file> | grep @"    : Inspect local artifacts for employee email addresses and domains.
- Defensive Hardening: Deploy modern MTAs (Postfix) with ASLR, enforce STARTTLS, configure SPF/DKIM/DMARC, and close open mail relays.`;
  }

  // 6. SQL Injection & Database Auditing
  if (matchesKeyword(q, ['sql_memcorrupt', 'sqli', 'sql', 'database', 'injection'])) {
    return `[CONCEPT: SQL INJECTION & DATABASE AUDITING]
- Purpose: SQLi occurs when untrusted user input is directly concatenated into dynamic SQL queries without parameterized binding (SQL_MemCorrupt is disabled in Educational Sandbox mode).
- Authentic Terminal Syntax:
  * "curl http://<ip>/config.php.bak"    : Check exposed web configs for database connection strings.
  * "curl <url>?id=1' OR '1'='1"         : Test simulated web endpoint injection vectors.
- Defensive Hardening: Enforce parameterized queries / prepared statements across all database connectors, use least-privilege database user accounts, and deploy Web Application Firewalls (WAF).`;
  }

  // 7. Active Directory & Kerberoasting
  if (matchesKeyword(q, ['kerberoast', 'kerberos', 'ticket', 'spn', 'secretsdump', 'tgs', 'activedirectory'])) {
    return `[CONCEPT: ACTIVE DIRECTORY & KERBEROASTING]
- Purpose: Kerberoasting extracts encrypted Kerberos Service Tickets (TGS) for accounts with registered Service Principal Names (SPNs) and cracks them offline.
- Terminal Syntax:
  * "GetUserSPNs.py -request" : Request SPN tickets from the Active Directory domain controller.
  * "hash-identify <hash>"    : Confirm $krb5tgs$23$ format maps to hashcat mode 13100.
  * "secretsdump.py <ip>"     : Extract cached credentials and NTDS.dit hashes from domain host.
- Defensive Hardening: Use Group Managed Service Accounts (gMSA) with 128-character automatically rotated passwords, enforce AES-256 Kerberos encryption, and monitor Kerberos Event ID 4769 for RC4 ticket requests.`;
  }

  // 8. Credential Cracking & Hash Recovery
  if (matchesKeyword(q, ['hashcat', 'hash-identify', 'crack', 'password', 'passwords', 'hash', 'hashes', 'john'])) {
    return `[CONCEPT: CREDENTIAL CRACKING & HASH RECOVERY]
- Purpose: Classify unknown digests and recover plain-text credentials from captured password hashes (NTLM, MD5, SHA-256, Kerberos TGS) offline.
- Terminal Syntax:
  * "hash-identify <hash_or_file>"            : Identify the exact hash format and hashcat -m mode.
  * "hashcat -m 1000 hashes.ntlm rockyou.txt" : Crack Windows NTLM password hashes.
  * "hashcat -m 13100 kerberoast.txt rockyou.txt" : Crack Kerberoast TGS service tickets.
- Defensive Hardening: Enforce strong passwords (16+ chars), mandate multi-factor authentication (MFA), and replace weak algorithms with modern memory-hard key derivation functions (Argon2id, bcrypt).`;
  }

  // 9. Security Trace & Log Wiping Evasion
  if (matchesKeyword(q, ['trace', 'evasion', 'rm /log', '/log/*', 'access.log', 'rm', 'log', 'logs'])) {
    return `[CONCEPT: SECURITY TRACE & LOG AUDIT TELEMETRY]
- Purpose: Remote connections and log tampering emit SIEM alerts monitored by Blue Team analysts.
- Countermeasure & Investigation:
  * "logs <host>"            : (Blue Lab) Inspect host SIEM logs to spot adversary activity.
  * "rm /log/*"              : Simulated forensic log wipe (triggers EDR tamper risk in SOCEngine).
  * "exit"                   : Cleanly terminate remote SSH sessions.
- Defensive Hardening: Centralize log streaming to write-only SIEM repositories, implement File Integrity Monitoring (FIM) on /var/log, and configure real-time log deletion alerting.`;
  }

  // 10. Blue Team Incident Response & SOC Defense
  if (matchesKeyword(q, ['defense', 'soc', 'siem', 'mitre', 'incident', 'incidents', 'countermeasure', 'countermeasures', 'isolate', 'block', 'patch', 'revoke', 'inspect'])) {
    return `[CONCEPT: BLUE TEAM INCIDENT RESPONSE & SOC DEFENSE]
- Purpose: Real-time detection, investigation, containment, and eradication of unauthorized cyber intrusions across enterprise networks.
- Investigation & Countermeasure Commands:
  * "logs <host>"      : Inspect SIEM security logs on a host to find attacker IPs, CVEs, or accounts.
  * "ps <host>"        : Inspect active processes on a host to locate rogue PIDs.
  * "inspect <id>"     : Review incident dossier and raw telemetry.
  * "block <ip>"       : Drop attacking IP address at edge perimeter firewalls.
  * "isolate <host>"   : Quarantine compromised enterprise host from internal VLAN.
  * "reconnect <host>" : Restore sanitized host after remediation.
  * "patch <cve>"      : Apply security hotfixes to remediate exploited vulnerabilities.
  * "revoke <user>"    : Terminate hijacked sessions and rotate compromised user credentials.
  * "kill <pid>"       : Terminate active malicious reverse shells and encryption daemons.`;
  }

  // 11. Process Lifecycle & Resource Management
  if (matchesKeyword(q, ['kill', 'pid', 'pids', 'process', 'processes', 'ps', 'jobs', 'stop'])) {
    return `[CONCEPT: PROCESS LIFECYCLE & RESOURCE MANAGEMENT]
- Purpose: Inspect running tasks/processes, manage compute jobs, or terminate malicious processes.
- Terminal Syntax:
  * "jobs" | "fg"      : List or foreground running offline compute and cracking jobs.
  * "ps <host>"        : Inspect Blue Lab host processes to identify rogue PIDs.
  * "kill <pid>"       : Terminate a malicious Blue Lab process PID.
  * "kill <job_id>"    : Abort a long-running offline compute or crack job.
- Defensive Hardening: Monitor process ancestry (PPID/PID) for unauthorized forks, restrict script execution via AppLocker, and kill anomalous shells.`;
  }

  // 12. System Memory Budgeting & Concurrency
  if (matchesKeyword(q, ['ram', 'memory', 'oom', 'concurrency'])) {
    return `[CONCEPT: SYSTEM MEMORY BUDGETING & RIG TIER CONCURRENCY]
- Purpose: Hardware Rig Tiers (CPU/GPU/RAM/Uplink/Storage) determine concurrent SSH sessions, port scan range, and GPU cracking throughput.
- Guidance:
  * Check active hardware capabilities and upgrade components in RIG & SKILLS.
  * Terminate idle background compute jobs with "kill <job_id>" to free CPU slots.`;
  }

  // 13. Reconnaissance & Port Discovery
  if (matchesKeyword(q, ['nmap', 'scan', 'scans', 'scanning', 'probe', 'probes', 'probing', 'port', 'ports', 'recon', 'reconnaissance'])) {
    return `[CONCEPT: RECONNAISSANCE & PORT DISCOVERY]
- Purpose: Network mapping identifies active hosts, open listening ports, and exposed service banners.
- Terminal Syntax:
  * "nmap [-sS|-sV] <ip>"    : Perform SYN stealth sweeps and identify service versions.
  * "nc -zv <ip> <port>"     : Verify individual TCP port reachability.
- Defensive Hardening: Close unneeded service ports, deploy host firewalls (iptables/ufw), and configure intrusion detection systems (Snort/Suricata) to alert on SYN sweeps.`;
  }

  // Generic fallback response
  return `[TERMINAL ORACLE // EDUCATIONAL INTELLIGENCE]
Query: "${query}"

Structured Guidance:
- Reconnaissance: Use "nmap <ip>", "curl <url>", "ls", "cat", and "grep" to enumerate exposed ports, configs, and credentials.
- Exploitation & Escalation: Classify hashes with "hash-identify", crack with "hashcat", authenticate via "ssh <user>@<ip>", and audit privileges via "sudo -l" or "GetUserSPNs.py".
- Blue Team Defense: Switch to BLUE LAB to inspect logs/processes ("logs <host>", "ps <host>", "inspect <id>") and mitigate threats with "block", "isolate", "patch", "revoke", and "kill".

Tip: Enter "oracle" or "ask" with no arguments during an operation to receive tactical next-step guidance from the solver.`;
}
