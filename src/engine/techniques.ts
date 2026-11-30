// src/engine/techniques.ts
// PHANTOM // OS — Comprehensive MITRE ATT&CK Technique Library

export type TechniqueDomain = 'recon' | 'web' | 'network' | 'identity' | 'privesc' | 'credaccess' | 'evasion' | 'exfil';
export type KillChainPhase = 'recon' | 'weaponize' | 'deliver' | 'exploit' | 'install' | 'c2' | 'action';

export interface NoiseProfile {
  network: number;   // 0 - 100
  host: number;      // 0 - 100
  identity: number;  // 0 - 100
  web: number;       // 0 - 100
  email: number;     // 0 - 100
}

export interface TechniqueRequirement {
  type: 'access' | 'credential' | 'fact' | 'tool' | 'position';
  value: string;
}

export interface TechniqueGrant {
  type: 'access' | 'credential' | 'fact' | 'loot' | 'objective';
  value: string;
  conditional?: boolean;
}

export interface Technique {
  id: string;
  name: string;
  domain: TechniqueDomain;
  mitre: {
    tactic: string;
    techniqueId: string;
    subtechniqueId?: string;
  };
  killChainPhase: KillChainPhase;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  requires: TechniqueRequirement[];
  grants: TechniqueGrant[];
  noise: NoiseProfile;
  timeCost: number; // Simulated execution seconds
  commands: string[];
  outputTemplate: string;
  failureTemplate: string;
  teaches: string;
  defensiveRemediation: string;
  cwe?: string;
  cvss?: number;
}

export const TECHNIQUE_CATALOG: Record<string, Technique> = {
  nmap_syn_scan: {
    id: 'nmap_syn_scan',
    name: 'SYN Stealth Port Scan',
    domain: 'recon',
    mitre: { tactic: 'Discovery', techniqueId: 'T1046' },
    killChainPhase: 'recon',
    difficulty: 1,
    description: 'Sends raw TCP SYN packets to target ports to identify open listening services without completing the 3-way handshake.',
    requires: [{ type: 'position', value: 'network_reach' }],
    grants: [{ type: 'fact', value: 'target.open_ports' }],
    noise: { network: 12, host: 0, identity: 0, web: 0, email: 0 },
    timeCost: 2,
    commands: ['nmap -sS', 'nmap', 'scan'],
    outputTemplate: 'PORT    STATE SERVICE  VERSION\n{{ports}}',
    failureTemplate: 'Failed to resolve host or host down (0 response packets received).',
    teaches: 'PORT_SCANNING',
    defensiveRemediation: 'Configure stateful firewall drop rules and enable IDS/IPS rate-limiting on incoming SYN floods.',
    cwe: 'CWE-200',
    cvss: 5.3,
  },

  curl_endpoint_fuzz: {
    id: 'curl_endpoint_fuzz',
    name: 'Web Directory & Asset Enumeration',
    domain: 'web',
    mitre: { tactic: 'Discovery', techniqueId: 'T1083' },
    killChainPhase: 'recon',
    difficulty: 1,
    description: 'Probes HTTP web server paths for unlinked files, backup archives (.bak, .old), configuration scripts, and robots.txt.',
    requires: [{ type: 'fact', value: 'target.open_ports' }],
    grants: [{ type: 'fact', value: 'web.discovered_files' }],
    noise: { network: 4, host: 0, identity: 0, web: 15, email: 0 },
    timeCost: 3,
    commands: ['curl', 'gobuster', 'dirb'],
    outputTemplate: '[+] Discovered: {{discovered_path}} (Status: 200 OK)',
    failureTemplate: '[-] 404 Not Found for requested web resource.',
    teaches: 'INFORMATION_DISCLOSURE',
    defensiveRemediation: 'Disallow directory listing, enforce strict Web Server virtual host configurations, and purge development backups.',
    cwe: 'CWE-538',
    cvss: 7.5,
  },

  sqli_union_basic: {
    id: 'sqli_union_basic',
    name: 'SQL Injection (UNION-Based)',
    domain: 'web',
    mitre: { tactic: 'Initial Access', techniqueId: 'T1190' },
    killChainPhase: 'exploit',
    difficulty: 2,
    description: 'Injects SQL clauses into unsanitized input parameters to query database tables and extract authentication records.',
    requires: [{ type: 'fact', value: 'web.vulnerable_param' }],
    grants: [{ type: 'credential', value: 'target.db_creds' }],
    noise: { network: 5, host: 8, identity: 0, web: 25, email: 0 },
    timeCost: 4,
    commands: ['sqlmap', 'exploit sqli'],
    outputTemplate: '[*] UNION query succeeded. Retrieved admin hash: {{hash}}',
    failureTemplate: '[-] Input sanitized or SQL syntax error without data reflection.',
    teaches: 'SQL_INJECTION',
    defensiveRemediation: 'Use parameterized queries (PreparedStatements) and ORMs with automatic query escaping.',
    cwe: 'CWE-89',
    cvss: 8.8,
  },

  path_traversal_read: {
    id: 'path_traversal_read',
    name: 'Directory Path Traversal (Arbitrary File Read)',
    domain: 'web',
    mitre: { tactic: 'Discovery', techniqueId: 'T1083' },
    killChainPhase: 'exploit',
    difficulty: 2,
    description: 'Supplies relative dot-dot-slash (../../) sequences to bypass webroot boundaries and read sensitive configuration or shadow files.',
    requires: [{ type: 'fact', value: 'web.download_endpoint' }],
    grants: [{ type: 'fact', value: 'host.system_files' }],
    noise: { network: 2, host: 10, identity: 0, web: 20, email: 0 },
    timeCost: 3,
    commands: ['curl', 'exploit traversal'],
    outputTemplate: '[+] Extracted file content:\n{{file_content}}',
    failureTemplate: '[-] 403 Forbidden: Path traversal sequence blocked by filter.',
    teaches: 'PATH_TRAVERSAL',
    defensiveRemediation: 'Resolve canonical paths via filesystem APIs and reject user input containing directory separators.',
    cwe: 'CWE-22',
    cvss: 7.5,
  },

  ssh_credential_login: {
    id: 'ssh_credential_login',
    name: 'Remote Service SSH Authentication',
    domain: 'network',
    mitre: { tactic: 'Lateral Movement', techniqueId: 'T1021.004' },
    killChainPhase: 'exploit',
    difficulty: 1,
    description: 'Establishes encrypted shell access to a target host using valid harvested credentials.',
    requires: [{ type: 'credential', value: 'target.user_cred' }, { type: 'fact', value: 'target.ssh_port' }],
    grants: [{ type: 'access', value: 'host.shell' }],
    noise: { network: 5, host: 12, identity: 15, web: 0, email: 0 },
    timeCost: 2,
    commands: ['ssh'],
    outputTemplate: 'Welcome to {{hostname}} (Ubuntu Linux)\n{{username}}@{{hostname}}:~$',
    failureTemplate: 'Permission denied (publickey,password). Failed login attempt logged to auth.log.',
    teaches: 'REMOTE_SERVICES',
    defensiveRemediation: 'Disable password-based SSH authentication, mandate hardware keys or certificates, and place SSH behind a jump host.',
    cwe: 'CWE-384',
    cvss: 6.8,
  },

  kerberoast_spn_extract: {
    id: 'kerberoast_spn_extract',
    name: 'Kerberoasting (TGS Ticket Extraction)',
    domain: 'identity',
    mitre: { tactic: 'Credential Access', techniqueId: 'T1558.003' },
    killChainPhase: 'exploit',
    difficulty: 3,
    description: 'Requests Kerberos TGS service tickets for Active Directory Service Principal Names (SPNs) encrypted with service account password hashes.',
    requires: [{ type: 'access', value: 'domain.domain_user' }],
    grants: [{ type: 'credential', value: 'domain.spn_ticket_hashes' }],
    noise: { network: 8, host: 5, identity: 22, web: 0, email: 0 },
    timeCost: 5,
    commands: ['GetUserSPNs.py', 'kerberoast'],
    outputTemplate: '[*] Extracted Kerberos TGS hash for {{spn}}:\n$krb5tgs$23$*{{username}}*{{domain}}*{{spn}}*{{hash}}',
    failureTemplate: '[-] No user accounts with ServicePrincipalNames discovered.',
    teaches: 'KERBEROASTING',
    defensiveRemediation: 'Use Group Managed Service Accounts (gMSA) with 128-bit random passwords rotated automatically by Active Directory.',
    cwe: 'CWE-522',
    cvss: 7.8,
  },

  hashcat_dictionary_crack: {
    id: 'hashcat_dictionary_crack',
    name: 'Offline Hash Cracking (Rule-Based Dictionary)',
    domain: 'credaccess',
    mitre: { tactic: 'Credential Access', techniqueId: 'T1110.002' },
    killChainPhase: 'weaponize',
    difficulty: 2,
    description: 'Executes high-speed offline cryptographic cracking of extracted NTLM, NetNTLMv2, or Kerberos ticket hashes.',
    requires: [{ type: 'credential', value: 'target.raw_hash' }],
    grants: [{ type: 'credential', value: 'target.cracked_password' }],
    noise: { network: 0, host: 0, identity: 0, web: 0, email: 0 }, // 100% offline! 0 OpSec noise
    timeCost: 6,
    commands: ['hashcat', 'john'],
    outputTemplate: '[+] STATUS: CRACKED!\n{{hash}} : {{password}}',
    failureTemplate: '[-] Exhausted wordlist. Password complexity exceeds current dictionary rules.',
    teaches: 'OFFLINE_CRACKING',
    defensiveRemediation: 'Enforce strong passphrase policies (16+ characters), prohibit dictionary words, and implement honey-hashes.',
    cwe: 'CWE-521',
    cvss: 6.5,
  },

  privesc_sudo_nopasswd: {
    id: 'privesc_sudo_nopasswd',
    name: 'Sudo Misconfiguration Privilege Escalation',
    domain: 'privesc',
    mitre: { tactic: 'Privilege Escalation', techniqueId: 'T1548.003' },
    killChainPhase: 'action',
    difficulty: 2,
    description: 'Exploits overly permissive /etc/sudoers rules allowing a standard user to execute binaries with root privileges without password confirmation.',
    requires: [{ type: 'access', value: 'host.shell' }],
    grants: [{ type: 'access', value: 'host.root' }],
    noise: { network: 0, host: 20, identity: 10, web: 0, email: 0 },
    timeCost: 2,
    commands: ['sudo -l', 'sudo su', 'sudo bash'],
    outputTemplate: 'Matching Defaults entries for {{username}}:\n    (ALL : ALL) NOPASSWD: ALL\nroot@{{hostname}}:/root#',
    failureTemplate: '[-] User {{username}} is not in the sudoers file. This incident will be reported.',
    teaches: 'SUDO_ESCALATION',
    defensiveRemediation: 'Adhere to least privilege in /etc/sudoers; specify exact binaries with full paths rather than wildcard commands.',
    cwe: 'CWE-250',
    cvss: 8.8,
  },

  dcsync_dump: {
    id: 'dcsync_dump',
    name: 'DCSync Domain Controller Secret Replication',
    domain: 'identity',
    mitre: { tactic: 'Credential Access', techniqueId: 'T1003.006' },
    killChainPhase: 'action',
    difficulty: 4,
    description: 'Simulates the Directory Replication Service Remote Protocol (MS-DRSR) to impersonate a domain controller and dump password hashes including krbtgt.',
    requires: [{ type: 'access', value: 'domain.admin_or_replicate_rights' }],
    grants: [{ type: 'loot', value: 'domain.krbtgt_hash' }],
    noise: { network: 25, host: 15, identity: 40, web: 0, email: 0 },
    timeCost: 7,
    commands: ['secretsdump.py', 'dcsync'],
    outputTemplate: '[*] Synchronizing Domain Secrets via DRSUAPI\nkrbtgt:502:aad3b435b51404eeaad3b435b51404ee:{{krbtgt_hash}}:::\nAdministrator:500:aad3b435b51404eeaad3b435b51404ee:{{admin_hash}}:::',
    failureTemplate: '[-] Access Denied: User lacks DS-Replication-Get-Changes-All extended access rights.',
    teaches: 'DCSYNC',
    defensiveRemediation: 'Audit Active Directory DACLs for Replicating Directory Changes permissions and alert on DRSUAPI RPC traffic from non-DC IPs.',
    cwe: 'CWE-285',
    cvss: 9.8,
  },

  jwt_alg_none_tamper: {
    id: 'jwt_alg_none_tamper',
    name: 'JWT Algorithm None Authentication Bypass',
    domain: 'web',
    mitre: { tactic: 'Defense Evasion', techniqueId: 'T1556' },
    killChainPhase: 'exploit',
    difficulty: 3,
    description: 'Modifies the JSON Web Token header to "alg": "none" and strips the signature, tricking backend microservices into accepting forged administrative claims.',
    requires: [{ type: 'fact', value: 'web.jwt_token' }],
    grants: [{ type: 'access', value: 'web.admin_session' }],
    noise: { network: 0, host: 5, identity: 20, web: 18, email: 0 },
    timeCost: 3,
    commands: ['jwt_forge', 'curl -H "Authorization: Bearer ..."'],
    outputTemplate: '[+] Token signature verified via alg=none fallback. Granted role: "System Administrator".',
    failureTemplate: '[-] 401 Unauthorized: Server rejected unsigned algorithm token.',
    teaches: 'JWT_SECURITY',
    defensiveRemediation: 'Explicitly enforce allowed signature algorithms (e.g. RS256) in JWT verification libraries and reject "none".',
    cwe: 'CWE-327',
    cvss: 8.2,
  },

  ssrf_internal_probe: {
    id: 'ssrf_internal_probe',
    name: 'Server-Side Request Forgery (SSRF)',
    domain: 'web',
    mitre: { tactic: 'Lateral Movement', techniqueId: 'T1090' },
    killChainPhase: 'exploit',
    difficulty: 3,
    description: 'Abuses a web application feature that fetches remote URLs to query internal cloud metadata services (169.254.169.254) or unexposed databases.',
    requires: [{ type: 'fact', value: 'web.url_fetch_param' }],
    grants: [{ type: 'fact', value: 'internal.cloud_metadata' }],
    noise: { network: 10, host: 8, identity: 0, web: 22, email: 0 },
    timeCost: 4,
    commands: ['curl -d "url=http://169.254.169.254/..."', 'exploit ssrf'],
    outputTemplate: '[+] Internal HTTP response received:\n{"AccessKeyId": "{{key_id}}", "SecretAccessKey": "{{secret_key}}", "Token": "{{token}}"}',
    failureTemplate: '[-] Connection timed out or internal IP filtered by URL validation filter.',
    teaches: 'SSRF',
    defensiveRemediation: 'Use strict IP allowlists for outgoing requests, enforce IMDSv2 (session tokens) for cloud metadata, and block link-local 169.254.0.0/16.',
    cwe: 'CWE-918',
    cvss: 8.6,
  },

  log_cleaning_shred: {
    id: 'log_cleaning_shred',
    name: 'Indicator Removal & Log Sanitization',
    domain: 'evasion',
    mitre: { tactic: 'Defense Evasion', techniqueId: 'T1070' },
    killChainPhase: 'action',
    difficulty: 2,
    description: 'Purges command history (.bash_history), cleans authentication records (/var/log/auth.log), and zeroes access logs to lower host detection heat.',
    requires: [{ type: 'access', value: 'host.shell' }],
    grants: [{ type: 'fact', value: 'system.logs_cleaned' }],
    noise: { network: 0, host: -25, identity: -10, web: 0, email: 0 }, // Lowers heat!
    timeCost: 3,
    commands: ['shred -u /var/log/auth.log', 'history -c'],
    outputTemplate: '[*] Host indicators purged: /var/log/auth.log shredded, bash history cleared. (-25 Host Heat)',
    failureTemplate: '[-] Permission denied: Cannot modify system log files without root privileges.',
    teaches: 'INDICATOR_REMOVAL',
    defensiveRemediation: 'Ship system and authentication logs off-host in real-time via append-only remote syslog or SIEM collectors.',
    cwe: 'CWE-117',
    cvss: 4.0,
  }
};
