// src/components/screens/DojoScreen.tsx
// Training Dojo — Zero-detection, safe practice range with micro-quests (B11)

import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Play,
  RotateCcw,
  Award,
  Terminal,
  Shield,
  Lightbulb,
  ArrowRight
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { loadProfileDomainState, saveProfileDomainState } from '../../db/persistence';

interface MicroQuest {
  id: string;
  title: string;
  category: string;
  timeEst: string;
  description: string;
  task: string;
  targetCommand: string;
  initialTerminal: string[];
  expectedOutput: string[];
  predictionPrompt?: {
    question: string;
    choices: string[];
    correctIndex: number;
    explanation: string;
  };
  rewardXP: number;
}

const DOJO_QUESTS: MicroQuest[] = [
  {
    id: 'dojo_passwords',
    title: 'Find the Leaked Password',
    category: 'Information Gathering',
    timeEst: '30s',
    description: 'A developer left credentials somewhere inside config.env. Use grep to extract it.',
    task: 'Run: grep -i password config.env',
    targetCommand: 'grep -i password config.env',
    initialTerminal: [
      'operator@dojo:~$ ls',
      'app.py   config.env   notes.txt   requirements.txt'
    ],
    expectedOutput: [
      'DB_PASSWORD=SuperSecretPass2026!',
      'API_PASSWORD_KEY=tok_live_99482'
    ],
    predictionPrompt: {
      question: 'What do you expect "grep -i" to do differently than plain "grep"?',
      choices: [
        'It makes the search case-insensitive (matches PASSWORD, Password, password)',
        'It ignores hidden files',
        'It searches all subnets automatically'
      ],
      correctIndex: 0,
      explanation: 'The "-i" flag ignores letter case so you match any capitalization.'
    },
    rewardXP: 60,
  },
  {
    id: 'dojo_ports',
    title: 'Identify the Web Port',
    category: 'Perimeter Recon',
    timeEst: '45s',
    description: 'Determine which door on 10.0.99.5 is running the public customer web interface.',
    task: 'Run: nmap 10.0.99.5',
    targetCommand: 'nmap 10.0.99.5',
    initialTerminal: [
      'operator@dojo:~$ ping -c 1 10.0.99.5',
      '64 bytes from 10.0.99.5: icmp_seq=1 ttl=64 time=0.82 ms'
    ],
    expectedOutput: [
      'PORT     STATE SERVICE',
      '22/tcp   open  ssh',
      '80/tcp   open  http',
      '3306/tcp open  mysql'
    ],
    predictionPrompt: {
      question: 'Which standard port number hosts the HTTP web service?',
      choices: [
        'Port 22',
        'Port 80',
        'Port 3306'
      ],
      correctIndex: 1,
      explanation: 'Port 80 is the global default for HTTP plaintext web servers.'
    },
    rewardXP: 75,
  },
  {
    id: 'dojo_hashcat',
    title: 'Crack an NTLM Hash',
    category: 'Credential Recovery',
    timeEst: '60s',
    description: 'You captured the NTLM hash "8846f7eaee8fb117ad06bdd830b7586c". Crack it with hashcat.',
    task: 'Run: hashcat -m 1000 hash.txt wordlist.txt',
    targetCommand: 'hashcat -m 1000 hash.txt wordlist.txt',
    initialTerminal: [
      'operator@dojo:~$ cat hash.txt',
      '8846f7eaee8fb117ad06bdd830b7586c'
    ],
    expectedOutput: [
      '8846f7eaee8fb117ad06bdd830b7586c:password',
      'Session..........: hashcat',
      'Status...........: Cracked'
    ],
    rewardXP: 100,
  },
  {
    id: 'dojo_ssh',
    title: 'Establish SSH Foothold',
    category: 'Initial Access (T1078)',
    timeEst: '45s',
    description: 'You discovered credentials "operator:Summer2024!". Log in to remote host 10.0.99.5 over SSH.',
    task: 'Run: ssh operator@10.0.99.5',
    targetCommand: 'ssh operator@10.0.99.5',
    initialTerminal: [
      'operator@dojo:~$ nmap 10.0.99.5',
      '22/tcp open  ssh   OpenSSH 8.9p1'
    ],
    expectedOutput: [
      'operator@10.0.99.5\'s password: [AUTHENTICATED]',
      'Linux target-host 5.15.0-89-generic #99-Ubuntu SMP',
      'Welcome to Ubuntu 22.04.3 LTS',
      '[+] Interactive TTY established. Session active as "operator".',
      'operator@target-host:~$ '
    ],
    predictionPrompt: {
      question: 'What happens when you establish an interactive SSH session?',
      choices: [
        'Commands you type now execute remotely on target 10.0.99.5',
        'It downloads all files automatically to your laptop',
        'It terminates the remote computer permanently'
      ],
      correctIndex: 0,
      explanation: 'SSH creates an encrypted remote command tunnel; commands you type run directly on the remote target.'
    },
    rewardXP: 80,
  },
  {
    id: 'dojo_sudo',
    title: 'Inspect Elevated Sudo Permissions',
    category: 'Privilege Escalation (T1548)',
    timeEst: '30s',
    description: 'You are logged into a target Linux server. Check if your current user has special administrative rights.',
    task: 'Run: sudo -l',
    targetCommand: 'sudo -l',
    initialTerminal: [
      'operator@target-host:~$ whoami',
      'operator'
    ],
    expectedOutput: [
      'Matching Defaults entries for operator on target-host:',
      '    env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/bin',
      'User operator may run the following commands on target-host:',
      '    (ALL : ALL) NOPASSWD: /bin/bash, /usr/bin/python3, ALL'
    ],
    predictionPrompt: {
      question: 'What does "NOPASSWD: ALL" mean in a sudoers configuration?',
      choices: [
        'The user can execute any administrative command without entering a password',
        'The user has zero administrative privileges',
        'The user must enter a 20-character password every time'
      ],
      correctIndex: 0,
      explanation: 'NOPASSWD grants immediate superuser execution without requiring user password validation.'
    },
    rewardXP: 90,
  },
  {
    id: 'dojo_history',
    title: 'Uncover Shell History Clues',
    category: 'Discovery & Recon (T1552)',
    timeEst: '30s',
    description: 'Administrators frequently leave accidental clues in their command history. Inspect .bash_history.',
    task: 'Run: cat .bash_history',
    targetCommand: 'cat .bash_history',
    initialTerminal: [
      'operator@target-host:~$ ls -la',
      'drwxr-xr-x 2 operator operator 4096 Oct 17 04:00 .',
      '-rw------- 1 operator operator  142 Oct 17 03:55 .bash_history'
    ],
    expectedOutput: [
      'sudo -l',
      'vi /etc/sudoers',
      'cat /root/flag.txt'
    ],
    predictionPrompt: {
      question: 'Why do red teamers inspect .bash_history on compromised hosts?',
      choices: [
        'To discover previous commands, file paths, and potential privilege escalation vectors',
        'To delete the target operating system',
        'To speed up local network latency'
      ],
      correctIndex: 0,
      explanation: 'Administrators and users frequently leave command habits, staging paths, and tokens in their shell history.'
    },
    rewardXP: 75,
  },
  {
    id: 'dojo_investigation',
    title: 'Evidence Review & Manual Fact Pinning',
    category: 'Investigation',
    timeEst: '45s',
    description: 'Inspect captured packet capture log pcap_http.txt, identify the leaked employee session cookie, and extract it to the Case Board.',
    task: 'Run: grep -i cookie pcap_http.txt',
    targetCommand: 'grep -i cookie pcap_http.txt',
    initialTerminal: [
      'operator@dojo:~$ ls -la evidence/',
      '-rw-r--r-- 1 operator operator 18420 Oct 19 02:00 pcap_http.txt',
      '-rw-r--r-- 1 operator operator  4200 Oct 19 02:00 nmap_scan.txt'
    ],
    expectedOutput: [
      'Cookie: PHPSESSID=99e4b1048a8f10284758291040857201; user=admin',
      '[+] Extracted session token. Pinned to Case Board: "admin:PHPSESSID"'
    ],
    predictionPrompt: {
      question: 'Why must facts be pinned from raw evidence rather than relying on automatic sync?',
      choices: [
        'Manual extraction guarantees analyst triage and verifies the evidence chain-of-custody',
        'Because terminals cannot read files',
        'To waste operator battery'
      ],
      correctIndex: 0,
      explanation: 'Knowledge must come from conscious player triage; raw files require human analysis before becoming actionable facts.'
    },
    rewardXP: 100,
  },
  {
    id: 'dojo_elicitation',
    title: 'Pretext Grounding & Social Elicitation',
    category: 'Elicitation',
    timeEst: '60s',
    description: 'Send a grounded inquiry to target contact Sarah in IT Infrastructure to elicit the internal ticketing tool name.',
    task: 'Run: social chat --target sconnor --intent rapport',
    targetCommand: 'social chat --target sconnor --intent rapport',
    initialTerminal: [
      'operator@dojo:~$ dossier sconnor',
      'Target: Sarah Connor (IT Systems Administrator)',
      'Known facts: Department IT Infrastructure | Gap: Internal ticketing tool'
    ],
    expectedOutput: [
      '[+] Sent grounded message via chat to Sarah Connor.',
      '[2026-10-19 02:02:14] Reply from sconnor: "Hey! We use Jira/Confluence and SentinelOne here. Let me know if you need access."',
      '[+] Knowledge Fragment Discovered: Jira/Confluence internal IT stack!'
    ],
    predictionPrompt: {
      question: 'Why does grounding a pretext with real company facts increase target trust?',
      choices: [
        'It matches legitimate internal communications, dramatically reducing security suspicion',
        'It disables the company firewall automatically',
        'It forces the recipient computer to restart'
      ],
      correctIndex: 0,
      explanation: 'Real contextual details lower cognitive dissonance, making inquiries appear as standard internal collaboration.'
    },
    rewardXP: 120,
  },
  {
    id: 'dojo_connections',
    title: 'SSH Host Key Exchange & Failure Triage',
    category: 'Connections',
    timeEst: '45s',
    description: 'Connect to edge host 10.0.99.12, handle the unknown ECDSA host key prompt, and verify fingerprint.',
    task: 'Run: ssh operator@10.0.99.12',
    targetCommand: 'ssh operator@10.0.99.12',
    initialTerminal: [
      'operator@dojo:~$ ping -c 1 10.0.99.12',
      '64 bytes from 10.0.99.12: icmp_seq=1 ttl=64 time=1.12 ms'
    ],
    expectedOutput: [
      'The authenticity of host \'10.0.99.12 (ECDSA)\' can\'t be established.',
      'ECDSA key fingerprint is SHA256:7mP4kxK91009912.',
      'Are you sure you want to continue connecting (yes/no)? yes',
      'Warning: Permanently added \'10.0.99.12\' (ECDSA) to the list of known hosts.',
      'operator@10.0.99.12\'s password: [AUTHENTICATED]',
      '[+] Shell session active on 10.0.99.12.'
    ],
    predictionPrompt: {
      question: 'Why does SSH ask to confirm the host key fingerprint on the first connection?',
      choices: [
        'To verify the identity of the remote host and prevent Man-in-the-Middle (MITM) attacks',
        'To check if your local hard drive has enough space',
        'To send your password in cleartext'
      ],
      correctIndex: 0,
      explanation: 'Host key fingerprints recorded in known_hosts prevent rogue routers from impersonating the destination server.'
    },
    rewardXP: 90,
  },
  {
    id: 'dojo_cracking_pipeline',
    title: 'Kerberos TGS Hash Identification & Cracking Pipeline',
    category: 'Cracking pipeline',
    timeEst: '60s',
    description: 'Identify the algorithm of captured ticket.txt and crack it using mode 13100 and wordlist.txt.',
    task: 'Run: hashcat -m 13100 ticket.txt wordlist.txt',
    targetCommand: 'hashcat -m 13100 ticket.txt wordlist.txt',
    initialTerminal: [
      'operator@dojo:~$ cat ticket.txt',
      '$krb5tgs$23$*svc_mssql$CORP.LOCAL*$MSSQLSvc/sql01.corp.local*b3e21'
    ],
    expectedOutput: [
      'hashcat (v6.2.6) starting...',
      'Mode: 13100 - Kerberos 5 TGS-REP etype 23',
      'Speed.#1: 1250 MH/s, Recovered: 1/1 (100.00%) Digests',
      'Cracked: $krb5tgs$23$*svc_mssql...:DatabaseAdmin2024!',
      'Status: Cracked'
    ],
    predictionPrompt: {
      question: 'Why does Kerberoasting target Service Principal Names (SPNs)?',
      choices: [
        'SPN Kerberos tickets are encrypted with the service account password hash and can be cracked offline',
        'SPNs bypass all network routers',
        'SPNs do not use encryption'
      ],
      correctIndex: 0,
      explanation: 'Active Directory TGS tickets are encrypted using the NTLM hash of the service account, allowing unlimited offline dictionary attacks without lockout.'
    },
    rewardXP: 130,
  }
];


export const DojoScreen: React.FC = () => {
  const { addXP, currentProfile } = useProfileStore();
  const { addToast } = useUIStore();

  const [activeQuestId, setActiveQuestId] = useState<string>('dojo_passwords');
  const [completedQuests, setCompletedQuests] = useState<string[]>([]);
  const [terminalLines, setTerminalLines] = useState<string[]>(DOJO_QUESTS[0].initialTerminal);
  const [inputVal, setInputVal] = useState<string>('');
  const [predictedIndex, setPredictedIndex] = useState<number | null>(null);

  // Load profile's saved dojo progress
  React.useEffect(() => {
    if (!currentProfile?.id) return;
    loadProfileDomainState<string[]>(currentProfile.id, 'dojo').then((saved) => {
      if (Array.isArray(saved)) {
        setCompletedQuests(saved);
      }
    });
  }, [currentProfile?.id]);

  const quest = DOJO_QUESTS.find(q => q.id === activeQuestId) || DOJO_QUESTS[0];

  const handleSelectQuest = (q: MicroQuest) => {
    audioSynth.playKeystroke();
    setActiveQuestId(q.id);
    setTerminalLines(q.initialTerminal);
    setInputVal('');
    setPredictedIndex(null);
  };

  const handleRunCommand = (cmd: string) => {
    audioSynth.playCommandSubmit();
    const clean = cmd.trim();
    if (!clean) return;

    setTerminalLines(prev => [...prev, `operator@dojo:~$ ${clean}`]);

    const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ');
    const normClean = normalize(clean);
    const normTarget = normalize(quest.targetCommand);
    const targetTokens = normTarget.split(' ');
    const isCommandMatch =
      normClean === normTarget ||
      (normClean.startsWith(targetTokens[0]) &&
        targetTokens.every(tok => normClean.includes(tok)));

    if (isCommandMatch) {
      setTerminalLines(prev => [...prev, ...quest.expectedOutput]);
      if (!completedQuests.includes(quest.id)) {
        const nextCompleted = [...completedQuests, quest.id];
        setCompletedQuests(nextCompleted);
        if (currentProfile?.id) {
          saveProfileDomainState(currentProfile.id, 'dojo', nextCompleted);
        }
        addXP(quest.rewardXP);
        audioSynth.playObjectiveComplete();
        addToast('Quest Mastered', `+${quest.rewardXP} XP in Training Dojo!`, 'success');
      }
    } else {
      setTerminalLines(prev => [
        ...prev,
        `Hint: Try typing "${quest.targetCommand}" to complete the exercise.`
      ]);
    }
    setInputVal('');
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] p-4 sm:p-8 font-mono overflow-y-auto">
      <div className="max-w-6xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Shield size={20} className="text-[#10B981]" />
              <h2 className="text-xl font-bold text-[#FAFAFA] tracking-wide uppercase">
                TRAINING DOJO // SAFE PRACTICE RANGE
              </h2>
            </div>
            <p className="text-xs text-[#D4D4D8]">
              Zero detection risk. Type commands manually, build prediction intuition, and earn XP.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => useUIStore.getState().setScreen('hub')}
            >
              RETURN TO MISSIONS
            </Button>
            <Badge variant="green" size="md">
              MASTERED: {completedQuests.length} / {DOJO_QUESTS.length}
            </Badge>
          </div>
        </div>

        {/* Quests Selector & Practice Sandbox */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Quests List */}
          <div className="space-y-3">
            <span className="text-xs text-[#A1A1AA] font-bold uppercase tracking-wider block">
              AVAILABLE MICRO-QUESTS
            </span>

            {DOJO_QUESTS.map(q => {
              const isSelected = q.id === activeQuestId;
              const isDone = completedQuests.includes(q.id);

              return (
                <div
                  key={q.id}
                  onClick={() => handleSelectQuest(q)}
                  className={`p-3.5 rounded-md border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#18181B] border-[#10B981]'
                      : 'bg-[#121215] border-[#27272A] hover:border-[#3F3F46]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#FAFAFA] break-words">
                      {q.title}
                    </span>
                    {isDone ? (
                      <CheckCircle2 size={14} className="text-[#10B981] shrink-0" />
                    ) : (
                      <span className="text-xs text-[#38BDF8] font-semibold shrink-0">{q.timeEst}</span>
                    )}
                  </div>
                  <div className="text-xs text-[#D4D4D8] leading-relaxed line-clamp-2 break-words">
                    {q.description}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Sandbox Terminal & Prediction */}
          <div className="lg:col-span-2 space-y-4">
            {/* Active Quest Mission Card */}
            <div className="bg-[#121215] border border-[#27272A] rounded-md p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#FAFAFA] uppercase">{quest.title}</span>
                <Badge variant="blue" size="sm">+{quest.rewardXP} XP</Badge>
              </div>
              <p className="text-xs text-[#D4D4D8] leading-relaxed break-words">
                {quest.description}
              </p>
              <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2 text-xs text-[#10B981]">
                Goal: <strong className="text-[#FAFAFA]">{quest.task}</strong>
              </div>
            </div>

            {/* Prediction Prompt */}
            {quest.predictionPrompt && (
              <div className="bg-[#121215] border border-[#38BDF8]/40 rounded-md p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#38BDF8]">
                  <Lightbulb size={14} />
                  <span>PREDICTION INTUITION PROMPT (+25 BONUS XP)</span>
                </div>
                <p className="text-xs text-[#FAFAFA] break-words">
                  {quest.predictionPrompt.question}
                </p>

                <div className="space-y-1.5 pt-1">
                  {quest.predictionPrompt.choices.map((choice, idx) => {
                    const isSelected = predictedIndex === idx;
                    const isCorrect = idx === quest.predictionPrompt?.correctIndex;

                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          audioSynth.playKeystroke();
                          setPredictedIndex(idx);
                        }}
                        className={`w-full text-left p-2.5 rounded-sm text-xs border transition-colors break-words ${
                          isSelected
                            ? isCorrect
                              ? 'bg-[#10B981]/15 border-[#10B981] text-[#FAFAFA] font-bold'
                              : 'bg-[#F43F5E]/15 border-[#F43F5E] text-[#FAFAFA]'
                            : 'bg-[#18181B] border-[#27272A] text-[#D4D4D8] hover:text-[#FAFAFA]'
                        }`}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>

                {predictedIndex !== null && (
                  <p className="text-xs text-[#10B981] pt-1">
                    {quest.predictionPrompt.explanation}
                  </p>
                )}
              </div>
            )}

            {/* Terminal Buffer */}
            <div className="bg-[#09090B] border border-[#27272A] rounded-md overflow-hidden flex flex-col h-72">
              <div className="h-8 bg-[#121215] border-b border-[#27272A] px-3 flex items-center justify-between text-xs text-[#A1A1AA]">
                <span>PRACTICE TERMINAL // ZERO DETECTION</span>
                <button
                  onClick={() => setTerminalLines(quest.initialTerminal)}
                  className="hover:text-[#FAFAFA] flex items-center gap-1"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              </div>

              <div className="flex-1 p-3 overflow-y-auto space-y-1 text-sm font-mono text-[#D4D4D8]">
                {terminalLines.map((line, idx) => (
                  <div key={idx} className="terminal-output whitespace-pre-wrap leading-relaxed" style={{ overflowWrap: 'anywhere' }}>
                    {line}
                  </div>
                ))}
              </div>

              {/* Input */}
              <div className="h-10 bg-[#121215] border-t border-[#27272A] px-3 flex items-center gap-2">
                <span className="text-[#10B981] font-bold">&gt;</span>
                <input
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRunCommand(inputVal);
                  }}
                  placeholder={`Type "${quest.targetCommand}"...`}
                  className="flex-1 bg-transparent text-[#FAFAFA] placeholder-[#A1A1AA] text-sm font-mono focus:outline-none min-w-0"
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!inputVal.trim()}
                  onClick={() => handleRunCommand(inputVal)}
                  className="text-xs"
                >
                  Run
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
