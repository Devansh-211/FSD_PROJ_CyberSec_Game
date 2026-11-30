// src/engine/hydrator.ts
// Algorithmic offline hydrator for company names, NPC identities, and virtual filesystems

import { SeededRandom, parseShareableSeed, generateShareableSeed } from './prng';

export interface GeneratedCompany {
  name: string;
  domain: string;
  industry: string;
  subnetBase: string;
  archetype: 'small_office' | 'enterprise_ad' | 'cloud_native' | 'hybrid';
}

export interface GeneratedNPC {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: string;
  department: string;
  isAdmin: boolean;
  clearanceLevel: number;
}

export class ContentHydrator {
  private rng: SeededRandom;

  constructor(rngOrSeed: SeededRandom | string) {
    if (typeof rngOrSeed === 'string') {
      this.rng = new SeededRandom(rngOrSeed);
    } else {
      this.rng = rngOrSeed;
    }
  }

  /**
   * Generates a realistic company entity
   */
  public generateCompany(): GeneratedCompany {
    const r = this.rng.fork('company');

    const adjectives = ['Swift', 'Apex', 'Iron', 'Quantum', 'Vanguard', 'Hyperion', 'Aether', 'Cobalt', 'Meridian', 'Vector', 'Omni', 'Cerberus', 'Nexus', 'Vertex', 'Titan'];
    const nouns = ['Peak', 'Edge', 'Forge', 'Net', 'Bridge', 'Logic', 'Systems', 'Data', 'Point', 'Security', 'Dynamics', 'Works', 'Scale', 'Link', 'Cloud'];
    const suffixes = ['Corp', 'Inc', 'Solutions', 'Technologies', 'Holdings', 'Financial', 'Logistics', 'Aerospace', 'Healthcare', 'Global'];

    const industries = [
      { name: 'FinTech & Banking', archetype: 'enterprise_ad' as const },
      { name: 'Supply Chain & Logistics', archetype: 'small_office' as const },
      { name: 'Aerospace & Defense', archetype: 'hybrid' as const },
      { name: 'Cloud SaaS Infrastructure', archetype: 'cloud_native' as const },
      { name: 'Biotech & Health Sciences', archetype: 'enterprise_ad' as const },
    ];

    const ind = r.choice(industries);
    const adj = r.choice(adjectives);
    const noun = r.choice(nouns);
    const suffix = r.choice(suffixes);

    const name = `${adj}${noun} ${suffix}`;
    const cleanPrefix = `${adj}${noun}`.toLowerCase();
    const domain = `${cleanPrefix}.corp`;
    const octet = r.int(10, 200);

    return {
      name,
      domain,
      industry: ind.name,
      subnetBase: `10.${octet}`,
      archetype: ind.archetype,
    };
  }

  /**
   * Generates employee NPCs within the company
   */
  public generateNPCs(companyDomain: string, count: number = 6): GeneratedNPC[] {
    const r = this.rng.fork('npcs');

    const firstNames = ['Marcus', 'Elena', 'David', 'Sarah', 'Alex', 'Rachel', 'Devon', 'Chloe', 'Nathan', 'Aria', 'Julian', 'Sofia', 'Lucas', 'Priya', 'Kenji'];
    const lastNames = ['Vance', 'Chen', 'Miller', 'Blackwood', 'Patel', 'Novak', 'Tanaka', 'Ross', 'Foster', 'Mercer', 'Hayden', 'Kowalski', 'Zhang', 'Sterling', 'Brooks'];

    const departments = [
      { dept: 'IT Infrastructure', role: 'Systems Administrator', admin: true },
      { dept: 'Software Engineering', role: 'Senior Backend Engineer', admin: false },
      { dept: 'Finance & Accounting', role: 'Treasury Analyst', admin: false },
      { dept: 'Human Resources', role: 'People Operations Coordinator', admin: false },
      { dept: 'Executive Management', role: 'Chief Information Officer', admin: true },
      { dept: 'DevOps & Cloud', role: 'Site Reliability Engineer', admin: true },
    ];

    const npcs: GeneratedNPC[] = [];

    for (let i = 0; i < count; i++) {
      const first = r.choice(firstNames);
      const last = r.choice(lastNames);
      const deptObj = departments[i % departments.length];

      const username = `${first[0].toLowerCase()}.${last.toLowerCase()}`;
      const email = `${username}@${companyDomain}`;

      npcs.push({
        id: `npc_${i + 1}`,
        fullName: `${first} ${last}`,
        username,
        email,
        role: deptObj.role,
        department: deptObj.dept,
        isAdmin: deptObj.admin,
        clearanceLevel: deptObj.admin ? 3 : 1,
      });
    }

    return npcs;
  }

  /**
   * Generates virtual files for a specific host filesystem
   */
  public generateVirtualFilesystem(
    os: 'Linux' | 'Windows Server',
    hostname: string,
    domain: string,
    crownJewelPath?: string,
    crownJewelContent?: string
  ): Record<string, string> {
    const r = this.rng.fork(`fs_${hostname}`);
    const files: Record<string, string> = {};

    if (os === 'Linux') {
      files['/etc/hostname'] = `${hostname}\n`;
      files['/etc/os-release'] = `NAME="Ubuntu"\nVERSION="22.04.4 LTS (Jammy Jellyfish)"\nID=ubuntu\nVERSION_ID="22.04"\n`;
      files['/etc/hosts'] = `127.0.0.1   localhost\n127.0.1.1   ${hostname}\n10.0.1.10   gateway.${domain}\n10.0.2.15   app.${domain}\n10.0.3.20   dc01.${domain}\n`;
      files['/etc/passwd'] = `root:x:0:0:root:/root:/bin/bash\ndaemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\noperator:x:1000:1000:Operator,,,:/home/operator:/bin/bash\nsvc_backup:x:1001:1001:Backup Service,,,:/home/svc_backup:/bin/bash\n`;
      files['/etc/crontab'] = `# /etc/crontab: system-wide crontab\nSHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin\n\n# m h dom mon dow user  command\n17 *    * * *   root    cd / && run-parts --report /etc/cron.hourly\n25 6    * * *   root    test -x /usr/sbin/anacron || ( cd / && run-parts --report /etc/cron.daily )\n0  2    * * *   root    /opt/scripts/backup.sh > /dev/null 2>&1\n`;
      files['/etc/issue'] = `Ubuntu 22.04.4 LTS \\n \\l\nCorporate infrastructure belonging to ${domain}. Authorized access only.\n`;

      if (hostname.includes('gw') || hostname.includes('gateway') || hostname.includes('app')) {
        files['/var/www/html/index.html'] = `<!DOCTYPE html>\n<html>\n<head><title>${domain} Corporate Portal</title></head>\n<body>\n<h1>Internal Gateway Interface</h1>\n<p>Authentication required for non-whitelisted IP subnets.</p>\n</body>\n</html>\n`;
        files['/var/www/html/robots.txt'] = `User-agent: *\nDisallow: /admin-portal/\nDisallow: /internal-api/\nDisallow: /config.php.bak\nDisallow: /.git/\n`;
        files['/var/www/html/config.php.bak'] = `<?php\n// Internal database config\n$db_host = "db01.${domain}";\n$db_user = "admin_nexus";\n$db_pass = "${r.password('weak')}";\n$api_key = "${r.hash('sha256')}";\n?>\n`;
        files['/etc/nginx/nginx.conf'] = `events { worker_connections 1024; }\nhttp {\n    server {\n        listen 80;\n        server_name ${hostname};\n        root /var/www/html;\n        index index.html;\n        location /internal-api {\n            proxy_pass http://127.0.0.1:8080;\n        }\n    }\n}\n`;
        files['/var/log/nginx/access.log'] = `10.0.1.5 - - [17/Oct/2026:09:12:01 +0000] "GET / HTTP/1.1" 200 482 "-" "Mozilla/5.0"\n10.0.1.10 - - [17/Oct/2026:09:14:22 +0000] "GET /robots.txt HTTP/1.1" 200 128 "-" "nmap-scan"\n`;
      }

      if (hostname.includes('ws') || hostname.includes('workstation')) {
        files['/home/operator/notes.txt'] = `[REMINDER TO INFRASTRUCTURE TEAM]\n- Review Active Directory service account Kerberos SPN configurations.\n- Do not store plaintext SSH private keys in staging scratchpads.\n- Maintenance window schedule: Friday 23:00 UTC.\n`;
        files['/opt/scripts/deploy.sh'] = `#!/bin/bash\n# Staging sync automation\nrsync -avz /var/www/html/ admin@app.${domain}:/var/www/staging/\necho "Deployment synchronization completed."\n`;
      }

      files['/home/operator/.bash_history'] = `ls -la\ncat /etc/issue\nps aux\nssh admin@db01.${domain}\n`;
    } else {
      // Windows Server / Domain Controller
      files['C:\\Windows\\System32\\drivers\\etc\\hosts'] = `127.0.0.1   localhost\n::1         localhost\n10.0.1.10   dc01.${domain}\n10.0.2.15   mssql01.${domain}\n10.0.3.50   nas01.${domain}\n`;
      files['C:\\Users\\Administrator\\Desktop\\deployment_notes.txt'] = `Active Directory Domain: ${domain}\nDomain Admin credentials vaulted in PAM.\nBackup server sync schedule: 02:00 UTC\nSYSVOL Replication Status: HEALTHY\n`;
      files['C:\\Users\\Administrator\\Desktop\\ad_audit.log'] = `[AUDIT LOG - AD DS]\nEventID 4624: Successful Domain Logon from ws-dev01.${domain}\nEventID 4768: Kerberos TGT request for krbtgt (Status: 0x0)\nEventID 4769: Kerberos Service Ticket requested for svc_backup (Status: 0x0)\n`;
      files['C:\\Users\\Public\\Desktop\\readme.txt'] = `Corporate asset of ${domain}.\nAll login attempts audited by SOC SIEM.\n`;
      files['C:\\Windows\\SYSVOL\\sysvol\\domain\\Policies\\audit_policy.txt'] = `[GPO AUDIT DIRECTIVES]\nAudit Logon Events: Success, Failure\nAudit Account Management: Success, Failure\nAudit Directory Service Access: Success\n`;
    }

    if (crownJewelPath && crownJewelContent) {
      files[crownJewelPath] = crownJewelContent;
    }

    return files;
  }
}

export interface ProceduralContractOptions {
  seed?: string;
  difficulty?: 1 | 2 | 3 | 4 | 5;
  industry?: string;
  focus?: 'WEB' | 'AD' | 'CLOUD' | 'FULL';
}

/**
 * Generates a fully playable ContractBrief from a seed or options
 */
export function generateProceduralContract(optionsOrSeed?: string | ProceduralContractOptions): {
  id: string;
  title: string;
  clientName: string;
  targetCompany: string;
  industry: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  crownJewel: string;
  rewardCredits: number;
  rewardRep: number;
  rewardXP: number;
  seed: string;
  parTimeSeconds: number;
} {
  let seed: string;
  let forcedDiff: (1 | 2 | 3 | 4 | 5) | undefined;
  let forcedInd: string | undefined;
  let forcedFocus: 'WEB' | 'AD' | 'CLOUD' | 'FULL' | undefined;

  if (typeof optionsOrSeed === 'string' && optionsOrSeed.trim().length > 0) {
    seed = optionsOrSeed.trim();
    const parsed = parseShareableSeed(seed);
    if (parsed) {
      forcedDiff = parsed.difficulty;
      forcedInd = parsed.industry;
      forcedFocus = parsed.focus;
    }
  } else if (typeof optionsOrSeed === 'object' && optionsOrSeed !== null) {
    forcedDiff = optionsOrSeed.difficulty;
    forcedInd = optionsOrSeed.industry;
    forcedFocus = optionsOrSeed.focus;
    seed = optionsOrSeed.seed || generateShareableSeed(forcedDiff || 3, forcedInd, forcedFocus || 'FULL');
  } else {
    seed = generateShareableSeed(3);
  }

  const rng = new SeededRandom(seed);
  const hydrator = new ContentHydrator(rng);
  const company = hydrator.generateCompany();

  const difficulty = forcedDiff || (rng.int(1, 5) as 1 | 2 | 3 | 4 | 5);
  const industry = forcedInd ? `${forcedInd.charAt(0).toUpperCase() + forcedInd.slice(1).toLowerCase()} Sector` : company.industry;

  const codenames = ['SHADOW', 'NEXUS', 'VIPER', 'TITAN', 'CYPHER', 'VALKYRIE', 'SPECTER', 'CHIMERA', 'ECLIPSE', 'GRID', 'FROST', 'IRON'];
  const codename = rng.choice(codenames);

  const crownJewels = [
    `Exfiltrate customer financial manifest from /var/data/ledger_${company.domain.replace('.corp', '')}.db`,
    `DCSync Active Directory Domain Controller to extract krbtgt credential hash from ${company.domain}`,
    `Recover root TLS master secret and private key from vault-cluster.${company.domain}`,
    `Extract unredacted proprietary algorithm weights from /opt/models/weights.bin`,
    `Dump administrative session tokens from Redis database cluster at redis01.${company.domain}`
  ];

  const crownJewel = rng.choice(crownJewels);
  const parTimeSeconds = 600 + (difficulty - 1) * 300;
  const rewardCredits = difficulty * 450 + rng.int(50, 150);
  const rewardRep = difficulty * 20 + rng.int(5, 15);
  const rewardXP = difficulty * 350 + rng.int(50, 100);

  return {
    id: `contract_${rng.hash('ntlm').substring(0, 8)}`,
    title: `OPERATION ${codename} // ${company.name.toUpperCase()}`,
    clientName: rng.choice(['Global Cyber Command', 'Apex Syndicate', 'Black Hat Alliance', 'Shadow Oversight', 'Vanguard Security']),
    targetCompany: company.name,
    industry,
    difficulty,
    description: `Targeting ${company.name}'s scoped infrastructure. Conduct external reconnaissance, identify exposed administrative pathways, compromise internal assets, and fulfill the client crown jewel objective under operational stealth limits.`,
    crownJewel,
    rewardCredits,
    rewardRep,
    rewardXP,
    seed,
    parTimeSeconds,
  };
}
