// src/db/__tests__/persistence.test.ts
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { crc32, saveReport, getReportsForProfile } from '../persistence';
import { db } from '../database';
import type { ReportRecord } from '../../engine/types';

describe('Persistence & CRC32 Subsystem', () => {
  beforeEach(async () => {
    await db.reports.clear();
  });

  it('computes accurate CRC32 checksums', () => {
    const text1 = 'PHANTOM_OS_TEST_PAYLOAD';
    const text2 = 'PHANTOM_OS_TEST_PAYLOAD';
    const text3 = 'PHANTOM_OS_DIFFERENT_PAYLOAD';

    const hash1 = crc32(text1);
    const hash2 = crc32(text2);
    const hash3 = crc32(text3);

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);
    expect(hash1).toHaveLength(8);
  });

  it('saves and retrieves penetration test reports for a given operator profile', async () => {
    const mockReport: ReportRecord = {
      id: 'rep_test_01',
      profileId: 'prof_operator_01',
      operationId: 'op_shadow_01',
      title: 'OPERATION SHADOWFALL // 409',
      targetCompany: 'Meridian Financial Group',
      score: 8450,
      grade: 'GOLD',
      findingsCount: 3,
      markdownContent: '# PENETRATION TEST REPORT\n## Meridian Financial Group\n',
      createdAt: new Date().toISOString(),
    };

    await saveReport(mockReport);

    const reports = await getReportsForProfile('prof_operator_01');
    expect(reports.length).toBe(1);
    expect(reports[0].id).toBe('rep_test_01');
    expect(reports[0].targetCompany).toBe('Meridian Financial Group');
    expect(reports[0].grade).toBe('GOLD');
    expect(reports[0].markdownContent).toContain('# PENETRATION TEST REPORT');

    // Query non-existent profile returns empty array
    const emptyReports = await getReportsForProfile('prof_non_existent');
    expect(emptyReports.length).toBe(0);
  });
});
