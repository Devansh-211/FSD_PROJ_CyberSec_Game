# GRIDSHIELD // OS — MITRE ATT&CK® & Educational Technique Catalog

```
  _____ _____ ____ _   _ _   _ ___ ___  _   _ _____ ____  
 |_   _| ____/ ___| | | | \ | |_ _/ _ \| | | | ____/ ___| 
   | | |  _|| |   | |_| |  \| || | | | | | | |  _| \___ \ 
   | | | |__| |___|  _  | |\  || | |_| | |_| | |___ ___) |
   |_| |_____\____|_| |_|_| \_|___\__\_\\___/|_____|____/ 
```

Every offensive cyber technique in **GRIDSHIELD // OS** maps to real-world threat actor behaviors documented in the **MITRE ATT&CK®** framework. In accordance with the dual-hat red/blue educational philosophy, each technique includes operational detection signals and authoritative defensive remediation guidance.

---

## 1. Reconnaissance (TA0043)

### T1595.001 — Active Scanning: Port Scanning
- **MITRE ID**: T1595.001
- **Kill Chain Stage**: Reconnaissance
- **Concept**: Threat actors probe target subnets using SYN packets and TCP handshakes to identify listening services, banner information, and protocol versions.
- **In-Game Command**: `nmap -sS -sV <target>`
- **Detection Signals**:
  - Unusually high volumes of SYN packets to sequential destination ports within short intervals.
  - Port scan heuristics in Zeek / Snort / Suricata IDS sensors.
- **Defensive Remediation**:
  - Implement external firewall ingress filters and drop unsolicited traffic.
  - Deploy honeypots (e.g. OpenCanary) to detect early scanning activity.
  - Restrict remote management interfaces behind Zero Trust Network Access (ZTNA) or an authenticated VPN.

---

## 2. Initial Access & Execution (TA0001 / TA0002)

### T1190 — Exploit Public-Facing Application
- **MITRE ID**: T1190
- **Kill Chain Stage**: Initial Access
- **Concept**: Exploiting unpatched software vulnerabilities, API authentication flaws, or web injection vectors on internet-facing perimeter servers to execute arbitrary code or bypass security boundaries.
- **In-Game Representation**: SQL injection (`sqli_union`), GraphQL introspection leak, exposed `.bak` configuration files.
- **Detection Signals**:
  - Web Application Firewall (WAF) anomaly alerts (e.g., `' OR '1'='1`, `UNION SELECT`).
  - Web server 500 error spikes and abnormal outbound process creation from `www-data` or `nginx`.
- **Defensive Remediation**:
  - Enforce parameterized SQL queries and Object-Relational Mapping (ORM) frameworks.
  - Strip backup (`.bak`, `.swp`, `.old`) files from production build pipelines.
  - Deploy a Web Application Firewall (WAF) with rate-limiting and OWASP Core Rule Set.

### T1566.002 — Phishing: Spearphishing Link
- **MITRE ID**: T1566.002
- **Kill Chain Stage**: Initial Access
- **Concept**: Sending targeted deceptive emails with spoofed senders and convincing pretexts (e.g., urgent IT MFA reset, executive wire transfer) to trick employees into providing credentials or running payloads.
- **In-Game Suite**: `SocialStudioSuite` (Spearphishing Campaign Builder)
- **Detection Signals**:
  - SPF, DKIM, and DMARC alignment failures on incoming emails.
  - Newly registered lookalike domains (`typocubing`) sending messages to internal corporate accounts.
- **Defensive Remediation**:
  - Enforce strict DMARC rejection policies (`p=reject`).
  - Deploy FIDO2/WebAuthn hardware security keys resistant to adversary-in-the-middle phishing.
  - Implement regular simulated phishing drills and security awareness training.

---

## 3. Persistence & Privilege Escalation (TA0003 / TA0004)

### T1548.003 — Abuse Elevation Control Mechanism: Sudo and Sudoers
- **MITRE ID**: T1548.003
- **Kill Chain Stage**: Privilege Escalation
- **Concept**: Misconfigurations in `/etc/sudoers` allowing unprivileged accounts to execute binaries as `root` without password verification (e.g., `NOPASSWD: ALL` or dangerous GTFOBins like `find`, `vim`, `cat`).
- **In-Game Command**: `sudo -l`, `sudo cat /root/flag.txt`
- **Detection Signals**:
  - Auditd records for `EXECVE` syscalls where `euid=0` invoked by non-root users.
  - Syslog entries logging `sudo` invocations with unexpected arguments.
- **Defensive Remediation**:
  - Eliminate blanket `NOPASSWD` authorization rules in `/etc/sudoers`.
  - Avoid granting sudo rights to interactive shells, text editors, or interpreter binaries.
  - Centralize Linux identity management via FreeIPA or Active Directory SSSD.

---

## 4. Credential Access (TA0006)

### T1552.001 — Unsecured Credentials: Credentials in Files
- **MITRE ID**: T1552.001
- **Kill Chain Stage**: Credential Access
- **Concept**: Cleartext credentials, API tokens, database connection strings, or SSH keys inadvertently stored in desktop scratchpads, configuration backups, or command histories.
- **In-Game Files**: `notes.txt`, `config.php.bak`, `.bash_history`
- **Detection Signals**:
  - File integrity monitoring (FIM) alerts on read access to known developer notes directories.
  - EDR process access tracking scanning for credential keywords.
- **Defensive Remediation**:
  - Prohibit hardcoded passwords; mandate centralized secrets vaults (HashiCorp Vault, CyberArk, AWS Secrets Manager).
  - Implement pre-commit hooks (e.g. `gitleaks`, `trufflehog`) to block committing secrets.

### T1558.003 — Steal or Forge Kerberos Tickets: Kerberoasting
- **MITRE ID**: T1558.003
- **Kill Chain Stage**: Credential Access / Lateral Movement
- **Concept**: Any authenticated domain user requests a Kerberos Ticket Granting Service (TGS) ticket for service accounts configured with Service Principal Names (SPNs). The encrypted ticket can be dumped and cracked offline without triggering account lockouts.
- **In-Game Command**: `Get-UserSPNs`, `hashcat -m 13100`
- **Detection Signals**:
  - Windows Event ID 4769 ("A Kerberos service ticket was requested") with RC4 encryption (`0x17`) requested in high frequency.
- **Defensive Remediation**:
  - Use Group Managed Service Accounts (gMSA) with automated 128-character password rotation.
  - Configure service accounts with AES-256 Kerberos encryption only (`0x12`).
  - Monitor Event ID 4769 requests for unusual ticket volumes.

### T1003.001 — OS Credential Dumping: LSASS Memory
- **MITRE ID**: T1003.001
- **Kill Chain Stage**: Credential Access
- **Concept**: Extracting plaintext passwords, NTLM password hashes, and Kerberos tickets directly from the Local Security Authority Subsystem Service (LSASS) process memory.
- **In-Game Tool**: `mimikatz`
- **Detection Signals**:
  - Sysmon Event ID 10 ("Process Access") targeting `lsass.exe` with `PROCESS_VM_READ` granted access.
  - Windows Defender Credential Guard alerts.
- **Defensive Remediation**:
  - Enable Windows Credential Guard (Virtualization-Based Security).
  - Restrict `SeDebugPrivilege` to Administrator accounts only.
  - Deploy Attack Surface Reduction (ASR) rule: *Block credential stealing from the Windows local security authority subsystem (lsass.exe)*.

---

## 5. Lateral Movement & Pivoting (TA0008)

### T1021.004 — Remote Services: SSH
- **MITRE ID**: T1021.004
- **Kill Chain Stage**: Lateral Movement
- **Concept**: Leveraging compromised passwords or private keys to log into internal network hosts over Secure Shell (SSH).
- **In-Game Command**: `ssh user@host`
- **Detection Signals**:
  - SSH logins originating from abnormal subnets or staging workstations.
  - Multiple failed SSH attempts followed by an immediate successful login.
- **Defensive Remediation**:
  - Enforce multi-factor authentication (MFA) on all SSH connections.
  - Disable password-based authentication; require FIDO2-backed hardware keys.
  - Segment internal networks using stateful microsegmentation.

### T1090.001 — Proxy: Internal Proxy / SOCKS Pivoting
- **MITRE ID**: T1090.001
- **Kill Chain Stage**: Lateral Movement
- **Concept**: Routing traffic through an already-compromised dual-homed machine to access protected internal subnets otherwise invisible to the external attacker.
- **In-Game Command**: `chisel client <pivot_host>`
- **Detection Signals**:
  - Long-lived outbound TCP tunnels to unclassified external IP addresses.
  - Subnet-to-subnet traffic flows that violate enterprise network architecture matrices.
- **Defensive Remediation**:
  - Enforce egress proxy filtering and inspect non-standard port traffic.
  - Isolate dual-homed bastion hosts with strict firewall boundary rules.

---

## 6. Collection & Exfiltration (TA0009 / TA0010)

### T1005 — Data from Local System
- **MITRE ID**: T1005
- **Kill Chain Stage**: Collection
- **Concept**: Searching filesystems and local database files to extract targeted crown jewel assets (e.g., customer PII, financial ledgers, intellectual property).
- **In-Game Crown Jewels**: `/var/data/manifest.db`, `/root/flag.txt`, `/opt/models/weights.bin`
- **Detection Signals**:
  - Data Loss Prevention (DLP) alerts monitoring bulk reads from designated sensitive directories.
- **Defensive Remediation**:
  - Encrypt sensitive data at rest using AES-256 with hardware security module (HSM) keys.
  - Implement role-based access control (RBAC) ensuring service accounts cannot read across tenancy lines.

---

*GRIDSHIELD // OS — Ethical Red Team Simulation and Dual-Hat Defensive Education.*
