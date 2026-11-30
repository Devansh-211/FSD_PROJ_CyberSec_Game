// src/engine/__tests__/ad_and_hashcat.test.ts
import { describe, it, expect } from 'vitest';
import { SkeletonBuilder } from '../skeleton';
import { CommandRouter } from '../commandRouter';
import { OperationState, Credential } from '../types';
import { useGameStore } from '../../store/gameStore';

describe('Active Directory & Hash Cracking Subsystem', () => {
  it('generates rich BloodHound AD relationship edges in SkeletonBuilder for Enterprise operations (difficulty >= 3)', () => {
    const skeleton = SkeletonBuilder.build('TEST-AD-OPERATOR-99', 3);

    expect(skeleton.adEdges).toBeDefined();
    expect(skeleton.adEdges!.length).toBeGreaterThan(3);

    const edgeTypes = skeleton.adEdges!.map(e => e.type);
    expect(edgeTypes).toContain('Pivot');
    expect(edgeTypes).toContain('MemberOf');
    expect(edgeTypes).toContain('AdminTo');
    expect(edgeTypes).toContain('CanRDP');
    expect(edgeTypes).toContain('HasSession');

    // Verify source and targets point to valid hosts in skeleton
    skeleton.adEdges!.forEach(edge => {
      expect(skeleton.hosts[edge.source]).toBeDefined();
      expect(skeleton.hosts[edge.target]).toBeDefined();
    });
  });

  it('generates DCSync and WriteDACL edges in high tier enterprise skeletons (difficulty 5)', () => {
    const skeleton = SkeletonBuilder.build('PHANTOM-5-DEFENSE-FULL-7712', 5);

    expect(skeleton.adEdges).toBeDefined();
    const edgeTypes = skeleton.adEdges!.map(e => e.type);
    expect(edgeTypes).toContain('DCSync');
    expect(edgeTypes).toContain('WriteDACL');

    const dcSyncEdge = skeleton.adEdges!.find(e => e.type === 'DCSync');
    expect(dcSyncEdge?.label).toContain('DCSync');
    expect(dcSyncEdge?.target).toBe('host_crown');
  });

  it('executes interactive hashcat and crack commands to recover uncracked credentials', () => {
    const testCred: Credential = {
      id: 'cred_admin_99',
      username: 'administrator',
      password: 'Summer2026!Vault',
      hash: 'aad3b435b51404eeaad3b435b51404ee:8942b0a1f2e51928374a5c6d7e8f9012',
      hashType: 'ntlm',
      isCracked: false,
      role: 'admin',
    };

    const mockOp: OperationState = {
      id: 'op_hash_test',
      profileId: 'prof_test',
      seed: 'SEED-TEST',
      title: 'HASH TEST OP',
      clientName: 'Client Test',
      targetCompany: 'Apex Cyber Corp',
      industry: 'Defense',
      difficulty: 3,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 0,
        tier: 'green',
        burnedAssets: [],
        socFeed: [],
      },
      hosts: {
        'host_workstation': {
          id: 'host_workstation',
          hostname: 'workstation.local',
          ip: '10.0.0.5',
          os: 'Linux',
          subnet: '10.0.0.0/24',
          status: 'compromised',
          compromiseLevel: 'user',
          isPivoted: false,
          services: [],
        }
      },
      facts: [],
      credentials: [testCred],
      objectives: [],
    };

    // 1. Run hashcat with mode 1000
    const resHashcat = CommandRouter.execute('hashcat -m 1000 hashes.ntlm -a 0 rockyou.txt', mockOp, 'operator');
    expect(resHashcat.type).toBe('success');
    expect(resHashcat.output).toContain('NTLM');
    expect(resHashcat.output).toContain('Summer2026!Vault');
    expect(resHashcat.output).toContain('1/1 hashes cracked successfully');
    expect(resHashcat.events?.crackedCredentialId).toBe('cred_admin_99');
    expect(resHashcat.events?.crackedPassword).toBe('Summer2026!Vault');
    expect(resHashcat.events?.fact?.category).toBe('credential');

    // 2. Run crack alias with target username
    const resCrack = CommandRouter.execute('crack administrator', mockOp, 'operator');
    expect(resCrack.type).toBe('success');
    expect(resCrack.output).toContain('administrator');
    expect(resCrack.output).toContain('Summer2026!Vault');
    expect(resCrack.events?.crackedCredentialId).toBe('cred_admin_99');
  });

  it('handles Kerberoasting via GetUserSPNs.py and subsequent Mode 13100 cracking', () => {
    const mockOp: OperationState = {
      id: 'op_krb_test',
      profileId: 'prof_test',
      seed: 'SEED-TEST',
      title: 'KERBEROAST OP',
      clientName: 'Client Test',
      targetCompany: 'Apex Financial',
      industry: 'Finance',
      difficulty: 3,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 0,
        tier: 'green',
        burnedAssets: [],
        socFeed: [],
      },
      hosts: {
        'host_workstation': {
          id: 'host_workstation',
          hostname: 'workstation.local',
          ip: '10.0.0.5',
          os: 'Linux',
          subnet: '10.0.0.0/24',
          status: 'compromised',
          compromiseLevel: 'user',
          isPivoted: false,
          services: [],
        }
      },
      facts: [],
      credentials: [
        {
          id: 'cred_svc',
          username: 'svc_mssql',
          password: 'Password2026#DB',
          hash: '$krb5tgs$23$*svc_mssql*hash...',
          hashType: 'sha256',
          isCracked: false,
          role: 'admin',
        }
      ],
      objectives: [],
    };

    const resSPN = CommandRouter.execute('GetUserSPNs.py -request', mockOp, 'operator');
    expect(resSPN.type).toBe('success');
    expect(resSPN.output).toContain('$krb5tgs$23$');
    expect(resSPN.output).toContain('kerberoast_hashes.txt');
    expect(resSPN.events?.heatDelta).toBe(18);
    expect(resSPN.events?.channel).toBe('identity');

    const resCrack = CommandRouter.execute('hashcat -m 13100 kerberoast_hashes.txt -a 0 wordlist.txt', mockOp, 'operator');
    expect(resCrack.type).toBe('success');
    expect(resCrack.output).toContain('Kerberos 5 TGS-REP etype 23');
    expect(resCrack.output).toContain('Password2026#DB');
    expect(resCrack.events?.crackedCredentialId).toBe('cred_svc');
    expect(resCrack.events?.crackedPassword).toBe('Password2026#DB');
  });

  it('executes secretsdump.py DCSync attack to compromise Domain Controller', () => {
    const mockOp: OperationState = {
      id: 'op_dcsync_test',
      profileId: 'prof_test',
      seed: 'SEED-TEST',
      title: 'DCSYNC OP',
      clientName: 'Client Test',
      targetCompany: 'Apex Financial',
      industry: 'Finance',
      difficulty: 4,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 0,
        tier: 'green',
        burnedAssets: [],
        socFeed: [],
      },
      hosts: {
        'host_dc': {
          id: 'host_dc',
          hostname: 'dc01.apex.local',
          ip: '10.0.3.10',
          os: 'Windows Server',
          subnet: '10.0.3.0/24',
          status: 'discovered',
          compromiseLevel: 'none',
          isCrownJewel: true,
          isPivoted: false,
          services: [
            { port: 88, protocol: 'tcp', name: 'kerberos', version: 'MS Kerberos', state: 'open' },
            { port: 389, protocol: 'tcp', name: 'ldap', version: 'MS AD LDAP', state: 'open' },
          ],
        }
      },
      facts: [],
      credentials: [],
      objectives: [
        {
          id: 'obj_crown_jewel',
          description: 'DCSync Domain Controller',
          isCompleted: false,
          isCrownJewel: true,
          category: 'exfil',
          xpReward: 500,
          creditReward: 800,
        }
      ],
    };

    const res = CommandRouter.execute('secretsdump.py 10.0.3.10', mockOp, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('krbtgt:502:');
    expect(res.output).toContain('Administrator:500:');
    expect(res.events?.heatDelta).toBe(35);
    expect(res.events?.channel).toBe('identity');
    expect(res.events?.compromiseHostId).toBe('host_dc');
    expect(res.events?.compromiseLevel).toBe('root');
    expect(res.events?.completeObjectiveId).toBe('obj_crown_jewel');
    expect(res.events?.fact?.label).toContain('Golden Ticket');
  });

  it('integrates harvested credentials dynamically into gameStore Case Board', () => {
    const { addCredential, crackCredential } = useGameStore.getState();
    const initialOp: OperationState = {
      id: 'op_store_test',
      profileId: 'p1',
      seed: 'SEED',
      title: 'OP TEST',
      clientName: 'Client',
      targetCompany: 'Test Corp',
      industry: 'FinTech',
      difficulty: 2,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_1',
      currentDirectory: '/home/operator',
      hosts: {},
      facts: [],
      credentials: [],
      objectives: [],
      detection: { network: 0, host: 0, identity: 0, web: 0, email: 0, overall: 0, tier: 'green', burnedAssets: [], socFeed: [] },
    };
    useGameStore.setState({ activeOperation: initialOp });

    // 1. Add harvested credential from phishing campaign
    addCredential({
      id: 'cred_phish_1',
      username: 'd.vance',
      password: 'Summer2024!',
      isCracked: true,
      domain: 'testcorp.corp',
      role: 'admin',
    });

    let current = useGameStore.getState().activeOperation;
    expect(current?.credentials.length).toBe(1);
    expect(current?.credentials[0].username).toBe('d.vance');
    expect(current?.credentials[0].isCracked).toBe(true);

    // 2. Add uncracked Kerberos ticket credential
    addCredential({
      id: 'cred_hash_2',
      username: 'e.rostova',
      hash: '$krb5tgs$23$*...',
      hashType: 'ntlm',
      isCracked: false,
      domain: 'testcorp.corp',
      role: 'user',
    });

    current = useGameStore.getState().activeOperation;
    expect(current?.credentials.length).toBe(2);

    // 3. Crack credential with hashcat
    crackCredential('cred_hash_2', 'TreasuryPass2024#');
    current = useGameStore.getState().activeOperation;
    const cracked = current?.credentials.find(c => c.id === 'cred_hash_2');
    expect(cracked?.isCracked).toBe(true);
    expect(cracked?.password).toBe('TreasuryPass2024#');
  });
});

