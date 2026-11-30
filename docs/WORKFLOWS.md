# Cyber Operations Workflow Chains (D8 & D11)

Every command, tool, and technique in Phantom OS belongs to an explicit **Workflow Chain**. No technique is executed in isolation or as a single "magic" command. Each phase reflects real-world adversarial methodology and defensive triage principles.

---

## 1. Reconnaissance & Footprinting (`recon`)
*Goal*: External discovery, network perimeter mapping, and service fingerprinting without triggering alerting thresholds.

```mermaid
graph TD
    A[whois / dig: Domain & ASN Mapping] --> B[nmap -sn: ICMP/SYN Host Discovery]
    B --> C[nmap -sS -p-: Targeted Port Scan]
    C --> D[nmap -sV: Service Fingerprinting & Banner Grab]
    D --> E[curl -I: Web Tech & Header Audit]
```

### Steps:
1. **Domain & IP Intelligence (`whois`, `dig`)**
   - *Where this fits*: First step of external footprinting. Identifies target organization IP ranges, CIDRs, and name servers.
   - *You need first*: Target domain or public IP.
   - *Teaches*: OSINT, registrar records, ASN boundaries.
2. **Host Discovery (`nmap -sn`)**
   - *Where this fits*: Validates which hosts are up on a target subnet before initiating noisy port scans.
   - *You need first*: Target CIDR or IP range.
   - *Teaches*: Ping sweeps, firewall filtering, stealth reconnaissance.
3. **Targeted Port Scanning (`nmap -sS -p-`)**
   - *Where this fits*: Identifies open TCP/UDP sockets and accessible entry points.
   - *You need first*: Confirmed alive host.
   - *Teaches*: Half-open SYN scanning, port states (`open`, `filtered`, `closed`).
4. **Service Version Detection (`nmap -sV`)**
   - *Where this fits*: Probes open ports with service detection probes to determine daemon types and version strings.
   - *You need first*: List of open ports.
   - *Teaches*: Daemon signatures, banner grabbing, vulnerability assessment mapping.
5. **Web Header & Tech Audit (`curl -I`)**
   - *Where this fits*: Triage HTTP response headers (`Server`, `X-Powered-By`), cookies, and WAF rules.
   - *You need first*: Confirmed HTTP/HTTPS listening port.
   - *Teaches*: Web application fingerprinting and security headers.

---

## 2. Initial Access & Credential Pipeline (`access`)
*Goal*: Recovering, analyzing, and cracking authentication artifacts to obtain verified remote access.

```mermaid
graph TD
    A[Loot & File Triage: cat / ls] --> B[hash-identify: Format & Mode Detection]
    B --> C[wordlist builder: Contextual OSINT Mutation]
    C --> D[hashcat -m <mode>: Hardware Cracking Run]
    D --> E[ssh: Cryptographic Session Login]
```

### Steps:
1. **Loot & Evidence Triage (`cat`, `ls`)**
   - *Where this fits*: Uncover password hashes, shadow files, or configuration dumps.
   - *You need first*: Loot file captured from prior exfiltration or OSINT.
   - *Teaches*: File triage, regex pattern matching, credential extraction.
2. **Hash Identification (`hash-identify`)**
   - *Where this fits*: Required before cracking. Passing an invalid mode code to `hashcat` results in a fatal token length exception.
   - *You need first*: Extracted hash string from evidence.
   - *Teaches*: Digest length, salt formatting, MD5 vs SHA-256 vs NTLM vs Kerberos TGS.
3. **Contextual Wordlist Construction (`wordlist builder`)**
   - *Where this fits*: Transforms raw OSINT facts (target spouse names, pet names, company milestones) into mutated dictionaries.
   - *You need first*: Pinned OSINT facts from social engineering or dossier evidence.
   - *Teaches*: Human password creation heuristics, leet substitutions, targeted dictionary generation.
4. **Accelerated Cracking Run (`hashcat -m <mode>`)**
   - *Where this fits*: Cracks hashes using dedicated GPU rig cycles and rulesets.
   - *You need first*: Hash file, validated hash mode (`-m`), wordlist.
   - *Teaches*: GPU parallelism, attack modes (`0` for dict, `3` for mask), potfile caching.
5. **Authenticated Remote Session (`ssh`)**
   - *Where this fits*: Connects to remote endpoint with recovered credentials.
   - *You need first*: Target IP, open SSH port (22), username, cracked password.
   - *Teaches*: Host key verification (`known_hosts`), authentication timeouts, terminal sessions.

---

## 3. Privilege Escalation & Domain Dominance (`privesc`)
*Goal*: Elevating from unprivileged user access to local administrator or Active Directory Domain Admin.

```mermaid
graph TD
    A[linpeas / whoami: Local Privilege Audit] --> B[GetUserSPNs.py: Kerberoast Ticket Extraction]
    B --> C[hashcat -m 13100: TGS Offline Cracking]
    C --> D[sudo / psexec: Elevated Shell Session]
```

### Steps:
1. **Local Privilege Auditing (`linpeas`, `whoami /priv`)**
   - *Where this fits*: Enumerates misconfigured cronjobs, SUID binaries, and unquoted paths.
   - *You need first*: Low-privilege shell on target.
   - *Teaches*: Principle of Least Privilege, privilege boundaries.
2. **Kerberoasting (`GetUserSPNs.py`)**
   - *Where this fits*: Requests Kerberos TGS tickets for domain service accounts (e.g. MSSQL, IIS).
   - *You need first*: Valid domain user account, Domain Controller KDC access.
   - *Teaches*: Kerberos authentication protocol, Service Principal Names (SPNs).
3. **TGS Ticket Decryption (`hashcat -m 13100`)**
   - *Where this fits*: Cracks Kerberos 5 TGS ticket hashes offline without domain lockouts.
   - *You need first*: Exported ticket hash (`$krb5tgs$`).
   - *Teaches*: Offline Kerberos attacks, mode 13100 cracking.
4. **Administrative Execution (`sudo`, `psexec`)**
   - *Where this fits*: Spawns elevated root or SYSTEM terminal session.
   - *You need first*: Cracked service/admin credentials.
   - *Teaches*: Impersonation tokens, service execution.

---

## 4. Network Pivoting & Lateral Movement (`pivot`)
*Goal*: Navigating past segmentation barriers to reach isolated internal subnets.

```mermaid
graph TD
    A[ip route / ifconfig: Dual-Homed NIC Discovery] --> B[ssh -D / chisel: Dynamic SOCKS Tunnel]
    B --> C[proxychains nmap: Pivoted Internal Scan]
```

### Steps:
1. **Interface Discovery (`ip route`, `ifconfig`)**
   - *Where this fits*: Checks routing tables for multi-homed NICs bridging external and internal subnets.
   - *You need first*: Shell access on edge host.
   - *Teaches*: Dual-homed network architecture, perimeter zoning.
2. **Dynamic SOCKS Tunneling (`ssh -D`, `chisel`)**
   - *Where this fits*: Creates encrypted TCP tunnel routing local operator tools through the compromised edge host.
   - *You need first*: Valid SSH access on pivot node.
   - *Teaches*: SOCKS5 proxying, port forwarding, reverse tunnels.
3. **Proxied Internal Scanning (`proxychains nmap`)**
   - *Where this fits*: Scans internal database and domain subnets via tunnel.
   - *You need first*: Active SOCKS tunnel running.
   - *Teaches*: Tunnel latency, proxy chain constraints.

---

## 5. Covert Exfiltration (`exfil`)
*Goal*: Staging, verifying, and exfiltrating target deliverables without triggering DLP alarms.

```mermaid
graph TD
    A[tar -czf: Asset Staging & Compression] --> B[sha256sum: Integrity Checksum Verification]
    B --> C[scp / rsync: Covert Uplink Exfiltration]
```

### Steps:
1. **Asset Staging (`tar -czf`)**
   - *Where this fits*: Packages target files and directories into a compressed archive.
   - *You need first*: Read permissions on target artifacts.
   - *Teaches*: Data packaging and minimizing transmission footprint.
2. **Integrity Checksum (`sha256sum`)**
   - *Where this fits*: Calculates proof of data integrity for mission payout verification.
   - *You need first*: Staged archive file.
   - *Teaches*: Cryptographic message digests, chain of custody.
3. **Covert Uplink Exfiltration (`scp`, `rsync`)**
   - *Where this fits*: Transmits payload over encrypted uplink respecting network bandwidth limits.
   - *You need first*: Verified checksum, active operator receiver.
   - *Teaches*: Bandwidth throttling, egress filtering, DLP evasion.
