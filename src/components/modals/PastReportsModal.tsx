// src/components/modals/PastReportsModal.tsx
// Archive viewer for past penetration test reports persisted in IndexedDB
import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { getReportsForProfile } from '../../db/persistence';
import type { ReportRecord } from '../../engine/types';
import { FileText, Download, Copy, Check, Calendar, Award, Shield, Search } from 'lucide-react';
import { audioSynth } from '../../engine/audio';

interface PastReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileId: string;
}

export const PastReportsModal: React.FC<PastReportsModalProps> = ({
  isOpen,
  onClose,
  profileId,
}) => {
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [selectedReport, setSelectedReport] = useState<ReportRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    if (isOpen && profileId) {
      setIsLoading(true);
      getReportsForProfile(profileId)
        .then(list => {
          setReports(list);
          if (list.length > 0) {
            setSelectedReport(list[0]);
          } else {
            setSelectedReport(null);
          }
        })
        .catch(console.error)
        .finally(() => setIsLoading(false));
    }
  }, [isOpen, profileId]);

  const filteredReports = reports.filter(r =>
    r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.targetCompany.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDownload = (report: ReportRecord) => {
    audioSynth.playCommandSubmit();
    const blob = new Blob([report.markdownContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PENTEST_REPORT_${report.targetCompany.replace(/[^a-zA-Z0-9]/g, '_')}_${report.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async (report: ReportRecord) => {
    audioSynth.playKeystroke();
    try {
      await navigator.clipboard.writeText(report.markdownContent);
      setCopiedId(report.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.warn('Copy failed', err);
    }
  };

  const getGradeBadge = (grade: string) => {
    switch (grade) {
      case 'PHANTOM':
        return <Badge variant="green" size="sm">PHANTOM</Badge>;
      case 'GOLD':
        return <Badge variant="amber" size="sm">GOLD</Badge>;
      case 'SILVER':
        return <Badge variant="cyan" size="sm">SILVER</Badge>;
      case 'BRONZE':
        return <Badge variant="gray" size="sm">BRONZE</Badge>;
      default:
        return <Badge variant="crimson" size="sm">{grade}</Badge>;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="AUDIT VAULT // ARCHIVED PENTEST REPORTS"
      maxWidth="2xl"
    >
      <div className="space-y-4 font-mono text-xs">
        {/* Search & Header */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#18181B] p-3 rounded-md border border-[#27272A]">
          <div className="flex items-center gap-2 flex-1">
            <Search size={14} className="text-[#A1A1AA] shrink-0" />
            <input
              type="text"
              placeholder="Search by company or operation codename..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="bg-transparent border-none text-[#FAFAFA] text-xs w-full focus:outline-none placeholder-[#A1A1AA]"
            />
          </div>
          <span className="text-xs text-[#A1A1AA]">
            {reports.length} Total Archived Reports
          </span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[#A1A1AA] italic">
            Querying IndexedDB audit records...
          </div>
        ) : reports.length === 0 ? (
          <div className="p-8 text-center space-y-2 bg-[#121215] rounded-md border border-[#27272A]">
            <FileText size={32} className="mx-auto text-[#A1A1AA]" />
            <h4 className="text-sm font-bold text-[#FAFAFA]">No Archived Reports Found</h4>
            <p className="text-xs text-[#D4D4D8] max-w-sm mx-auto">
              Complete an authorized engagement to generate and archive a debrief report.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[24rem]">
            {/* Reports List */}
            <div className="space-y-2 overflow-y-auto pr-1">
              {filteredReports.map(rep => {
                const isSelected = selectedReport?.id === rep.id;
                return (
                  <div
                    key={rep.id}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setSelectedReport(rep);
                    }}
                    className={`p-3 rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#18181B] border-[#10B981]'
                        : 'bg-[#121215] border-[#27272A] hover:border-[#3F3F46]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-[#FAFAFA] text-xs truncate max-w-[9rem]">
                        {rep.targetCompany}
                      </span>
                      {getGradeBadge(rep.grade)}
                    </div>
                    <div className="text-xs text-[#38BDF8] truncate font-semibold mb-1">
                      {rep.title}
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                      <span>{new Date(rep.createdAt).toLocaleDateString()}</span>
                      <span className="text-[#FAFAFA] font-bold tabular-nums">{rep.score.toLocaleString()} PTS</span>
                    </div>
                    {rep.walkthroughAssisted && (
                      <div className="mt-1">
                        <Badge variant="amber" size="sm">WALKTHROUGH</Badge>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selected Report Preview & Actions */}
            <div className="md:col-span-2 flex flex-col bg-[#09090B] rounded-md border border-[#27272A] overflow-hidden">
              {selectedReport ? (
                <>
                  <div className="flex items-center justify-between p-3 border-b border-[#27272A] bg-[#121215]">
                    <div className="min-w-0 pr-2">
                      <h4 className="text-xs font-bold text-[#FAFAFA] flex items-center gap-1.5 truncate">
                        <FileText size={13} className="text-[#38BDF8]" />
                        {selectedReport.targetCompany} Report
                      </h4>
                      <span className="text-xs text-[#A1A1AA] truncate block">
                        {selectedReport.title} // {new Date(selectedReport.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={copiedId === selectedReport.id ? <Check size={12} className="text-[#10B981]" /> : <Copy size={12} />}
                        onClick={() => handleCopy(selectedReport)}
                      >
                        {copiedId === selectedReport.id ? 'COPIED' : 'COPY'}
                      </Button>
                      <Button
                        variant="blue"
                        size="sm"
                        icon={<Download size={12} />}
                        onClick={() => handleDownload(selectedReport)}
                      >
                        DOWNLOAD
                      </Button>
                    </div>
                  </div>

                  <div className="flex-1 p-3 overflow-y-auto select-text font-mono text-xs text-[#D4D4D8] leading-relaxed">
                    <pre className="whitespace-pre-wrap font-mono">
                      {selectedReport.markdownContent}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-[#A1A1AA]">
                  Select a report from the list to preview
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
