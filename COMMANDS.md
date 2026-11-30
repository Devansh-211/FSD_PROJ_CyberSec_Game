# GRIDSHIELD // OS — Operator Command Reference Manual

```
   ____ ____  ___ ____  ____  _   _ ___ _____ _     ____  
  / ___|  _ \|_ _|  _ \/ ___|| | | |_ _| ____| |   |  _ \ 
 | |  _| |_) || || | | \___ \| |_| || ||  _| | |   | | | |
 | |_| |  _ < | || |_| |___) |  _  || || |___| |___| |_| |
  \____|_| \_\___|____/|____/|_| |_|___|_____|_____|____/ 
```

Welcome to the **GRIDSHIELD // OS** terminal command manual. Every tool is safely simulated in a deterministic client-side environment. This reference details supported syntax, operational noise ratings, required privilege tiers, and practical examples.

---

## Command Matrix Summary

| Command | Category | Privilege Required | Noise Level (Heat) | Description |
|---------|----------|-------------------|-------------------|-------------|
| `nmap` | Reconnaissance | User | +15% Network | Network port scanner & service banner grabber |
| `curl` | Reconnaissance | User | +5% Network | HTTP request client for web APIs and webroots |
| `dig` / `whois` | Reconnaissance | User | +3% Network | DNS lookup and domain registration inquiry |
| `ls` | Local System | User | +0% Stealth | Directory file listing with permissions |
| `cat` | Local System | User | +0% Stealth | Print file contents to terminal |
| `grep` | Local System | User | +0% Stealth | Pattern search across files |
| `find` | Local System | User | +0% Stealth | Recursive file and directory search |
| `whoami` | Local System | User | +0% Stealth | Display active session identity |
| `id` | Local System | User | +0% Stealth | Display UID, GID, and group memberships |
| `ps` | Local System | User | +0% Stealth | Active process table snapshot |
| `sudo` | PrivEsc | User / Root | +10% Host | Execute commands with administrative authority |
| `ssh` | Lateral Pivot | User / Credential | +8% Network | Establish encrypted remote shell tunnel |
| `hashcat` / `crack` | Credential Access | User | +0% Stealth | Offline password recovery against captured hashes |
| `mimikatz` | Credential Access | Admin / SYSTEM | +20% Host | Windows memory credential dumper |
| `secretsdump` | Credential Access | Domain Admin | +25% Host/ID | Impacket remote credential extractor |
| `bloodhound` | Active Directory | Domain User | +12% Network/ID | AD graph attack path enumerator |
| `chisel` / `pivot` | Lateral Pivot | User | +5% Network | Reverse SOCKS5 pivoting tunnel |
| `loot` / `facts` | Intel Vault | User | +0% Stealth | Display collected case board evidence |
| `compass` / `goals` | Mission Control | User | +0% Stealth | Inspect active objectives and kill chain stage |
| `soc` / `heat` | OpSec SIEM | User | +0% Stealth | Inspect defender detection telemetry |
| `help` / `?` | Help System | User | +0% Stealth | Goal-oriented interactive command guide |
| `clear` | Interface | User | +0% Stealth | Clear terminal screen buffer |

---

## Detailed Command Specifications

### 1. Network Reconnaissance

#### `nmap [flags] <target_ip_or_subnet>`
- **Description**: Probes target IPs for open ports, running protocols, service versions, and banners.
- **Flags**:
  - `-sS` / `-sT`: SYN/TCP connect scan.
  - `-sV`: Version detection.
  - `-p <ports>`: Specify ports (e.g., `-p 22,80,445` or `-p-`).
  - `--top-ports <n>`: Probe top N popular ports.
- **Noise / Heat**: +15% Network heat. Triggers SOC intrusion detection alerts if repeated.
- **Example**:
  ```bash
  nmap -sV 10.0.1.25
  nmap -p 22,80,445 10.0.1.0/24
  ```

#### `curl [flags] <url>`
- **Description**: Sends HTTP GET/POST requests to inspect web server responses, headers, and API responses.
- **Flags**:
  - `-i` / `-I`: Include HTTP response headers.
  - `-s`: Silent mode.
- **Noise / Heat**: +5% Network heat.
- **Example**:
  ```bash
  curl http://10.0.1.25/robots.txt
  curl -i http://10.0.1.25/api/v1/health
  ```

#### `dig <domain> [record_type]`
- **Description**: Performs DNS record queries against local simulated nameservers.
- **Example**:
  ```bash
  dig dc01.omega.corp
  dig -t MX omega.corp
  ```

---

### 2. Local Host Exploration & Virtual Filesystem

#### `ls [flags] [path]`
- **Description**: Lists files in the current or target directory.
- **Flags**:
  - `-l`: Long format showing permissions, user, size, date.
  - `-a`: Show hidden files (e.g., `.bash_history`, `.ssh`).
  - `-la`: Combined long listing including dotfiles.
- **Example**:
  ```bash
  ls -la /home/operator
  ls /var/www/html
  ```

#### `cat <path>`
- **Description**: Concatenates and prints file content. Automatically triggers intel extraction if credentials or flags are found.
- **Example**:
  ```bash
  cat notes.txt
  cat /etc/passwd
  cat /root/flag.txt
  ```

#### `grep <pattern> <file>`
- **Description**: Searches for regular expression or string patterns within target files.
- **Example**:
  ```bash
  grep -i "password" /var/www/html/config.php.bak
  grep "operator" /etc/passwd
  ```

#### `find <path> [options]`
- **Description**: Searches the filesystem hierarchy for files matching name or permission criteria.
- **Example**:
  ```bash
  find / -name "*.txt" 2>/dev/null
  find / -perm -4000 2>/dev/null   # SUID binaries
  ```

---

### 3. Lateral Movement & Pivoting

#### `ssh <user>@<host>`
- **Description**: Connects to a target host using discovered credentials or authorized SSH keys.
- **Noise / Heat**: +8% Network heat.
- **Example**:
  ```bash
  ssh operator@10.0.1.25
  ssh admin@dc01.corp
  ```

#### `chisel <server|client> [args]`
- **Description**: Deploys lightweight TCP/UDP tunnels for pivoting across segmented internal subnets.
- **Example**:
  ```bash
  chisel client 10.0.1.25:8080 R:socks
  ```

---

### 4. Privilege Escalation

#### `sudo [flags] <command>`
- **Description**: Executes a command with elevated superuser privileges. Requires sudoers entry.
- **Flags**:
  - `-l`: List allowed (and forbidden) commands for the invoking user.
  - `-i`: Open administrative root interactive shell.
- **Noise / Heat**: +10% Host heat.
- **Example**:
  ```bash
  sudo -l
  sudo cat /root/flag.txt
  sudo -i
  ```

---

### 5. Active Directory & Credential Extraction

#### `bloodhound [flags]`
- **Description**: Queries Active Directory LDAP/RPC endpoints to calculate shortest attack paths to Domain Admin.
- **Noise / Heat**: +12% Network/Identity heat.
- **Example**:
  ```bash
  bloodhound --collectionmethod All -d omega.corp
  ```

#### `mimikatz [command]`
- **Description**: Interrogates Windows Local Security Authority Subsystem Service (LSASS) process memory.
- **Example**:
  ```bash
  mimikatz "sekurlsa::logonpasswords"
  mimikatz "lsadump::sam"
  ```

#### `hashcat [mode] <hash> [wordlist]` / `crack <hash>`
- **Description**: Performs offline dictionary recovery against captured NTLM, MD5, or SHA256 hashes.
- **Noise / Heat**: 0% (Operates offline on operator workstation).
- **Example**:
  ```bash
  crack 8846f7eaee8fb117ad06bdd830b7586c
  hashcat -m 1000 ntlm_hashes.txt /usr/share/wordlists/rockyou.txt
  ```

---

### 6. Built-in Intelligence & Mission Guides

- `loot`: Opens the Evidence Case Board displaying discovered credentials, IPs, and flags.
- `compass`: Highlights active objectives, completed milestones, and recommended next steps.
- `soc`: Displays defender SIEM detection heat breakdown (Network, Host, Identity) and alert feed.
- `help [command]`: Goal-oriented interactive assistant explaining what commands do, when to use them, and why.
- `clear`: Flushes the terminal view.
