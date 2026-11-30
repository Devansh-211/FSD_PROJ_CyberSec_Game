// src/components/hacknet/HacknetMailPane.tsx
// Legacy Mail Client (Detached from active workspace; R4 cleaned)

import React, { useState } from 'react';
import { Mail, Inbox, Download, Award, CheckCircle2, User } from 'lucide-react';
import { useHacknetStore } from '../../store/hacknetStore';
import { useProfileStore } from '../../store/profileStore';
import { audioSynth } from '../../engine/audio';

export const HacknetMailPane: React.FC = () => {
  const { emails, readEmail, claimContract } = useHacknetStore();
  const { addCredits, addRep, addXP } = useProfileStore();

  const [selectedEmailId, setSelectedEmailId] = useState<string>(emails[0]?.id || '');
  const selectedEmail = emails.find(e => e.id === selectedEmailId) || emails[0];

  const handleSelectEmail = (id: string) => {
    audioSynth.playKeystroke();
    setSelectedEmailId(id);
    readEmail(id);
  };

  const handleClaimContract = (id: string) => {
    const reward = claimContract(id);
    if (reward) {
      addCredits(reward.credits);
      addRep(reward.rep);
      addXP(reward.xp);
      audioSynth.playObjectiveComplete();
    }
  };

  return (
    <div className="w-full h-full flex bg-[#09090B] text-[#D4D4D8] font-mono text-xs select-text overflow-hidden">
      <div className="w-1/3 min-w-[200px] border-r border-[#27272A] bg-[#121215] flex flex-col select-none">
        <div className="p-2.5 border-b border-[#27272A] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 font-bold text-xs text-[#FAFAFA]">
            <Inbox size={14} className="text-[#38BDF8]" />
            <span>ENCRYPTED MAIL SPOOL</span>
          </div>
          <span className="text-xs text-[#A1A1AA]">
            {emails.filter(e => !e.read).length} UNREAD
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#27272A]">
          {emails.map(email => {
            const isSelected = email.id === selectedEmailId;
            return (
              <div
                key={email.id}
                onClick={() => handleSelectEmail(email.id)}
                className={`p-2.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#18181B] border-l-2 border-[#38BDF8]'
                    : 'hover:bg-[#18181B]/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold truncate ${email.read ? 'text-[#A1A1AA]' : 'text-[#FAFAFA]'}`}>
                    {email.from.split('@')[0]}
                  </span>
                  <span className="text-xs text-[#A1A1AA]">{email.date}</span>
                </div>
                <div className={`text-xs truncate ${email.read ? 'text-[#A1A1AA]' : 'text-[#FAFAFA] font-medium'}`}>
                  {email.subject}
                </div>
                {email.attachmentTool && (
                  <div className="mt-1 flex items-center gap-1 text-xs text-[#38BDF8]">
                    <Download size={11} />
                    <span>TOOL: {email.attachmentTool}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-[#09090B] p-4 overflow-y-auto">
        {selectedEmail ? (
          <div className="space-y-4">
            <div className="bg-[#121215] p-3 rounded-sm border border-[#27272A]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-bold text-[#FAFAFA]">
                  {selectedEmail.subject}
                </span>
                <span className="text-xs text-[#A1A1AA]">{selectedEmail.date}</span>
              </div>
              <div className="text-xs text-[#A1A1AA] flex items-center gap-1.5 mt-1">
                <User size={12} className="text-[#38BDF8]" />
                <span>FROM:</span>
                <span className="text-[#FAFAFA] font-semibold">{selectedEmail.from}</span>
              </div>
            </div>

            <div className="bg-[#121215] p-4 rounded-sm border border-[#27272A] text-xs text-[#D4D4D8] whitespace-pre-wrap leading-relaxed font-mono">
              {selectedEmail.body}
            </div>

            <div className="bg-[#121215] p-3 rounded-sm border border-[#27272A] flex items-center justify-between">
              <div>
                <div className="text-xs text-[#A1A1AA] uppercase font-bold mb-1">
                  CONTRACT BOUNTY:
                </div>
                <div className="flex items-center gap-3 text-xs font-bold">
                  {selectedEmail.contractReward && (
                    <>
                      <span className="text-[#10B981]">+{selectedEmail.contractReward.credits} CREDITS</span>
                      <span className="text-[#38BDF8]">+{selectedEmail.contractReward.rep} REP</span>
                      <span className="text-[#F59E0B]">+{selectedEmail.contractReward.xp} XP</span>
                    </>
                  )}
                </div>
              </div>

              {selectedEmail.claimed ? (
                <div className="flex items-center gap-1 text-xs font-bold text-[#10B981] bg-[#10B981]/15 px-3 py-1.5 rounded-sm border border-[#10B981]/40">
                  <CheckCircle2 size={14} />
                  <span>BOUNTY CLAIMED</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleClaimContract(selectedEmail.id)}
                  className="px-3 py-1.5 rounded-sm font-bold text-xs flex items-center gap-1.5 bg-[#38BDF8] text-[#09090B] hover:opacity-90"
                >
                  <Award size={14} />
                  <span>CLAIM CONTRACT BOUNTY</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#A1A1AA]">
            <Mail size={32} className="mb-2 text-[#A1A1AA]" />
            <p>Select a message from the encrypted spool</p>
          </div>
        )}
      </div>
    </div>
  );
};
