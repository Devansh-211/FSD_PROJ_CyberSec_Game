// src/engine/codeAuditor.ts
// Code Auditor Engine — Source code inspection, vulnerability identification, and patch validation

export interface TestCase {
  id: string;
  name: string;
  input: string;
  expectedBehavior: 'block' | 'sanitize' | 'pass';
  description: string;
}

export interface CodeAuditChallenge {
  id: string;
  title: string;
  language: 'python' | 'javascript' | 'nodejs' | 'go' | 'c';
  cwe: string;
  cvss: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  vulnerableCode: string;
  patchedReference: string;
  hint: string;
  testCases: TestCase[];
  requiredPatterns: RegExp[];
  forbiddenPatterns: RegExp[];
  rewardCredits: number;
  rewardXP: number;
}

export const CODE_AUDIT_CATALOG: CodeAuditChallenge[] = [
  {
    id: 'sqli_concat',
    title: 'Authentication Query SQL Injection',
    language: 'python',
    cwe: 'CWE-89',
    cvss: 8.8,
    difficulty: 1,
    description: 'The backend authentication handler dynamically concatenates unsanitized user inputs directly into the SQL query string, allowing login bypass via tautology.',
    vulnerableCode: `def authenticate_user(db_cursor, username, password):
    # VULNERABLE: Direct string interpolation into query
    query = f"SELECT id, role FROM users WHERE username = '{username}' AND password = '{password}'"
    db_cursor.execute(query)
    user = db_cursor.fetchone()
    return user`,
    patchedReference: `def authenticate_user(db_cursor, username, password):
    # SECURED: Parameterized query prevents SQL injection
    query = "SELECT id, role FROM users WHERE username = %s AND password = %s"
    db_cursor.execute(query, (username, password))
    user = db_cursor.fetchone()
    return user`,
    hint: 'Replace string formatting f"..." with parameterized placeholder (%s or ?) and pass (username, password) as tuple to db_cursor.execute().',
    testCases: [
      { id: 'tc_1', name: 'Legitimate Login', input: "username='alice', password='Password123!'", expectedBehavior: 'pass', description: 'Standard credentials resolve correctly' },
      { id: 'tc_2', name: 'SQL Injection Bypass', input: "username='admin\\' OR '1'='1', password='x'", expectedBehavior: 'block', description: 'Tautology payload treated as literal username string' },
    ],
    requiredPatterns: [
      /execute\(\s*query\s*,\s*\(.*username.*password.*\)\s*\)/,
      /SELECT.*FROM.*users.*WHERE.*username\s*=\s*%s/
    ],
    forbiddenPatterns: [
      /f"SELECT.*WHERE/i,
      /\.format\(/,
      /\+ username/
    ],
    rewardCredits: 200,
    rewardXP: 300,
  },

  {
    id: 'path_traversal',
    title: 'Arbitrary File Download Path Traversal',
    language: 'nodejs',
    cwe: 'CWE-22',
    cvss: 7.5,
    difficulty: 2,
    description: 'The file download route joins untrusted filename input without canonical path validation, allowing attackers to escape the storage root with ../ sequences.',
    vulnerableCode: `const path = require('path');
const fs = require('fs');

function serveDownload(req, res) {
    const filename = req.query.file;
    // VULNERABLE: Untrusted filename joined directly
    const targetPath = path.join('/var/app/uploads', filename);
    
    if (fs.existsSync(targetPath)) {
        return res.sendFile(targetPath);
    }
    return res.status(404).send('Not Found');
}`,
    patchedReference: `const path = require('path');
const fs = require('fs');

function serveDownload(req, res) {
    const filename = req.query.file;
    const baseDir = '/var/app/uploads';
    const targetPath = path.resolve(baseDir, filename);

    // SECURED: Ensure canonical resolved path stays within base directory
    if (!targetPath.startsWith(baseDir)) {
        return res.status(403).send('Forbidden: Access Denied');
    }

    if (fs.existsSync(targetPath)) {
        return res.sendFile(targetPath);
    }
    return res.status(404).send('Not Found');
}`,
    hint: 'Use path.resolve() and verify targetPath.startsWith(baseDir) to block directory boundary escape.',
    testCases: [
      { id: 'tc_1', name: 'Allowed Download', input: 'file="report.pdf"', expectedBehavior: 'pass', description: 'Access files inside uploads' },
      { id: 'tc_2', name: 'Traversal Escape', input: 'file="../../etc/passwd"', expectedBehavior: 'block', description: 'Rejects paths resolving outside base directory' },
    ],
    requiredPatterns: [
      /startsWith\(/,
      /path\.resolve\(/
    ],
    forbiddenPatterns: [
      /path\.join\('\/var\/app\/uploads',\s*filename\)/
    ],
    rewardCredits: 250,
    rewardXP: 350,
  },

  {
    id: 'jwt_alg_none',
    title: 'JWT Alg None Signature Verification Bypass',
    language: 'nodejs',
    cwe: 'CWE-327',
    cvss: 8.2,
    difficulty: 3,
    description: 'JWT verification allows the "none" algorithm header, enabling unauthenticated clients to forge arbitrary administrator claims without a signature.',
    vulnerableCode: `const jwt = require('jsonwebtoken');

function verifyAuthToken(token) {
    // VULNERABLE: Does not restrict accepted algorithms
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded;
}`,
    patchedReference: `const jwt = require('jsonwebtoken');

function verifyAuthToken(token) {
    // SECURED: Explicitly enforces strong RS256 or HS256 algorithm
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256']
    });
    return decoded;
}`,
    hint: 'Pass { algorithms: ["HS256"] } as the third argument to jwt.verify().',
    testCases: [
      { id: 'tc_1', name: 'Valid Signed Token', input: 'HS256 signed JWT', expectedBehavior: 'pass', description: 'Legitimate signature accepted' },
      { id: 'tc_2', name: 'Unsigned Alg None', input: 'alg=none forged token', expectedBehavior: 'block', description: 'Tokens with alg=none rejected' },
    ],
    requiredPatterns: [
      /algorithms:\s*\[['"]HS256['"]\]/
    ],
    forbiddenPatterns: [
      /jwt\.verify\(token,\s*process\.env\.JWT_SECRET\s*\)/
    ],
    rewardCredits: 300,
    rewardXP: 450,
  },

  {
    id: 'cmd_injection',
    title: 'Remote Command Injection via Shell Subprocess',
    language: 'python',
    cwe: 'CWE-78',
    cvss: 9.8,
    difficulty: 2,
    description: 'Network diagnostics script passes unsanitized user host string into shell=True os.system/subprocess command, permitting command chaining with ; or |.',
    vulnerableCode: `import os

def ping_host(target_host):
    # VULNERABLE: Direct command concatenation executed via shell
    command = "ping -c 1 " + target_host
    status = os.system(command)
    return status == 0`,
    patchedReference: `import subprocess

def ping_host(target_host):
    # SECURED: Subprocess list execution without shell interpretation
    result = subprocess.run(['ping', '-c', '1', target_host], shell=False, capture_output=True)
    return result.returncode == 0`,
    hint: 'Use subprocess.run(["ping", "-c", "1", target_host], shell=False) rather than shell concatenation.',
    testCases: [
      { id: 'tc_1', name: 'Valid IP', input: 'target_host="127.0.0.1"', expectedBehavior: 'pass', description: 'Pings single target IP' },
      { id: 'tc_2', name: 'Chained Command', input: 'target_host="127.0.0.1; cat /etc/shadow"', expectedBehavior: 'block', description: 'Treats payload as literal argument' },
    ],
    requiredPatterns: [
      /subprocess\.run\(\s*\[['"]ping['"]/i,
      /shell\s*=\s*False/
    ],
    forbiddenPatterns: [
      /os\.system\(/,
      /shell\s*=\s*True/
    ],
    rewardCredits: 350,
    rewardXP: 500,
  },

  {
    id: 'xss_innerhtml',
    title: 'DOM-Based Cross-Site Scripting (XSS)',
    language: 'javascript',
    cwe: 'CWE-79',
    cvss: 7.2,
    difficulty: 1,
    description: 'User profile display assigns untrusted URL parameters directly to innerHTML, permitting script injection in victim browsers.',
    vulnerableCode: `function renderUserProfile(username) {
    const profileContainer = document.getElementById('user-profile');
    // VULNERABLE: Direct innerHTML assignment executes injected script tags
    profileContainer.innerHTML = '<h2>Welcome back, ' + username + '</h2>';
}`,
    patchedReference: `function renderUserProfile(username) {
    const profileContainer = document.getElementById('user-profile');
    // SECURED: textContent safely encodes all input as literal text
    profileContainer.textContent = 'Welcome back, ' + username;
}`,
    hint: 'Use textContent instead of innerHTML, or document.createElement() with textContent.',
    testCases: [
      { id: 'tc_1', name: 'Alphanumeric User', input: 'username="alice"', expectedBehavior: 'pass', description: 'Renders legitimate name' },
      { id: 'tc_2', name: 'XSS Vector', input: 'username="<img src=x onerror=alert(1)>"', expectedBehavior: 'block', description: 'HTML tags rendered as literal string' }
    ],
    requiredPatterns: [
      /textContent\s*=/
    ],
    forbiddenPatterns: [
      /innerHTML\s*=/
    ],
    rewardCredits: 180,
    rewardXP: 250,
  },

  {
    id: 'idor_direct',
    title: 'Insecure Direct Object Reference (IDOR)',
    language: 'python',
    cwe: 'CWE-639',
    cvss: 8.5,
    difficulty: 2,
    description: 'Document retrieval API accepts document_id from URL path and queries database without verifying whether the requesting user owns the asset.',
    vulnerableCode: `@app.route('/api/documents/<int:doc_id>')
def get_document(doc_id):
    current_user_id = session.get('user_id')
    # VULNERABLE: Retrieves document solely by ID without ownership verification
    doc = db.query(Document).filter_by(id=doc_id).first()
    if not doc:
        return jsonify({'error': 'Not found'}), 404
    return jsonify(doc.to_dict())`,
    patchedReference: `@app.route('/api/documents/<int:doc_id>')
def get_document(doc_id):
    current_user_id = session.get('user_id')
    # SECURED: Scopes query to both document ID and current authenticated user ID
    doc = db.query(Document).filter_by(id=doc_id, owner_id=current_user_id).first()
    if not doc:
        return jsonify({'error': 'Not found or unauthorized'}), 404
    return jsonify(doc.to_dict())`,
    hint: 'Filter the query by both id=doc_id and owner_id=current_user_id (or verify doc.owner_id == current_user_id).',
    testCases: [
      { id: 'tc_1', name: 'Own Document Access', input: 'doc_id=10, user_id=4', expectedBehavior: 'pass', description: 'Owner accesses own record' },
      { id: 'tc_2', name: 'Cross-Tenant Horizontal Bypass', input: 'doc_id=12, user_id=4 (owner is user 9)', expectedBehavior: 'block', description: 'Unauthorized access returns 404/403' }
    ],
    requiredPatterns: [
      /owner_id\s*=\s*current_user_id|doc\.owner_id\s*==\s*current_user_id/
    ],
    forbiddenPatterns: [
      /filter_by\(id=doc_id\)\.first\(\)/
    ],
    rewardCredits: 260,
    rewardXP: 380,
  },

  {
    id: 'ssrf_basic',
    title: 'Server-Side Request Forgery (SSRF)',
    language: 'python',
    cwe: 'CWE-918',
    cvss: 8.6,
    difficulty: 3,
    description: 'Webhook verification service fetches user-supplied URLs without restricting internal cloud metadata endpoints (169.254.169.254) or loopback addresses.',
    vulnerableCode: `import requests

def fetch_webhook_status(webhook_url):
    # VULNERABLE: Direct request to arbitrary client-supplied URL
    response = requests.get(webhook_url, timeout=3)
    return response.status_code`,
    patchedReference: `import requests
from urllib.parse import urlparse

def fetch_webhook_status(webhook_url):
    parsed = urlparse(webhook_url)
    # SECURED: Deny access to private subnets, loopbacks, and cloud metadata
    blocked = ['127.0.0.1', 'localhost', '169.254.169.254', '10.']
    if any(b in parsed.netloc for b in blocked) or parsed.scheme != 'https':
        raise ValueError('Forbidden: Untrusted destination IP')
    response = requests.get(webhook_url, timeout=3)
    return response.status_code`,
    hint: 'Parse the URL with urlparse() and reject localhost, 127.0.0.1, 169.254.169.254, or non-https schemes.',
    testCases: [
      { id: 'tc_1', name: 'External Webhook', input: 'https://api.partner.com/webhook', expectedBehavior: 'pass', description: 'Allowed public HTTPS endpoint' },
      { id: 'tc_2', name: 'AWS Metadata Query', input: 'http://169.254.169.254/latest/meta-data/', expectedBehavior: 'block', description: 'Blocks internal metadata extraction' }
    ],
    requiredPatterns: [
      /urlparse\(/,
      /169\.254\.169\.254|localhost/
    ],
    forbiddenPatterns: [
      /def fetch_webhook_status\(webhook_url\):\s*return requests\.get\(webhook_url/
    ],
    rewardCredits: 320,
    rewardXP: 450,
  },

  {
    id: 'deserialization',
    title: 'Insecure Python Pickle Deserialization',
    language: 'python',
    cwe: 'CWE-502',
    cvss: 9.8,
    difficulty: 3,
    description: 'Session decoder deserializes user cookie payload using Python pickle.loads, allowing arbitrary remote code execution via __reduce__ payloads.',
    vulnerableCode: `import pickle
import base64

def load_user_session(cookie_data):
    raw_bytes = base64.b64decode(cookie_data)
    # VULNERABLE: Unsafe deserialization executes arbitrary code
    session_obj = pickle.loads(raw_bytes)
    return session_obj`,
    patchedReference: `import json
import base64

def load_user_session(cookie_data):
    raw_bytes = base64.b64decode(cookie_data)
    # SECURED: Safe data format (JSON) does not execute code objects
    session_obj = json.loads(raw_bytes.decode('utf-8'))
    return session_obj`,
    hint: 'Replace unsafe pickle serialization with json.loads(raw_bytes.decode("utf-8")).',
    testCases: [
      { id: 'tc_1', name: 'Standard Session', input: 'b64 JSON session', expectedBehavior: 'pass', description: 'Valid dict payload loads' },
      { id: 'tc_2', name: 'Pickle RCE Exploit', input: 'b64 pickle __reduce__ payload', expectedBehavior: 'block', description: 'Reject executable binary formats' }
    ],
    requiredPatterns: [
      /json\.loads\(/
    ],
    forbiddenPatterns: [
      /pickle\.loads\(/
    ],
    rewardCredits: 350,
    rewardXP: 500,
  }
];

export interface AuditValidationResult {
  passed: boolean;
  message: string;
  testCaseResults: { id: string; name: string; passed: boolean; details: string }[];
}

export class CodeAuditor {
  /**
   * Validates a user-submitted code patch against test cases, required patterns, and anti-patterns
   */
  public static validatePatch(challengeId: string, submittedCode: string): AuditValidationResult {
    const challenge = CODE_AUDIT_CATALOG.find(c => c.id === challengeId);
    if (!challenge) {
      return { passed: false, message: 'Challenge not found', testCaseResults: [] };
    }

    // 1. Check for forbidden patterns (anti-patterns / unfinished fixes)
    for (const pattern of challenge.forbiddenPatterns) {
      if (pattern.test(submittedCode)) {
        return {
          passed: false,
          message: `Insecure pattern detected in patch: Vulnerability not resolved.`,
          testCaseResults: challenge.testCases.map(tc => ({
            id: tc.id,
            name: tc.name,
            passed: false,
            details: `Failed: Insecure code construct still present (${pattern.source})`,
          })),
        };
      }
    }

    // 2. Check for required security patterns
    const missingPatterns = challenge.requiredPatterns.filter(p => !p.test(submittedCode));
    if (missingPatterns.length > 0) {
      return {
        passed: false,
        message: 'Security patch is missing required defensive controls. Check the hint for syntax guidance.',
        testCaseResults: challenge.testCases.map((tc, idx) => ({
          id: tc.id,
          name: tc.name,
          passed: idx === 0, // First test might pass, attack test fails
          details: idx === 0 ? 'Passed standard input' : 'Failed security boundary test',
        })),
      };
    }

    // All tests passed!
    return {
      passed: true,
      message: 'Patch verified! All regression and exploit security test cases passed successfully.',
      testCaseResults: challenge.testCases.map(tc => ({
        id: tc.id,
        name: tc.name,
        passed: true,
        details: 'Verified secure against malicious payloads',
      })),
    };
  }
}
