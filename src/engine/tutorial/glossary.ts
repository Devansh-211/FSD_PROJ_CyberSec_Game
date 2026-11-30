// src/engine/tutorial/glossary.ts
// Jargon Helper Analogy & Plain English Definitions Dictionary (B7)

export interface GlossaryEntry {
  term: string;
  plain: string;
  analogy: string;
  category: 'network' | 'credential' | 'defense' | 'attack' | 'system';
  codexRef?: string;
}

export const GLOSSARY_DICTIONARY: Record<string, GlossaryEntry> = {
  host: {
    term: 'Host',
    plain: 'A physical or virtual computer connected to a network that provides resources or runs programs.',
    analogy: 'A distinct house or building on a street.',
    category: 'network',
    codexRef: 'hosts_and_ip',
  },
  port: {
    term: 'Port',
    plain: 'A numbered software doorway that directs incoming network traffic to a specific service or program.',
    analogy: 'A numbered door or window on a building; knocking on door 80 reaches the web lobby.',
    category: 'network',
    codexRef: 'ports_services',
  },
  service: {
    term: 'Service',
    plain: 'A background application waiting to respond to requests over a specific port (like a web server or SSH server).',
    analogy: 'The specific staff member or receptionist behind a desk answering a particular door.',
    category: 'network',
    codexRef: 'ports_services',
  },
  'ip address': {
    term: 'IP Address',
    plain: 'A unique numerical label assigned to every device on a network so other devices can locate it.',
    analogy: 'A street address that mail carriers use to deliver letters to a specific house.',
    category: 'network',
    codexRef: 'hosts_and_ip',
  },
  subnet: {
    term: 'Subnet',
    plain: 'A segmented subdivision of an IP network that groups related computers together for organization and security.',
    analogy: 'A gated neighborhood or wing inside a large office campus.',
    category: 'network',
  },
  firewall: {
    term: 'Firewall',
    plain: 'A security system that monitors and controls incoming and outgoing network traffic based on predetermined rules.',
    analogy: 'A security guard station at the entrance gate checking badges and visitor manifests.',
    category: 'defense',
  },
  credential: {
    term: 'Credential',
    plain: 'Proof of identity used to gain access to a system, typically a username paired with a password or key.',
    analogy: 'A keycard or passport that unlocks authorized doors.',
    category: 'credential',
  },
  hash: {
    term: 'Hash',
    plain: 'A one-way mathematical transformation of data into a fixed-length string, used to store passwords without revealing the raw text.',
    analogy: 'A biological fingerprint: you can identify the person from the print, but you cannot construct a human body from the ink mark alone.',
    category: 'credential',
    codexRef: 'hashcat_cracking',
  },
  shell: {
    term: 'Shell',
    plain: 'A text-based command-line interface that allows a user to directly interact with and control an operating system.',
    analogy: 'A direct intercom with the building superintendent where you type instructions.',
    category: 'system',
  },
  privilege: {
    term: 'Privilege',
    plain: 'The permission level that defines which files, directories, and actions a user account is allowed to access.',
    analogy: 'The security clearance tier on an office keycard (e.g. Visitor vs Staff vs Master Janitor Key).',
    category: 'system',
  },
  'root/admin': {
    term: 'Root / Administrator',
    plain: 'The highest-privileged superuser account on an operating system with unrestricted control over all files and settings.',
    analogy: 'The master keys to every room and vault in the building.',
    category: 'system',
  },
  foothold: {
    term: 'Foothold',
    plain: 'The initial access an attacker gains inside a target network, usually as a low-privileged account on an edge computer.',
    analogy: 'Slipping inside an unlocked side door into the janitor closet.',
    category: 'attack',
  },
  pivot: {
    term: 'Pivot',
    plain: 'Using a compromised computer as a stepping stone to launch attacks against other systems deeper inside an internal network.',
    analogy: 'Using an unlocked interior door in the lobby to walk into the executive boardroom behind the perimeter.',
    category: 'attack',
  },
  'lateral movement': {
    term: 'Lateral Movement',
    plain: 'Techniques used to extend access to additional computers across the same network after establishing an initial foothold.',
    analogy: 'Walking down hallway corridors trying doorknobs on neighboring office doors.',
    category: 'attack',
  },
  payload: {
    term: 'Payload',
    plain: 'The active component of an attack delivery that executes the desired action (like opening a reverse shell or collecting files).',
    analogy: 'The package or letter carried inside an envelope.',
    category: 'attack',
  },
  siem: {
    term: 'SIEM',
    plain: 'Security Information and Event Management: software that collects, correlates, and analyzes security logs across an enterprise in real-time.',
    analogy: 'A central security control room watching 50 CCTV camera feeds and alarm sensors simultaneously.',
    category: 'defense',
  },
  alert: {
    term: 'Alert',
    plain: 'A notification generated by defensive detection rules indicating anomalous or suspicious activity that requires human investigation.',
    analogy: 'A security sensor buzzer ringing when a motion detector trips after hours.',
    category: 'defense',
  },
  noise: {
    term: 'Noise',
    plain: 'Excessive or obvious network/host activity that easily stands out against normal traffic baseline and triggers alerts.',
    analogy: 'Running down the hallway yelling through a bullhorn instead of tiptoeing in socks.',
    category: 'defense',
  },
  log: {
    term: 'Log',
    plain: 'An append-only record of system events, logins, file modifications, and network connections.',
    analogy: 'The physical sign-in book at the building lobby front desk.',
    category: 'defense',
  },
  token: {
    term: 'Token',
    plain: 'A temporary digital credential granted after authentication to prove identity on subsequent requests without re-entering a password.',
    analogy: 'A stamped hand badge at a concert gate allowing you to walk in and out freely.',
    category: 'credential',
  },
  session: {
    term: 'Session',
    plain: 'An active, stateful connection between a client and server spanning multiple requests.',
    analogy: 'A continuous telephone conversation before hanging up.',
    category: 'network',
  },
  exploit: {
    term: 'Exploit',
    plain: 'A piece of software, payload, or sequence of commands that takes advantage of a flaw or bug to trigger unintended behavior.',
    analogy: 'A specially shaped piece of wire that jiggles an imperfect lock cylinder open.',
    category: 'attack',
  },
  vulnerability: {
    term: 'Vulnerability',
    plain: 'A flaw, design weakness, or bug in software or hardware that can be exploited by an attacker.',
    analogy: 'A missing deadbolt on an emergency exit door.',
    category: 'attack',
  },
  misconfiguration: {
    term: 'Misconfiguration',
    plain: 'A system or application that is insecure simply because of incorrect settings or default passwords, rather than buggy code.',
    analogy: 'Leaving the front door key under the doormat with a sign that says "Welcome".',
    category: 'attack',
  },
  'brute force': {
    term: 'Brute Force',
    plain: 'A trial-and-error method of guessing passwords or encryption keys by systematically trying every possible combination.',
    analogy: 'Trying every combination from 0000 to 9999 on a bike padlock until it clicks open.',
    category: 'attack',
  },
  reconnaissance: {
    term: 'Reconnaissance',
    plain: 'The preliminary phase of gathering information about a target organization, network, and systems prior to an engagement.',
    analogy: 'Scouting out a building beforehand to note guards, cameras, shift changes, and delivery entrances.',
    category: 'attack',
  },
  osint: {
    term: 'OSINT',
    plain: 'Open-Source Intelligence: collecting information from publicly accessible sources like corporate websites, social media, and search engines.',
    analogy: 'Looking up a company in public business directories, phonebooks, and press releases.',
    category: 'attack',
  },
  phishing: {
    term: 'Phishing',
    plain: 'A social engineering technique where attackers impersonate trustworthy entities to deceive targets into revealing sensitive credentials.',
    analogy: 'A fraudster wearing a courier uniform knocking on an office door asking for an executive signature.',
    category: 'attack',
  },
  persistence: {
    term: 'Persistence',
    plain: 'Techniques used by operators to keep access to systems across restarts, credential changes, and interruptions.',
    analogy: 'Hiding a spare key inside the air vent so you can get back in tomorrow even if the front locks change.',
    category: 'attack',
  },
  exfiltration: {
    term: 'Exfiltration',
    plain: 'The unauthorized copying, transfer, or retrieval of sensitive data from a compromised system to an attacker-controlled external location.',
    analogy: 'Carrying the company jewelry out the back door in a duffel bag.',
    category: 'attack',
  },
  'mitre att&ck': {
    term: 'MITRE ATT&CK',
    plain: 'A globally-accessible curated knowledge base of adversary tactics, techniques, and procedures based on real-world observations.',
    analogy: 'The comprehensive encyclopedia of every known offensive technique and how defenders detect them.',
    category: 'defense',
  },
  'kill chain': {
    term: 'Kill Chain',
    plain: 'A staged framework outlining the steps of a cyberattack: Recon -> Foothold -> Discovery -> PrivEsc -> Lateral -> Objective.',
    analogy: 'The standard storyboard for a heist: Blueprint -> Break-in -> Safe cracking -> Escape.',
    category: 'attack',
  },
  honeytoken: {
    term: 'Honeytoken',
    plain: 'A fake, enticing piece of data or credential placed intentionally by defenders that triggers an instant alarm if accessed or used.',
    analogy: 'An exploding dye pack placed inside an empty briefcase labeled "Confidential Millions".',
    category: 'defense',
  },
  edr: {
    term: 'EDR',
    plain: 'Endpoint Detection and Response: agent software installed on workstations and servers that monitors behavior for malicious processes.',
    analogy: 'An undercover security guard stationed inside every single office room watching employee hands.',
    category: 'defense',
  },
  waf: {
    term: 'WAF',
    plain: 'Web Application Firewall: an application-layer filter that inspects HTTP/S requests to block attacks like SQL injection and XSS.',
    analogy: 'A metal detector and baggage x-ray scanner right in front of the customer service desk.',
    category: 'defense',
  },
  dmz: {
    term: 'DMZ',
    plain: 'Demilitarized Zone: a physical or logical subnetwork that exposes external-facing services while isolating the internal corporate network.',
    analogy: 'The public glass lobby of a corporate skyscraper separated from employee elevator banks by turnstiles.',
    category: 'network',
  },
  vpn: {
    term: 'VPN',
    plain: 'Virtual Private Network: an encrypted tunnel connecting a remote computer securely into an internal corporate network.',
    analogy: 'A private secure underground tube connecting your home directly into the corporate basement.',
    category: 'network',
  },
  proxy: {
    term: 'Proxy',
    plain: 'An intermediary server that forwards requests on behalf of a client, masking the true origin IP address.',
    analogy: 'A trusted courier who picks up packages under their name so the seller never knows who ordered them.',
    category: 'network',
  },
  'active directory': {
    term: 'Active Directory',
    plain: 'Microsoft directory service that manages permissions, user accounts, and computer authentication across a Windows enterprise domain.',
    analogy: 'The central corporate HR and badge office database that controls who is allowed in what room across all company offices.',
    category: 'system',
  },
  ssh: {
    term: 'SSH',
    plain: 'Secure Shell: a cryptographic network protocol for operating network services securely and running commands on a remote computer.',
    analogy: 'A secure, encrypted walkie-talkie connecting you directly to a computer terminal in another city.',
    category: 'network',
  },
};

/**
 * Normalizes term lookup for case-insensitive matching
 */
export function getGlossaryEntry(term: string): GlossaryEntry | undefined {
  const clean = term.toLowerCase().trim();
  return GLOSSARY_DICTIONARY[clean];
}
