// src/components/screens/LoginScreen.tsx
// High-Contrast Dark Obsidian Operator Login & Authentication Portal

import React, { useState, useEffect } from 'react';
import {
  Shield,
  Terminal,
  Lock,
  KeyRound,
  User,
  UserPlus,
  LogIn,
  Cloud,
  HardDrive,
  Sparkles,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Cpu
} from 'lucide-react';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { ProfileRecord } from '../../engine/types';

export const LoginScreen: React.FC = () => {
  const {
    profilesList,
    currentProfile,
    selectProfile,
    authenticateProfile,
    createProfile,
    loginCloud,
    registerCloud,
    isCloudSynced,
    loadAllProfiles,
  } = useProfileStore();

  const { setScreen, addToast } = useUIStore();

  const [mode, setMode] = useState<'login' | 'register' | 'cloud'>('login');
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [passcode, setPasscode] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Registration state
  const [newHandle, setNewHandle] = useState<string>('');
  const [newAvatar, setNewAvatar] = useState<string>('specter');
  const [newPasscode, setNewPasscode] = useState<string>('');

  // Cloud state
  const [cloudCallsign, setCloudCallsign] = useState<string>('');
  const [cloudPassword, setCloudPassword] = useState<string>('');
  const [isCloudRegister, setIsCloudRegister] = useState<boolean>(false);

  useEffect(() => {
    loadAllProfiles();
  }, [loadAllProfiles]);

  useEffect(() => {
    if (profilesList.length > 0 && !selectedProfileId) {
      setSelectedProfileId(profilesList[0].id);
    }
  }, [profilesList, selectedProfileId]);

  const targetProfile: ProfileRecord | undefined = profilesList.find((p) => p.id === selectedProfileId);

  const handleLocalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProfile) {
      setErrorMsg('No operator profile selected.');
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      if (targetProfile.isProtected) {
        if (!passcode) {
          setErrorMsg('Passcode required for protected operator session.');
          setIsSubmitting(false);
          return;
        }
        const authRes = await authenticateProfile(targetProfile.id, passcode);
        if (!authRes.success) {
          audioSynth.playAlert('warning');
          setErrorMsg(authRes.message || 'Invalid operator passcode.');
          setIsSubmitting(false);
          return;
        }
      } else {
        await selectProfile(targetProfile.id);
      }

      audioSynth.playCommandSubmit();
      addToast('Session Authenticated', `Welcome back, Operator ${targetProfile.handle}`, 'success');
      setScreen('hub');
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHandle = newHandle.trim();
    if (!cleanHandle) {
      setErrorMsg('Operator handle/callsign is required.');
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const created = await createProfile(cleanHandle, newAvatar, newPasscode.trim() || undefined);
      await selectProfile(created.id);
      audioSynth.playObjectiveComplete();
      addToast('Operator Initialized', `Dossier created for ${created.handle}`, 'success');
      setScreen('hub');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create operator profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloudAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudCallsign || !cloudPassword) {
      setErrorMsg('Callsign and security token are required.');
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const fn = isCloudRegister ? registerCloud : loginCloud;
      const res = await fn(cloudCallsign, cloudPassword);
      if (res.success) {
        audioSynth.playObjectiveComplete();
        addToast('Cloud Authenticated', res.message, 'success');
        setScreen('hub');
      } else {
        audioSynth.playAlert('warning');
        setErrorMsg(res.message);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Cloud sync connection failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickGuest = async () => {
    audioSynth.playCommandSubmit();
    const guestHandle = `GUEST_${Math.floor(1000 + Math.random() * 9000)}`;
    const guest = await createProfile(guestHandle, 'specter');
    await selectProfile(guest.id);
    addToast('Guest Session Initialized', `Temporary clearance granted for ${guestHandle}`, 'info');
    setScreen('hub');
  };

  return (
    <div className="h-full w-full bg-[#09090B] text-[#FAFAFA] flex flex-col items-center justify-center p-4 select-none font-mono">
      {/* Container Box */}
      <div className="w-full max-w-md bg-[#121215] border border-[#27272A] rounded-md shadow-2xl overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="px-5 py-3.5 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-sm bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
              <Terminal size={14} />
            </div>
            <span className="text-xs font-bold tracking-wider uppercase text-[#FAFAFA]">
              GRIDSHIELD <span className="text-[#10B981]">//</span> AUTH PORTAL
            </span>
          </div>
          <Badge variant="green" size="sm">SANDBOX ONLINE</Badge>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-3 border-b border-[#27272A] bg-[#09090B] text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`py-2.5 font-bold transition-colors border-b-2 flex items-center justify-center gap-1.5 ${
              mode === 'login'
                ? 'border-[#10B981] text-[#10B981] bg-[#121215]'
                : 'border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            <LogIn size={13} />
            <span>OPERATOR</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`py-2.5 font-bold transition-colors border-b-2 flex items-center justify-center gap-1.5 ${
              mode === 'register'
                ? 'border-[#10B981] text-[#10B981] bg-[#121215]'
                : 'border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            <UserPlus size={13} />
            <span>NEW DOSSIER</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('cloud');
              setErrorMsg(null);
            }}
            className={`py-2.5 font-bold transition-colors border-b-2 flex items-center justify-center gap-1.5 ${
              mode === 'cloud'
                ? 'border-[#38BDF8] text-[#38BDF8] bg-[#121215]'
                : 'border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            <Cloud size={13} />
            <span>CLOUD</span>
          </button>
        </div>

        {/* Body Form */}
        <div className="p-5 flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 bg-[#F43F5E]/10 border border-[#F43F5E]/30 rounded-sm text-xs text-[#F43F5E] flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* MODE 1: LOCAL LOGIN */}
          {mode === 'login' && (
            <form onSubmit={handleLocalLogin} className="flex flex-col gap-3.5">
              <div>
                <label className="text-xs text-[#A1A1AA] block mb-1.5 uppercase font-bold">
                  SELECT OPERATOR DOSSIER
                </label>
                {profilesList.length > 0 ? (
                  <select
                    value={selectedProfileId}
                    onChange={(e) => {
                      setSelectedProfileId(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="w-full bg-[#18181B] border border-[#27272A] rounded p-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#10B981]"
                  >
                    {profilesList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.handle} ({p.rank} · ¤{p.credits}) {p.isProtected ? '🔒' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-2.5 bg-[#18181B] border border-[#27272A] rounded text-xs text-[#A1A1AA]">
                    No saved operator profiles found. Create a new dossier or continue as Guest.
                  </div>
                )}
              </div>

              {targetProfile?.isProtected && (
                <div>
                  <label className="text-xs text-[#A1A1AA] block mb-1.5 uppercase font-bold flex items-center justify-between">
                    <span>SECURITY PASSCODE</span>
                    <span className="text-[#38BDF8] text-[10px]">ENCRYPTED</span>
                  </label>
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter security passcode..."
                    className="w-full bg-[#18181B] border border-[#27272A] rounded p-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#10B981]"
                  />
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isSubmitting || profilesList.length === 0}
                icon={<LogIn size={14} />}
                fullWidth
              >
                {isSubmitting ? 'AUTHENTICATING...' : 'ENTER OPERATIONS CONSOLE'}
              </Button>
            </form>
          )}

          {/* MODE 2: REGISTER PROFILE */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="flex flex-col gap-3.5">
              <div>
                <label className="text-xs text-[#A1A1AA] block mb-1.5 uppercase font-bold">
                  OPERATOR CALLSIGN / HANDLE
                </label>
                <input
                  type="text"
                  value={newHandle}
                  onChange={(e) => setNewHandle(e.target.value)}
                  placeholder="e.g. c1ph3r, zero_trace..."
                  maxLength={24}
                  className="w-full bg-[#18181B] border border-[#27272A] rounded p-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#10B981]"
                />
              </div>

              <div>
                <label className="text-xs text-[#A1A1AA] block mb-1.5 uppercase font-bold">
                  OPTIONAL PASSCODE (LOCK DOSSIER)
                </label>
                <input
                  type="password"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  placeholder="Leave empty for passwordless local access..."
                  className="w-full bg-[#18181B] border border-[#27272A] rounded p-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#10B981]"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isSubmitting}
                icon={<UserPlus size={14} />}
                fullWidth
              >
                {isSubmitting ? 'INITIALIZING DOSSIER...' : 'CREATE & MOUNT PROFILE'}
              </Button>
            </form>
          )}

          {/* MODE 3: CLOUD SYNC */}
          {mode === 'cloud' && (
            <form onSubmit={handleCloudAuth} className="flex flex-col gap-3.5">
              <div className="p-2.5 rounded bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-[11px] text-[#D4D4D8] leading-relaxed">
                Cloud Sync connects to a hosted Neon Postgres instance via Vercel Serverless. For standalone/offline gameplay, use <strong className="text-[#10B981]">OPERATOR</strong> or <strong className="text-[#10B981]">NEW DOSSIER</strong>.
              </div>

              <div>
                <label className="text-xs text-[#A1A1AA] block mb-1.5 uppercase font-bold">
                  NEON POSTGRES CALLSIGN
                </label>
                <input
                  type="text"
                  value={cloudCallsign}
                  onChange={(e) => setCloudCallsign(e.target.value)}
                  placeholder="Cloud account username..."
                  className="w-full bg-[#18181B] border border-[#27272A] rounded p-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <label className="text-xs text-[#A1A1AA] block mb-1.5 uppercase font-bold">
                  SECURITY KEY / TOKEN
                </label>
                <input
                  type="password"
                  value={cloudPassword}
                  onChange={(e) => setCloudPassword(e.target.value)}
                  placeholder="Cloud authentication token..."
                  className="w-full bg-[#18181B] border border-[#27272A] rounded p-2 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                <input
                  type="checkbox"
                  id="cloudReg"
                  checked={isCloudRegister}
                  onChange={(e) => setIsCloudRegister(e.target.checked)}
                  className="rounded bg-[#18181B] border-[#27272A]"
                />
                <label htmlFor="cloudReg" className="cursor-pointer">Register new cloud account</label>
              </div>

              <Button
                type="submit"
                variant="blue"
                size="md"
                disabled={isSubmitting}
                icon={<Cloud size={14} />}
                fullWidth
              >
                {isSubmitting ? 'CONNECTING...' : isCloudRegister ? 'REGISTER CLOUD ACCOUNT' : 'LOGIN & SYNC CLOUD'}
              </Button>
            </form>
          )}

          {/* Guest Shortcut Divider */}
          <div className="pt-2 border-t border-[#27272A] flex flex-col gap-2">
            <button
              type="button"
              onClick={handleQuickGuest}
              className="w-full py-2 bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] hover:border-[#3F3F46] rounded text-xs font-semibold text-[#D4D4D8] hover:text-[#FAFAFA] transition-colors flex items-center justify-center gap-2"
            >
              <Cpu size={13} className="text-[#10B981]" />
              <span>QUICK SANDBOX ENTRY (GUEST MODE)</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 bg-[#18181B] border-t border-[#27272A] flex items-center justify-between text-[11px] text-[#A1A1AA]">
          <span>STATUS: STANDALONE CLIENT</span>
          <span className="text-[#10B981]">100% OFFLINE CAPABLE</span>
        </div>
      </div>
    </div>
  );
};
