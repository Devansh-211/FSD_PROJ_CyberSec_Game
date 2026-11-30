import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  UserPlus,
  Play,
  Trash2,
  Shield,
  Award,
  Coins,
  Lock,
  KeyRound,
  Cloud,
  HardDrive,
  Download,
  Upload,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { exportProfileData, importProfileData } from '../../db/persistence';
import type { ProfileRecord } from '../../engine/types';

export const ProfileSelectScreen: React.FC = () => {
  const {
    profilesList,
    currentProfile,
    selectProfile,
    authenticateProfile,
    deleteProfile,
    loadAllProfiles,
    createProfile,
    loginCloud,
    registerCloud,
    isCloudSynced,
  } = useProfileStore();

  const { setScreen, openModal, addToast } = useUIStore();

  const [activeTab, setActiveTab] = useState<'profiles' | 'cloud_login' | 'cloud_register'>('profiles');
  const [authModalProfile, setAuthModalProfile] = useState<ProfileRecord | null>(null);
  const [authPasscode, setAuthPasscode] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  // Cloud Auth form state
  const [callsignInput, setCallsignInput] = useState<string>('');
  const [cloudPasscodeInput, setCloudPasscodeInput] = useState<string>('');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudLoading, setCloudLoading] = useState<boolean>(false);

  // Decommission confirmation state
  const [decommissionTarget, setDecommissionTarget] = useState<{ id: string; handle: string } | null>(null);

  useEffect(() => {
    loadAllProfiles();
  }, []);

  const handleSelectAndLaunch = async (prof: ProfileRecord) => {
    if (prof.isProtected) {
      setAuthModalProfile(prof);
      setAuthPasscode('');
      setAuthError(null);
      return;
    }
    await selectProfile(prof.id);
    audioSynth.playCommandSubmit();
    setScreen('hub');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authModalProfile) return;
    setIsVerifying(true);
    setAuthError(null);

    const res = await authenticateProfile(authModalProfile.id, authPasscode);
    setIsVerifying(false);

    if (res.success) {
      audioSynth.playCommandSubmit();
      setAuthModalProfile(null);
      setScreen('hub');
    } else {
      audioSynth.playAlert('warning');
      setAuthError(res.message);
    }
  };

  const handleCloudAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callsignInput || !cloudPasscodeInput) return;
    setCloudLoading(true);
    setCloudError(null);

    const action = activeTab === 'cloud_register' ? registerCloud : loginCloud;
    const res = await action(callsignInput, cloudPasscodeInput);
    setCloudLoading(false);

    if (res.success) {
      audioSynth.playObjectiveComplete();
      addToast('Cloud Sync Active', res.message, 'success');
      setScreen('hub');
    } else {
      audioSynth.playAlert('warning');
      setCloudError(res.message);
    }
  };

  const handleLaunchQuickGuest = async () => {
    audioSynth.playCommandSubmit();
    const guestHandle = `OPERATOR_${Math.floor(1000 + Math.random() * 9000)}`;
    const guestProf = await createProfile(guestHandle, 'specter');
    await selectProfile(guestProf.id);
    addToast('Guest Session Initialized', `Welcome, ${guestHandle}. Offline sandbox ready.`, 'info');
    setScreen('hub');
  };

  const handleExportBackup = async (profileId: string) => {
    try {
      const json = await exportProfileData(profileId);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gridshield_backup_${profileId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Backup Exported', 'Operator dossier encrypted JSON downloaded', 'success');
    } catch {
      addToast('Export Error', 'Failed to generate backup JSON', 'error');
    }
  };

  const handleImportBackup = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = await importProfileData(text);
        await loadAllProfiles();
        await selectProfile(imported.id);
        addToast('Dossier Restored', `Successfully loaded operator ${imported.handle}`, 'success');
        setScreen('hub');
      } catch (err: any) {
        addToast('Import Failed', err?.message || 'Invalid backup file format', 'error');
      }
    };
    input.click();
  };

  const confirmDecommission = async () => {
    if (!decommissionTarget) return;
    audioSynth.playAlert('warning');
    await deleteProfile(decommissionTarget.id);
    setDecommissionTarget(null);
    addToast('Dossier Decommissioned', `Operator record removed from local device`, 'info');
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] p-6 sm:p-10 select-none overflow-y-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 max-w-5xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft size={16} />}
            onClick={() => setScreen('hub')}
          >
            MISSIONS
          </Button>
          <span className="text-[#A1A1AA] font-mono">/</span>
          <h2 className="font-mono text-lg font-bold text-[#FAFAFA] uppercase tracking-wider">
            OPERATOR DOSSIERS // ACCESS CONTROL
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Upload size={14} />}
            onClick={handleImportBackup}
            title="Import Dossier JSON Backup"
          >
            IMPORT JSON
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<UserPlus size={16} />}
            onClick={() => openModal('new_profile')}
          >
            NEW OPERATOR
          </Button>
        </div>
      </div>

      {/* Gateway Segmented Switcher */}
      <div className="max-w-5xl mx-auto w-full mb-6 flex flex-wrap items-center gap-2 font-mono text-xs border-b border-[#27272A] pb-3">
        <button
          onClick={() => setActiveTab('profiles')}
          className={`px-3 py-1.5 rounded-sm border font-bold flex items-center gap-1.5 transition-colors ${
            activeTab === 'profiles'
              ? 'bg-[#18181B] border-[#10B981] text-[#FAFAFA]'
              : 'border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#121215]'
          }`}
        >
          <HardDrive size={13} className="text-[#10B981]" />
          <span>LOCAL DOSSIERS ({profilesList.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('cloud_login')}
          className={`px-3 py-1.5 rounded-sm border font-bold flex items-center gap-1.5 transition-colors ${
            activeTab === 'cloud_login'
              ? 'bg-[#18181B] border-[#38BDF8] text-[#FAFAFA]'
              : 'border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#121215]'
          }`}
        >
          <Cloud size={13} className="text-[#38BDF8]" />
          <span>NEON CLOUD SIGN-IN</span>
        </button>

        <button
          onClick={() => setActiveTab('cloud_register')}
          className={`px-3 py-1.5 rounded-sm border font-bold flex items-center gap-1.5 transition-colors ${
            activeTab === 'cloud_register'
              ? 'bg-[#18181B] border-[#38BDF8] text-[#FAFAFA]'
              : 'border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#121215]'
          }`}
        >
          <UserPlus size={13} className="text-[#38BDF8]" />
          <span>PROVISION CLOUD DOSSIER</span>
        </button>

        <button
          onClick={handleLaunchQuickGuest}
          className="ml-auto px-3 py-1.5 rounded-sm border border-[#F59E0B]/50 hover:border-[#F59E0B] bg-[#F59E0B]/10 hover:bg-[#F59E0B]/20 text-[#F59E0B] font-bold flex items-center gap-1.5 transition-colors"
          title="Instant offline play without setup"
        >
          <Sparkles size={13} />
          <span>1-CLICK GUEST SANDBOX</span>
        </button>
      </div>

      {/* Cloud Authentication Pane */}
      {(activeTab === 'cloud_login' || activeTab === 'cloud_register') && (
        <div className="max-w-md mx-auto w-full bg-[#121215] border border-[#38BDF8]/40 rounded-md p-6 font-mono text-xs space-y-4 my-8">
          <div className="border-b border-[#27272A] pb-3">
            <h3 className="font-bold text-[#FAFAFA] text-sm uppercase flex items-center gap-2">
              <Cloud size={16} className="text-[#38BDF8]" />
              {activeTab === 'cloud_login' ? 'NEON CLOUD OPERATOR LOGIN' : 'PROVISION CLOUD DOSSIER'}
            </h3>
            <p className="text-[#A1A1AA] mt-1 leading-relaxed">
              {activeTab === 'cloud_login'
                ? 'Authenticate with your persistent callsign and passcode stored in Postgres.'
                : 'Create a permanent cross-device operator account synced to Vercel + Neon Postgres.'}
            </p>
          </div>

          <form onSubmit={handleCloudAuthSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#A1A1AA] uppercase">CALLSIGN / HANDLE</label>
              <input
                type="text"
                value={callsignInput}
                onChange={(e) => setCallsignInput(e.target.value.toUpperCase())}
                placeholder="e.g. SPECTER_01"
                required
                className="w-full bg-[#18181B] border border-[#27272A] focus:border-[#38BDF8] rounded p-2 text-[#FAFAFA] font-mono text-xs focus:outline-none uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#A1A1AA] uppercase">PASSCODE / PIN</label>
              <input
                type="password"
                value={cloudPasscodeInput}
                onChange={(e) => setCloudPasscodeInput(e.target.value)}
                placeholder="Minimum 4 characters..."
                required
                className="w-full bg-[#18181B] border border-[#27272A] focus:border-[#38BDF8] rounded p-2 text-[#FAFAFA] font-mono text-xs focus:outline-none"
              />
            </div>

            {cloudError && (
              <div className="p-2.5 rounded bg-[#F43F5E]/10 border border-[#F43F5E]/40 text-[#F43F5E] text-xs">
                {cloudError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={cloudLoading || !callsignInput || !cloudPasscodeInput}
              className="w-full"
            >
              {cloudLoading
                ? 'CONNECTING TO CLOUD...'
                : activeTab === 'cloud_login'
                ? 'SIGN IN TO CLOUD'
                : 'CREATE CLOUD DOSSIER'}
            </Button>
          </form>
        </div>
      )}

      {/* Profiles Grid */}
      {activeTab === 'profiles' && (
      <div className="max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Create Profile Tile */}
        <div
          onClick={() => openModal('new_profile')}
          className="h-44 border border-dashed border-[#3F3F46] hover:border-[#10B981] hover:bg-[#10B981]/5 rounded-md flex flex-col items-center justify-center cursor-pointer transition-colors group p-5 text-center"
        >
          <div className="w-10 h-10 rounded-sm bg-[#18181B] border border-[#27272A] group-hover:border-[#10B981] text-[#A1A1AA] group-hover:text-[#10B981] flex items-center justify-center mb-2.5 transition-colors">
            <UserPlus size={20} />
          </div>
          <span className="font-mono text-xs font-bold text-[#FAFAFA] group-hover:text-[#10B981] uppercase tracking-wider">
            INITIALIZE NEW DOSSIER
          </span>
          <span className="font-mono text-xs text-[#A1A1AA] mt-1">
            Create a fresh callsign for Red &amp; Blue sandbox labs
          </span>
        </div>

        {/* Existing Profiles */}
        {profilesList.map((prof) => {
          const isSelected = currentProfile?.id === prof.id;

          return (
            <Card
              key={prof.id}
              accentColor={isSelected ? 'green' : 'none'}
              hoverEffect
              className={`flex flex-col justify-between cursor-pointer border transition-colors ${
                isSelected ? 'border-[#10B981] bg-[#18181B]' : 'border-[#27272A]'
              }`}
              onClick={() => handleSelectAndLaunch(prof)}
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-sm bg-[#18181B] border border-[#3F3F46] flex items-center justify-center font-mono font-bold text-[#10B981] text-base relative">
                      {prof.handle.substring(0, 2).toUpperCase()}
                      {prof.isProtected && (
                        <div className="absolute -top-1 -right-1 bg-[#121215] border border-[#F59E0B] rounded-sm p-0.5 text-[#F59E0B]">
                          <Lock size={10} />
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="font-mono text-base font-bold text-[#FAFAFA] flex items-center gap-1.5">
                        {prof.handle}
                        {isSelected && (
                          <span className="text-xs text-[#10B981] font-mono font-normal">
                            [ACTIVE]
                          </span>
                        )}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge variant="blue" size="sm">
                          {prof.rank}
                        </Badge>
                        {prof.isProtected && (
                          <Badge variant="amber" size="sm">
                            PIN SECURED
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportBackup(prof.id);
                      }}
                      className="text-[#A1A1AA] hover:text-[#38BDF8] p-1.5 rounded-sm hover:bg-[#18181B] transition-colors"
                      title="Export backup JSON"
                    >
                      <Download size={14} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDecommissionTarget({ id: prof.id, handle: prof.handle });
                      }}
                      className="text-[#A1A1AA] hover:text-[#F43F5E] p-1.5 rounded-sm hover:bg-[#18181B] transition-colors"
                      title="Decommission dossier"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Dossier Stats */}
                <div className="grid grid-cols-3 gap-2 py-2 font-mono text-xs border-y border-[#27272A] my-2">
                  <div>
                    <span className="text-xs text-[#A1A1AA] uppercase block">XP</span>
                    <span className="font-bold text-[#FAFAFA] text-xs tabular-nums">{prof.xp}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[#A1A1AA] uppercase block">CREDITS</span>
                    <span className="font-bold text-[#38BDF8] text-xs tabular-nums">¤ {prof.credits}</span>
                  </div>
                  <div>
                    <span className="text-xs text-[#A1A1AA] uppercase block">REP</span>
                    <span className="font-bold text-[#F59E0B] text-xs tabular-nums">✦ {prof.rep}</span>
                  </div>
                </div>

                <div className="font-mono text-xs text-[#A1A1AA] mt-2">
                  Last engagement: {new Date(prof.lastPlayed).toLocaleDateString()}
                </div>
              </div>

              <div className="mt-4 pt-2">
                <Button
                  variant={isSelected ? 'primary' : 'secondary'}
                  size="sm"
                  icon={prof.isProtected ? <Lock size={14} /> : <Play size={14} />}
                  onClick={() => handleSelectAndLaunch(prof)}
                  className="w-full"
                >
                  {prof.isProtected ? 'UNLOCK & DEPLOY' : 'DEPLOY OPERATOR'}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
      )}

      {/* Decommission Confirmation Modal */}
      {decommissionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/85 backdrop-blur-sm select-none">
          <div className="max-w-md w-full bg-[#121215] border border-[#F43F5E] rounded-md p-5 space-y-4 font-mono">
            <div className="flex items-center gap-2 text-[#F43F5E] font-bold text-sm uppercase">
              <AlertTriangle size={16} />
              <span>CONFIRM DOSSIER DECOMMISSION</span>
            </div>
            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              Are you sure you want to permanently decommission operator dossier for <strong className="text-[#FAFAFA]">"{decommissionTarget.handle}"</strong>?
              All local career achievements, unlocked rigs, and operation logs associated with this profile will be purged.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#27272A]">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDecommissionTarget(null)}
              >
                CANCEL
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 size={13} />}
                onClick={confirmDecommission}
              >
                DECOMMISSION
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Operator Passcode Verification Modal */}
      {authModalProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/85 backdrop-blur-sm select-none">
          <div className="max-w-md w-full bg-[#121215] border border-[#10B981] rounded-md p-4 space-y-3 font-mono">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
              <div className="flex items-center gap-2 text-[#10B981] font-bold text-xs uppercase">
                <KeyRound size={15} />
                <span>OPERATOR AUTHENTICATION // {authModalProfile.handle}</span>
              </div>
              <button
                onClick={() => setAuthModalProfile(null)}
                className="text-[#A1A1AA] hover:text-[#FAFAFA] text-xs"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              This operator dossier is protected with salted cryptographic credentials. Enter your passcode to unlock workspace clearance.
            </p>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#A1A1AA] uppercase tracking-wider block">
                  PASSCODE / PIN
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#10B981] font-mono pointer-events-none">
                    #
                  </span>
                  <input
                    type="password"
                    value={authPasscode}
                    onChange={(e) => setAuthPasscode(e.target.value)}
                    placeholder="Enter operator passcode..."
                    required
                    autoFocus
                    className="w-full bg-[#18181B] border border-[#27272A] focus:border-[#10B981] rounded-sm pl-7 pr-3 py-2 text-[#FAFAFA] text-xs font-mono focus:outline-none"
                  />
                </div>
                {authError && (
                  <p className="text-xs text-[#F43F5E] font-semibold">{authError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAuthModalProfile(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!authPasscode || isVerifying}
                  icon={<KeyRound size={13} />}
                >
                  {isVerifying ? 'VERIFYING...' : 'AUTHENTICATE'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
