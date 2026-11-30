// src/components/modals/SafetyNoticeModal.tsx
import React from 'react';
import { ShieldCheck, AlertCircle, FileCheck } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';

export const SafetyNoticeModal: React.FC = () => {
  const { currentProfile, acceptSafetyNotice } = useProfileStore();
  const { activeModal, closeModal } = useUIStore();

  const isOpen = activeModal === 'safety' || (!!currentProfile && !currentProfile.hasSeenSafetyNotice);

  const handleAgree = async () => {
    await acceptSafetyNotice();
    closeModal();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="RULES OF ENGAGEMENT // SAFETY PROTOCOL"
      subtitle="SANDBOX ISOLATION & COMPLIANCE MANDATE"
      maxWidth="lg"
      headerColor="cyan"
    >
      <div className="space-y-4 font-mono text-xs">
        <div className="flex items-start gap-3 bg-[#38BDF8]/10 border border-[#38BDF8]/30 rounded-sm p-3 text-[#38BDF8]">
          <ShieldCheck size={24} className="shrink-0 mt-0.5" />
          <div>
            <span className="font-bold uppercase tracking-wider block mb-1">
              AUTHORIZED EDUCATIONAL SIMULATION ONLY
            </span>
            <p className="text-[#D4D4D8] leading-relaxed">
              GRIDSHIELD // OS is an educational cybersecurity sandbox designed to teach Red Team methodology, Blue Team incident response, and defensive remediation in an isolated client-side environment.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-[#D4D4D8]">
          <div className="flex items-start gap-2">
            <span className="text-[#10B981] font-bold">1.</span>
            <p>
              <strong className="text-[#FAFAFA]">Fictional Environment:</strong> All simulated companies, network topologies, employee names, email addresses, and server IPs are generated in browser memory.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <span className="text-[#10B981] font-bold">2.</span>
            <p>
              <strong className="text-[#FAFAFA]">Zero Real Network Traffic:</strong> The application never connects to, scans, or probes external networks. Commands run against a local state machine.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <span className="text-[#10B981] font-bold">3.</span>
            <p>
              <strong className="text-[#FAFAFA]">Dual-Hat Philosophy:</strong> Every vulnerability corresponds to a real CWE/MITRE concept with actionable defensive remediation.
            </p>
          </div>
        </div>

        <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 text-xs text-[#D4D4D8] flex items-center gap-2">
          <AlertCircle size={16} className="text-[#F59E0B] shrink-0" />
          <span>
            By proceeding, you agree to use this software solely for authorized learning and simulation.
          </span>
        </div>

        <div className="pt-2 flex justify-end">
          <Button
            variant="blue"
            size="md"
            icon={<FileCheck size={16} />}
            onClick={handleAgree}
            className="w-full sm:w-auto"
          >
            I ACKNOWLEDGE & AGREE
          </Button>
        </div>
      </div>
    </Modal>
  );
};
