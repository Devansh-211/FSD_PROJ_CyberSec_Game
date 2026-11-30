// src/components/screens/BazaarScreen.tsx
// RIG & SKILLS — Hardware Engineering Specs, Bottleneck Diagnostics, Spare Inventory & Skill Tree V2

import React, { useEffect, useState, useMemo } from 'react';
import {
  Cpu,
  Zap,
  Layers,
  Wifi,
  HardDrive,
  Shield,
  ArrowLeft,
  RotateCw,
  Sparkles,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Lock,
  Unlock,
  Coins,
  Package,
  Trash2,
  X,
  Radio,
  Globe,
  Code,
  Database,
  Server,
  FileText,
  Eye,
  Search,
  Check,
  Award,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { useRigStore, type MarketPart } from '../../store/rigStore';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { audioSynth } from '../../engine/audio';
import { SkillTreeGraph } from '../workspace/SkillTreeGraph';
import {
  RIG_TIER_LADDER,
  BASE_PART_PRICES,
  TRADE_IN_RATIO,
  type RigSlotType,
  type RigTier,
} from '../../data/rigLadder';
import {
  computeRigTier,
  type RigStateData,
  type InstalledPart,
} from '../../engine/modifiers/modifierAdapters';
import { ARSENAL_CATALOG, type ArsenalItem } from '../../engine/skillsCatalog';
import {
  SKILL_TREE_V2,
  SKILL_BRANCHES,
  type SkillBranchId,
  type SkillNodeV2,
} from '../../data/skills/branches';

interface TransactionConfirmState {
  item: MarketPart;
  isTradeIn: boolean;
  tradeInValue: number;
  netCost: number;
  currentInstalled: InstalledPart;
  projectedTier: RigTier;
  resolvesBottleneck: boolean;
}

export const BazaarScreen: React.FC = () => {
  const { currentProfile, purchaseArsenalItem } = useProfileStore();
  const { setScreen, addToast } = useUIStore();
  const {
    rig,
    inventory,
    wallet,
    marketStock,
    currentTier,
    buyPart,
    sellPart,
    installPart,
    rotateMarket,
  } = useRigStore();

  const {
    unlockedNodeIds,
    skillPoints,
    respecCount,
    unlockNode,
    respecSkills,
  } = useSkillTreeStore();

  const [activeTab, setActiveTab] = useState<'market' | 'skills' | 'inventory' | 'arsenal'>('market');
  const [activeSlotFilter, setActiveSlotFilter] = useState<string>('all');
  const [activeConditionFilter, setActiveConditionFilter] = useState<string>('all');
  const [activeBranchFilter, setActiveBranchFilter] = useState<'all' | SkillBranchId>('all');
  const [skillsViewMode, setSkillsViewMode] = useState<'tree' | 'cards'>('tree');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmModal, setConfirmModal] = useState<TransactionConfirmState | null>(null);

  useEffect(() => {
    if (marketStock.length === 0) {
      rotateMarket(`rig_supply_${Date.now()}`);
    }
  }, [marketStock.length, rotateMarket]);

  const slots: { key: RigSlotType; label: string; icon: React.ReactNode }[] = [
    { key: 'cpu', label: 'CPU Core', icon: <Cpu size={16} className="text-[#38BDF8]" /> },
    { key: 'gpu', label: 'GPU Matrix', icon: <Zap size={16} className="text-[#F59E0B]" /> },
    { key: 'ram', label: 'System RAM', icon: <Layers size={16} className="text-[#10B981]" /> },
    { key: 'uplink', label: 'Optical Uplink', icon: <Wifi size={16} className="text-[#38BDF8]" /> },
    { key: 'storage', label: 'Secure Storage', icon: <HardDrive size={16} className="text-[#D4D4D8]" /> },
    { key: 'cloak', label: 'Anonymity Cloak', icon: <Shield size={16} className="text-[#10B981]" /> },
  ];

  const slotTiers = useMemo(
    () => ({
      cpu: rig.cpu.tier,
      gpu: rig.gpu.tier,
      ram: rig.ram.tier,
      uplink: rig.uplink.tier,
      storage: rig.storage.tier,
      cloak: rig.cloak.tier,
    }),
    [rig]
  );

  const minSlotTier = Math.min(...Object.values(slotTiers)) as RigTier;
  const maxSlotTier = Math.max(...Object.values(slotTiers)) as RigTier;
  const bottleneckSlots = Object.entries(slotTiers)
    .filter(([_, t]) => t === minSlotTier)
    .map(([k]) => k as RigSlotType);

  const isBottlenecked = minSlotTier < maxSlotTier;
  const t5Count = Object.values(slotTiers).filter((t) => t === 5).length;
  const isT5Max = currentTier === 5;

  const filteredMarket = useMemo(() => {
    return marketStock.filter((item) => {
      if (activeSlotFilter !== 'all' && item.slot !== activeSlotFilter) return false;
      if (activeConditionFilter !== 'all' && item.condition !== activeConditionFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.manufacturer.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [marketStock, activeSlotFilter, activeConditionFilter, searchQuery]);

  const filteredSkills = useMemo(() => {
    return SKILL_TREE_V2.filter((node) =>
      activeBranchFilter === 'all' ? true : node.branch === activeBranchFilter
    );
  }, [activeBranchFilter]);

  const promptPurchase = (item: MarketPart, isTradeIn: boolean) => {
    audioSynth.playKeystroke();
    const currentInstalled = rig[item.slot];
    const tradeInVal =
      isTradeIn && currentInstalled.tier > 1
        ? Math.round(BASE_PART_PRICES[currentInstalled.tier] * TRADE_IN_RATIO)
        : 0;
    const netCost = isTradeIn ? Math.max(0, item.priceCredits - tradeInVal) : item.priceCredits;

    const hypotheticalRig: RigStateData = {
      ...rig,
      [item.slot]: {
        id: item.id,
        slot: item.slot,
        tier: item.tier,
        condition: item.condition,
        name: item.name,
      },
    };
    const projectedTier = computeRigTier(hypotheticalRig);
    const resolvesBottleneck =
      isBottlenecked && bottleneckSlots.includes(item.slot) && item.tier > minSlotTier;

    setConfirmModal({
      item,
      isTradeIn,
      tradeInValue: tradeInVal,
      netCost,
      currentInstalled,
      projectedTier,
      resolvesBottleneck,
    });
  };

  const handleExecutePurchase = async () => {
    if (!confirmModal) return;
    const { item, isTradeIn } = confirmModal;
    audioSynth.playCommandSubmit();

    const res = await buyPart(item, {
      tradeInInstalled: isTradeIn,
      forceInstall: true,
    });

    if (res.success) {
      addToast('Hardware Installed', res.message, 'success');
      setConfirmModal(null);
    } else {
      addToast('Transaction Failed', res.message, 'error');
    }
  };

  const handleInstallInventoryPart = (partId: string) => {
    audioSynth.playCommandSubmit();
    const res = installPart(partId);
    if (res.success) {
      addToast('Hardware Installed', res.message, 'success');
    } else {
      addToast('Install Failed', res.message, 'error');
    }
  };

  const handleSellDirect = async (partId: string, fromSlot?: RigSlotType) => {
    audioSynth.playCommandSubmit();
    const res = await sellPart(partId, fromSlot);
    if (res.success) {
      addToast('Component Salvaged', res.message, 'info');
    } else {
      addToast('Salvage Failed', res.message, 'error');
    }
  };

  const handleUnlockSkillNode = async (node: SkillNodeV2) => {
    audioSynth.playCommandSubmit();
    const res = await unlockNode(node.id);
    if (res.success) {
      addToast('Skill Unlocked', res.message, 'success');
    } else {
      addToast('Cannot Unlock Skill', res.message, 'error');
    }
  };

  const handleRespec = async () => {
    audioSynth.playCommandSubmit();
    const res = await respecSkills();
    if (res.success) {
      addToast('Skills Reset', res.message, 'info');
    } else {
      addToast('Respec Failed', res.message, 'error');
    }
  };

  const handleBuyArsenal = async (item: ArsenalItem) => {
    if (currentTier < 5) {
      audioSynth.playAlert('warning');
      addToast('Clearance Required', 'Advanced Toolkit requires full Rig Tier 5 specification', 'error');
      return;
    }

    audioSynth.playCommandSubmit();
    const res = await purchaseArsenalItem(item.id);
    if (res.success) {
      addToast('Module Acquired', res.message, 'success');
    } else {
      addToast('Acquisition Failed', res.message, 'error');
    }
  };

  const getSlotIcon = (slot: string) => {
    switch (slot) {
      case 'cpu':
        return <Cpu size={16} className="text-[#38BDF8]" />;
      case 'gpu':
        return <Zap size={16} className="text-[#F59E0B]" />;
      case 'ram':
        return <Layers size={16} className="text-[#10B981]" />;
      case 'uplink':
        return <Wifi size={16} className="text-[#38BDF8]" />;
      case 'storage':
        return <HardDrive size={16} className="text-[#D4D4D8]" />;
      case 'cloak':
        return <Shield size={16} className="text-[#10B981]" />;
      default:
        return <Cpu size={16} />;
    }
  };

  const getArsenalIcon = (iconName: string) => {
    switch (iconName) {
      case 'Radio':
        return <Radio size={16} className="text-[#10B981]" />;
      case 'Shield':
        return <Shield size={16} className="text-[#38BDF8]" />;
      case 'Zap':
        return <Zap size={16} className="text-[#F43F5E]" />;
      case 'Cpu':
        return <Cpu size={16} className="text-[#38BDF8]" />;
      case 'Globe':
        return <Globe size={16} className="text-[#10B981]" />;
      case 'Code':
        return <Code size={16} className="text-[#38BDF8]" />;
      case 'Database':
        return <Database size={16} className="text-[#F59E0B]" />;
      case 'Server':
        return <Server size={16} className="text-[#38BDF8]" />;
      case 'FileText':
        return <FileText size={16} className="text-[#D4D4D8]" />;
      case 'Eye':
        return <Eye size={16} className="text-[#F43F5E]" />;
      case 'Search':
        return <Search size={16} className="text-[#38BDF8]" />;
      case 'Layers':
        return <Layers size={16} className="text-[#10B981]" />;
      default:
        return <Sparkles size={16} className="text-[#FAFAFA]" />;
    }
  };

  const renderStatComparison = (
    slot: RigSlotType,
    currentT: RigTier,
    newT: RigTier,
    condition: string
  ) => {
    const curCaps = RIG_TIER_LADDER[currentT];
    const newCaps = RIG_TIER_LADDER[newT];
    const isProto = condition === 'prototype';

    let statName = '';
    let curValStr = '';
    let newValStr = '';
    let deltaStr = '';
    let curRatio = 0.2;
    let newRatio = 0.5;

    switch (slot) {
      case 'cpu':
        statName = 'Compute Job Slots';
        curValStr = `${curCaps.jobSlots} Slot${curCaps.jobSlots > 1 ? 's' : ''}`;
        newValStr = `${newCaps.jobSlots} Slot${newCaps.jobSlots > 1 ? 's' : ''}`;
        deltaStr = newCaps.jobSlots > curCaps.jobSlots ? `+${newCaps.jobSlots - curCaps.jobSlots}` : '=';
        curRatio = curCaps.jobSlots / 4;
        newRatio = newCaps.jobSlots / 4;
        break;
      case 'gpu': {
        statName = 'Hashcat Crack Rate';
        const protoCrack = isProto ? Math.round(newCaps.crackRate * 1.15) : newCaps.crackRate;
        curValStr = `${curCaps.crackRate} H/s`;
        newValStr = `${protoCrack} H/s`;
        deltaStr = protoCrack > curCaps.crackRate ? `+${protoCrack - curCaps.crackRate} H/s` : '=';
        curRatio = Math.min(1, Math.max(0.08, Math.log10(curCaps.crackRate + 1) / 3.2));
        newRatio = Math.min(1, Math.max(0.15, Math.log10(protoCrack + 1) / 3.2));
        break;
      }
      case 'ram':
        statName = 'Concurrent Sessions';
        curValStr = `${curCaps.maxSessions} Shell${curCaps.maxSessions > 1 ? 's' : ''}`;
        newValStr = `${newCaps.maxSessions} Shell${newCaps.maxSessions > 1 ? 's' : ''}`;
        deltaStr =
          newCaps.maxSessions > curCaps.maxSessions
            ? `+${newCaps.maxSessions - curCaps.maxSessions}`
            : '=';
        curRatio = curCaps.maxSessions / 8;
        newRatio = newCaps.maxSessions / 8;
        break;
      case 'uplink':
        statName = 'Port Scan Multiplier';
        curValStr = `${curCaps.scanSpeed.toFixed(1)}x`;
        newValStr = `${newCaps.scanSpeed.toFixed(1)}x`;
        deltaStr =
          newCaps.scanSpeed > curCaps.scanSpeed
            ? `+${(newCaps.scanSpeed - curCaps.scanSpeed).toFixed(1)}x`
            : '=';
        curRatio = curCaps.scanSpeed / 16;
        newRatio = newCaps.scanSpeed / 16;
        break;
      case 'storage':
        statName = 'Disk Capacity';
        curValStr = curCaps.storageCap >= 1000 ? `${curCaps.storageCap / 1000} GB` : `${curCaps.storageCap} MB`;
        newValStr = newCaps.storageCap >= 1000 ? `${newCaps.storageCap / 1000} GB` : `${newCaps.storageCap} MB`;
        deltaStr =
          newCaps.storageCap > curCaps.storageCap
            ? `+${
                newCaps.storageCap - curCaps.storageCap >= 1000
                  ? (newCaps.storageCap - curCaps.storageCap) / 1000 + ' GB'
                  : newCaps.storageCap - curCaps.storageCap + ' MB'
              }`
            : '=';
        curRatio = Math.min(1, Math.max(0.1, Math.log10(curCaps.storageCap) / 4.3));
        newRatio = Math.min(1, Math.max(0.15, Math.log10(newCaps.storageCap) / 4.3));
        break;
      case 'cloak':
        statName = 'Anonymous Proxy Hops';
        curValStr = `${curCaps.proxyHops} Hop${curCaps.proxyHops !== 1 ? 's' : ''}`;
        newValStr = `${newCaps.proxyHops} Hop${newCaps.proxyHops !== 1 ? 's' : ''}`;
        deltaStr = newCaps.proxyHops > curCaps.proxyHops ? `+${newCaps.proxyHops - curCaps.proxyHops}` : '=';
        curRatio = curCaps.proxyHops / 5;
        newRatio = newCaps.proxyHops / 5;
        break;
    }

    const isUpgrade = newT > currentT;

    return (
      <div className="space-y-1.5 my-2.5">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-[#A1A1AA]">{statName}:</span>
          <div className="flex items-center gap-1.5 tabular-nums">
            <span className="text-[#A1A1AA] line-through">{curValStr}</span>
            <span className="text-[#D4D4D8]">-&gt;</span>
            <span className={isUpgrade ? 'text-[#10B981] font-bold' : 'text-[#FAFAFA]'}>
              {newValStr}
            </span>
            {isUpgrade && (
              <span className="text-xs bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30 px-1.5 py-0.5 rounded-sm font-bold">
                {deltaStr}
              </span>
            )}
          </div>
        </div>

        <div className="w-full h-1.5 bg-[#09090B] rounded-sm overflow-hidden flex border border-[#27272A]">
          <div
            className="h-full bg-[#38BDF8]/70 transition-all"
            style={{ width: `${Math.min(100, Math.round(curRatio * 100))}%` }}
            title={`Current: ${curValStr}`}
          />
          {newRatio > curRatio && (
            <div
              className="h-full bg-[#10B981] transition-all"
              style={{ width: `${Math.min(100, Math.round((newRatio - curRatio) * 100))}%` }}
              title={`Upgrade Delta: ${deltaStr}`}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] p-3 sm:p-6 select-none overflow-y-auto">
      <div className="max-w-7xl mx-auto w-full space-y-6 pb-12">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[#27272A] pb-4">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft size={14} />}
              onClick={() => {
                audioSynth.playKeystroke();
                setScreen('hub');
              }}
            >
              MISSIONS
            </Button>
            <div>
              <h2 className="font-mono text-xl font-bold text-[#FAFAFA] tracking-wider flex items-center gap-2">
                <Cpu size={20} className="text-[#10B981]" />
                RIG & SKILLS // ENGINEERING ARCHITECTURE
              </h2>
              <span className="font-mono text-xs text-[#A1A1AA]">
                6-Subsystem Hardware Rig (T1–T5) • 60% Salvage Trade-ins • Dual-Hat Skill Tree V2
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <div className="bg-[#121215] border border-[#27272A] rounded-sm px-3 py-1.5 flex items-center gap-2">
              <Coins size={14} className="text-[#38BDF8]" />
              <span className="text-[#A1A1AA]">CREDITS:</span>
              <span className="font-bold text-[#FAFAFA] tabular-nums">¤ {wallet.credits}</span>
            </div>

            <div className="bg-[#121215] border border-[#27272A] rounded-sm px-3 py-1.5 flex items-center gap-2">
              <span className="text-[#A1A1AA]">REP:</span>
              <span className="font-bold text-[#F59E0B] tabular-nums">✦ {wallet.rep}</span>
            </div>

            <div className="bg-[#121215] border border-[#27272A] rounded-sm px-2.5 py-1 flex items-center gap-2">
              <span className="text-[#A1A1AA]">RIG TIER:</span>
              <Badge variant={isT5Max ? 'green' : currentTier >= 3 ? 'blue' : 'gray'} size="sm">
                TIER {currentTier}
              </Badge>
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCw size={14} />}
              onClick={() => {
                audioSynth.playKeystroke();
                rotateMarket(`manual_${Date.now()}`);
                addToast('Catalog Rotated', 'Refreshed available engineering components', 'info');
              }}
            >
              ROTATE STOCK
            </Button>
          </div>
        </div>

        {/* 6-Slot Engineering Bus & Bottleneck Diagnostics */}
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-4 space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-[#27272A] pb-2">
            <div className="flex items-center gap-2">
              <Cpu size={16} className="text-[#10B981]" />
              <span className="font-mono text-xs font-bold text-[#FAFAFA] uppercase tracking-wider">
                ACTIVE 6-SUBSYSTEM HARDWARE BUS
              </span>
              <span className="font-mono text-xs text-[#A1A1AA]">
                (Overall Rig Tier equals your lowest subsystem tier)
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="text-[#A1A1AA]">T5 Synchronization:</span>
              <span className="font-bold text-[#FAFAFA] tabular-nums">{t5Count}/6</span>
              <div className="w-16 h-1.5 bg-[#18181B] border border-[#27272A] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#10B981] transition-all"
                  style={{ width: `${(t5Count / 6) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs">
            {slots.map(({ key, label, icon }) => {
              const part = rig[key];
              const isBottleneck = isBottlenecked && bottleneckSlots.includes(key);
              const salvageVal =
                part.tier > 1 ? Math.round(BASE_PART_PRICES[part.tier] * TRADE_IN_RATIO) : 0;

              return (
                <div
                  key={key}
                  className={`relative rounded-md p-3 flex flex-col justify-between transition-colors ${
                    isBottleneck
                      ? 'bg-[#F43F5E]/5 border border-[#F43F5E]'
                      : part.tier === 5
                      ? 'bg-[#10B981]/5 border border-[#10B981]/50'
                      : 'bg-[#18181B] border border-[#27272A]'
                  }`}
                >
                  {isBottleneck && (
                    <div className="mb-2 bg-[#F43F5E] text-[#09090B] text-xs font-bold py-0.5 px-1.5 rounded-sm uppercase tracking-wider text-center flex items-center justify-center gap-1">
                      <AlertTriangle size={11} />
                      BOTTLENECK
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1.5 gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {icon}
                        <span className="font-bold uppercase text-[#FAFAFA] text-xs truncate">{label}</span>
                      </div>
                      <Badge
                        variant={part.tier === 5 ? 'green' : isBottleneck ? 'red' : 'blue'}
                        size="sm"
                      >
                        T{part.tier}
                      </Badge>
                    </div>

                    <div className="text-xs text-[#D4D4D8] font-medium truncate mb-1" title={part.name}>
                      {part.name}
                    </div>

                    <div className="text-xs text-[#A1A1AA] flex items-center justify-between mb-2">
                      <span className="uppercase">[{part.condition}]</span>
                      {part.tier > minSlotTier && (
                        <span className="text-[#10B981] font-mono text-xs">
                          +{part.tier - minSlotTier}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-xs pt-2 border-t border-[#27272A] flex items-center justify-between">
                    {part.tier > 1 ? (
                      <>
                        <span className="text-[#A1A1AA] tabular-nums">¤{salvageVal}</span>
                        <button
                          onClick={() => handleSellDirect(part.id, key)}
                          className="text-[#F43F5E] hover:underline font-bold transition-colors"
                          title={`Trade in installed part for 60% salvage (+¤${salvageVal})`}
                        >
                          Trade-in
                        </button>
                      </>
                    ) : (
                      <span className="text-[#A1A1AA]">Stock T1</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isBottlenecked ? (
            <div className="bg-[#F43F5E]/10 border border-[#F43F5E]/40 rounded-sm p-3 flex items-center gap-3 text-xs font-mono text-[#D4D4D8]">
              <AlertCircle size={18} className="text-[#F43F5E] shrink-0" />
              <div className="flex-1 leading-relaxed">
                <span className="font-bold text-[#FAFAFA] uppercase">BOTTLENECK DETECTED: </span>
                Your <span className="font-bold text-[#F43F5E] uppercase">{bottleneckSlots.join(', ')}</span> (Tier {minSlotTier})
                limits your overall Rig Tier while other components run up to <span className="text-[#FAFAFA] font-bold">Tier {maxSlotTier}</span>.
              </div>
            </div>
          ) : isT5Max ? (
            <div className="bg-[#10B981]/10 border border-[#10B981]/40 rounded-sm p-3 flex items-center gap-3 text-xs font-mono text-[#D4D4D8]">
              <Sparkles size={18} className="text-[#10B981] shrink-0" />
              <div className="flex-1 leading-relaxed">
                <span className="font-bold text-[#FAFAFA] uppercase">TIER 5 FULL SYNCHRONIZATION: </span>
                All 6 hardware subsystems are operating at Tier 5 peak specification.
              </div>
            </div>
          ) : (
            <div className="bg-[#10B981]/10 border border-[#10B981]/30 rounded-sm p-3 flex items-center gap-3 text-xs font-mono text-[#D4D4D8]">
              <CheckCircle size={18} className="text-[#10B981] shrink-0" />
              <div className="flex-1 leading-relaxed">
                <span className="font-bold text-[#FAFAFA] uppercase">BALANCED ARCHITECTURE: </span>
                All 6 subsystems are synchronized at Tier {minSlotTier}. Upgrade subsystems toward Tier {minSlotTier + 1}.
              </div>
            </div>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center border-b border-[#27272A] gap-2">
          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setActiveTab('market');
            }}
            className={`px-4 py-2 font-mono text-xs font-bold rounded-t-sm flex items-center gap-2 transition-colors border-t-2 border-x ${
              activeTab === 'market'
                ? 'bg-[#121215] text-[#38BDF8] border-[#27272A] border-t-[#38BDF8]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent'
            }`}
          >
            <Cpu size={14} />
            <span>HARDWARE UPGRADES ({marketStock.length})</span>
          </button>

          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setActiveTab('skills');
            }}
            className={`px-4 py-2 font-mono text-xs font-bold rounded-t-sm flex items-center gap-2 transition-colors border-t-2 border-x ${
              activeTab === 'skills'
                ? 'bg-[#121215] text-[#10B981] border-[#27272A] border-t-[#10B981]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent'
            }`}
          >
            <Award size={14} />
            <span>
              SKILL TREE ({unlockedNodeIds.length}/{SKILL_TREE_V2.length})
            </span>
            {skillPoints > 0 && (
              <Badge variant="amber" size="sm">{skillPoints} SP</Badge>
            )}
          </button>

          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setActiveTab('inventory');
            }}
            className={`px-4 py-2 font-mono text-xs font-bold rounded-t-sm flex items-center gap-2 transition-colors border-t-2 border-x ${
              activeTab === 'inventory'
                ? 'bg-[#121215] text-[#38BDF8] border-[#27272A] border-t-[#38BDF8]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent'
            }`}
          >
            <Package size={14} />
            <span>SPARE INVENTORY ({inventory.length})</span>
          </button>

          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setActiveTab('arsenal');
            }}
            className={`px-4 py-2 font-mono text-xs font-bold rounded-t-sm flex items-center gap-2 transition-colors border-t-2 border-x ${
              activeTab === 'arsenal'
                ? 'bg-[#121215] text-[#FAFAFA] border-[#27272A] border-t-[#10B981]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent'
            }`}
          >
            <Shield size={14} />
            <span>ADVANCED MODULES</span>
            {currentTier < 5 ? (
              <Badge variant="red" size="sm">
                <Lock size={11} className="mr-0.5 inline" /> T5
              </Badge>
            ) : (
              <Badge variant="green" size="sm">UNLOCKED</Badge>
            )}
          </button>
        </div>

        {/* ================= TAB 1: HARDWARE UPGRADES ================= */}
        {activeTab === 'market' && (
          <div className="space-y-4">
            <div className="bg-[#121215] border border-[#27272A] rounded-md p-3 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#A1A1AA] uppercase mr-1">Slot:</span>
                {['all', 'cpu', 'gpu', 'ram', 'uplink', 'storage', 'cloak'].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setActiveSlotFilter(s);
                    }}
                    className={`px-2.5 py-1 rounded-sm uppercase tracking-wider text-xs transition-colors border ${
                      activeSlotFilter === s
                        ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/50 font-bold'
                        : 'text-[#D4D4D8] hover:text-[#FAFAFA] bg-[#18181B] border-[#27272A]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#A1A1AA] uppercase mr-1">Condition:</span>
                {[
                  { id: 'all', label: 'ALL' },
                  { id: 'new', label: 'NEW' },
                  { id: 'refurbished', label: 'REFURB (-30%)' },
                  { id: 'prototype', label: 'PROTO (+15%)' },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setActiveConditionFilter(c.id);
                    }}
                    className={`px-2.5 py-1 rounded-sm text-xs font-mono transition-colors border ${
                      activeConditionFilter === c.id
                        ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/50 font-bold'
                        : 'text-[#D4D4D8] hover:text-[#FAFAFA] bg-[#18181B] border-[#27272A]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="w-full sm:w-60 relative">
                <Search size={14} className="absolute left-2.5 top-2.5 text-[#A1A1AA]" />
                <input
                  type="text"
                  placeholder="Search parts, mfg..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#18181B] border border-[#27272A] rounded-sm pl-8 pr-3 py-1.5 text-xs text-[#FAFAFA] placeholder-[#A1A1AA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMarket.map((item) => {
                const installed = rig[item.slot];
                const isUpgrade = item.tier > installed.tier;
                const isWeakestLinkFix =
                  isBottlenecked && bottleneckSlots.includes(item.slot) && item.tier > minSlotTier;

                const tradeInVal =
                  installed.tier > 1 ? Math.round(BASE_PART_PRICES[installed.tier] * TRADE_IN_RATIO) : 0;
                const netUpgradeCost = Math.max(0, item.priceCredits - tradeInVal);

                const canAffordFull = wallet.credits >= item.priceCredits;
                const canAffordNet = wallet.credits >= netUpgradeCost;

                return (
                  <Card
                    key={item.id}
                    accentColor={isWeakestLinkFix ? 'amber' : isUpgrade ? 'blue' : 'none'}
                    className={`flex flex-col justify-between transition-colors ${
                      isWeakestLinkFix ? 'border-[#F59E0B]/60' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5">
                          {getSlotIcon(item.slot)}
                          <span className="font-mono text-xs font-bold uppercase text-[#FAFAFA]">
                            {item.slot}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Badge variant={item.condition === 'refurbished' ? 'amber' : 'blue'} size="sm">
                            {item.condition.toUpperCase()}
                          </Badge>
                          <Badge variant="green" size="sm">T{item.tier}</Badge>
                        </div>
                      </div>

                      <h4 className="font-mono text-sm font-bold text-[#FAFAFA] mb-0.5 tracking-wide">
                        {item.name}
                      </h4>
                      <div className="font-mono text-xs text-[#A1A1AA] mb-2 flex items-center justify-between">
                        <span>Mfg: {item.manufacturer}</span>
                        {isWeakestLinkFix && (
                          <span className="text-[#F59E0B] font-bold text-xs flex items-center gap-1">
                            <Sparkles size={12} /> FIXES BOTTLENECK
                          </span>
                        )}
                      </div>

                      <p className="font-mono text-xs text-[#D4D4D8] leading-relaxed mb-2.5">
                        {item.description}
                      </p>

                      {item.drawbackOrBonus && (
                        <div
                          className={`text-xs font-mono rounded-sm p-2 mb-3 border ${
                            item.condition === 'refurbished'
                              ? 'bg-[#F59E0B]/10 border-[#F59E0B]/40 text-[#F59E0B]'
                              : 'bg-[#38BDF8]/10 border-[#38BDF8]/40 text-[#38BDF8]'
                          }`}
                        >
                          {item.drawbackOrBonus}
                        </div>
                      )}

                      <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2.5 mb-3">
                        <div className="text-xs font-mono text-[#A1A1AA] uppercase tracking-wider mb-1">
                          SPEC DELTA (Installed vs New)
                        </div>
                        {renderStatComparison(item.slot, installed.tier, item.tier, item.condition)}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#27272A] space-y-2.5">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <div className="flex flex-col">
                          <span className="text-[#A1A1AA] text-xs uppercase">Retail Price:</span>
                          <span className="font-bold text-[#38BDF8] text-sm tabular-nums">
                            ¤ {item.priceCredits}
                          </span>
                        </div>

                        {tradeInVal > 0 && (
                          <div className="flex flex-col text-right">
                            <span className="text-[#A1A1AA] text-xs uppercase">
                              With Trade-in (60%):
                            </span>
                            <span className="font-bold text-[#10B981] text-sm tabular-nums">
                              ¤ {netUpgradeCost}
                              <span className="text-xs text-[#A1A1AA] ml-1">(-¤{tradeInVal})</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {tradeInVal > 0 && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!canAffordNet}
                            onClick={() => promptPurchase(item, true)}
                            className="w-full text-xs"
                          >
                            {canAffordNet ? `TRADE-IN (¤${netUpgradeCost})` : 'INSUFFICIENT'}
                          </Button>
                        )}

                        <Button
                          variant={canAffordFull ? 'primary' : 'secondary'}
                          size="sm"
                          disabled={!canAffordFull}
                          onClick={() => promptPurchase(item, false)}
                          className={`w-full text-xs ${tradeInVal === 0 ? 'sm:col-span-2' : ''}`}
                        >
                          {canAffordFull ? `BUY (¤${item.priceCredits})` : 'INSUFFICIENT FUNDS'}
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 2: SKILL TREE V2 ================= */}
        {activeTab === 'skills' && (
          <div className="space-y-4 font-mono">
            {/* Skill Points Header & Respec */}
            <div className="bg-[#121215] border border-[#27272A] rounded-md p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Award size={16} className="text-[#10B981]" />
                  <h3 className="text-sm font-bold text-[#FAFAFA] uppercase tracking-wider">
                    OPERATOR SKILL TREE // SPECIALIZATION MODIFIERS
                  </h3>
                </div>
                <p className="text-xs text-[#A1A1AA] mt-1">
                  Allocate Skill Points earned from operations and Blue Lab incidents to improve scan speed, noise evasion, cracking throughput, and SOC resilience.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center bg-[#09090B] border border-[#27272A] rounded-sm p-0.5">
                  <button
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setSkillsViewMode('tree');
                    }}
                    className={`px-2.5 py-1 text-xs font-bold rounded-xs transition-colors ${
                      skillsViewMode === 'tree'
                        ? 'bg-[#18181B] text-[#FAFAFA] shadow-xs'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    TREE GRAPH
                  </button>
                  <button
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setSkillsViewMode('cards');
                    }}
                    className={`px-2.5 py-1 text-xs font-bold rounded-xs transition-colors ${
                      skillsViewMode === 'cards'
                        ? 'bg-[#18181B] text-[#FAFAFA] shadow-xs'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    CARD GRID
                  </button>
                </div>
                <div className="bg-[#18181B] border border-[#27272A] rounded-sm px-3 py-1.5 text-xs">
                  <span className="text-[#A1A1AA]">AVAILABLE SP: </span>
                  <strong className="text-[#10B981] tabular-nums">{skillPoints}</strong>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RotateCw size={13} />}
                  onClick={handleRespec}
                  disabled={unlockedNodeIds.length === 0}
                >
                  RESPEC ({respecCount === 0 ? 'FREE' : `¤${respecCount * 250}`})
                </Button>
              </div>
            </div>

            {skillsViewMode === 'tree' ? (
              <SkillTreeGraph
                nodes={SKILL_TREE_V2}
                unlockedNodeIds={unlockedNodeIds}
                skillPoints={skillPoints}
                onUnlockNode={handleUnlockSkillNode}
                activeBranchFilter={activeBranchFilter}
              />
            ) : (
              <>
                {/* Branch Filter Pills */}
                <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  audioSynth.playKeystroke();
                  setActiveBranchFilter('all');
                }}
                className={`px-3 py-1.5 rounded-sm text-xs font-bold border transition-colors ${
                  activeBranchFilter === 'all'
                    ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]'
                    : 'bg-[#121215] text-[#D4D4D8] border-[#27272A] hover:text-[#FAFAFA]'
                }`}
              >
                ALL BRANCHES ({SKILL_TREE_V2.length})
              </button>

              {(Object.keys(SKILL_BRANCHES) as SkillBranchId[]).map((branchId) => {
                const meta = SKILL_BRANCHES[branchId];
                const count = SKILL_TREE_V2.filter((n) => n.branch === branchId).length;
                const isActive = activeBranchFilter === branchId;
                return (
                  <button
                    key={branchId}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setActiveBranchFilter(branchId);
                    }}
                    className={`px-3 py-1.5 rounded-sm text-xs font-bold border transition-colors ${
                      isActive
                        ? 'bg-[#18181B] text-[#FAFAFA] border-[#38BDF8]'
                        : 'bg-[#121215] text-[#D4D4D8] border-[#27272A] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {meta.title.split('&')[0].trim().toUpperCase()} ({count})
                  </button>
                );
              })}
            </div>

            {/* Skill Node Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSkills.map((node) => {
                const isUnlocked = unlockedNodeIds.includes(node.id);
                const prereqsMet = node.prerequisites.every((p) => unlockedNodeIds.includes(p));
                const canAfford = skillPoints >= node.costPoints;
                const branchMeta = SKILL_BRANCHES[node.branch];

                return (
                  <Card
                    key={node.id}
                    accentColor={
                      isUnlocked ? 'green' : node.type === 'keystone' ? 'amber' : prereqsMet ? 'blue' : 'none'
                    }
                    className={`flex flex-col justify-between ${
                      !isUnlocked && !prereqsMet ? 'opacity-75' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <Badge variant="gray" size="sm">
                          {branchMeta.title.split('&')[0].trim()} · T{node.tier}
                        </Badge>
                        {isUnlocked ? (
                          <Badge variant="green" size="sm">
                            <Check size={11} className="mr-0.5 inline" /> UNLOCKED
                          </Badge>
                        ) : !prereqsMet ? (
                          <Badge variant="red" size="sm">
                            <Lock size={11} className="mr-0.5 inline" /> LOCKED
                          </Badge>
                        ) : (
                          <Badge variant="blue" size="sm">{node.type.toUpperCase()}</Badge>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-[#FAFAFA] mb-1">{node.name}</h4>
                      <p className="text-xs text-[#D4D4D8] leading-relaxed mb-3">{node.description}</p>

                      {node.keystoneDrawback && (
                        <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/40 rounded-sm p-2 text-xs text-[#F59E0B] mb-3">
                          <strong>Trade-off:</strong> {node.keystoneDrawback}
                        </div>
                      )}

                      {node.samplePreview && (
                        <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2.5 text-xs space-y-1 mb-3">
                          <div className="text-[#38BDF8] font-bold">{node.samplePreview.command}</div>
                          <div className="text-[#A1A1AA]">{node.samplePreview.beforeText}</div>
                          <div className="text-[#10B981] font-semibold">{node.samplePreview.afterText}</div>
                        </div>
                      )}

                      {node.prerequisites.length > 0 && (
                        <div className="text-xs text-[#A1A1AA] mb-3">
                          Requires:{' '}
                          {node.prerequisites
                            .map((pid) => SKILL_TREE_V2.find((n) => n.id === pid)?.name || pid)
                            .join(', ')}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#27272A] flex items-center justify-between">
                      <span className="text-xs text-[#FAFAFA] font-bold tabular-nums">
                        Cost: {node.costPoints} SP
                      </span>
                      {isUnlocked ? (
                        <span className="text-xs text-[#10B981] font-bold uppercase">ACTIVE</span>
                      ) : (
                        <Button
                          variant={prereqsMet && canAfford ? 'primary' : 'secondary'}
                          size="sm"
                          disabled={!prereqsMet || !canAfford}
                          onClick={() => handleUnlockSkillNode(node)}
                        >
                          UNLOCK SKILL
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
            </>
            )}
          </div>
        )}

        {/* ================= TAB 3: SPARE INVENTORY ================= */}
        {activeTab === 'inventory' && (
          <div className="space-y-4">
            <div className="bg-[#121215] border border-[#27272A] rounded-md p-4 font-mono text-xs">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-[#FAFAFA] text-sm flex items-center gap-2">
                  <Package size={16} className="text-[#10B981]" />
                  SPARE HARDWARE INVENTORY ({inventory.length} MODULES)
                </h3>
                <span className="text-[#A1A1AA]">
                  Uninstalled modules available for swap or 60% salvage
                </span>
              </div>
              <p className="text-[#D4D4D8] text-xs">
                Replaced modules remain here so you can swap configurations or salvage them for credits.
              </p>
            </div>

            {inventory.length === 0 ? (
              <div className="bg-[#121215] border border-[#27272A] rounded-md p-12 text-center font-mono">
                <Package size={36} className="mx-auto text-[#A1A1AA] mb-3" />
                <h4 className="text-[#FAFAFA] text-sm font-bold mb-1">NO SPARE MODULES IN STORAGE</h4>
                <p className="text-xs text-[#A1A1AA] max-w-md mx-auto">
                  Purchased components that are not traded in will appear here for later installation or salvage.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {inventory.map((part) => {
                  const salvageRefund = Math.round(BASE_PART_PRICES[part.tier] * TRADE_IN_RATIO);
                  const currentlyInstalled = rig[part.slot];

                  return (
                    <Card key={part.id} className="flex flex-col justify-between font-mono">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            {getSlotIcon(part.slot)}
                            <span className="text-xs font-bold uppercase text-[#FAFAFA]">
                              {part.slot}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="blue" size="sm">{part.condition.toUpperCase()}</Badge>
                            <Badge variant="green" size="sm">T{part.tier}</Badge>
                          </div>
                        </div>

                        <h4 className="text-sm font-bold text-[#FAFAFA] mb-1">{part.name}</h4>

                        <div className="text-xs text-[#A1A1AA] mb-3">
                          Currently Installed:{' '}
                          <span className="text-[#D4D4D8]">
                            {currentlyInstalled.name} (T{currentlyInstalled.tier})
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#27272A] flex items-center justify-between gap-2">
                        <Button
                          variant="red"
                          size="sm"
                          icon={<Trash2 size={12} />}
                          onClick={() => handleSellDirect(part.id)}
                          className="text-xs"
                        >
                          SALVAGE (¤{salvageRefund})
                        </Button>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleInstallInventoryPart(part.id)}
                          className="text-xs"
                        >
                          INSTALL IN RIG
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 4: ADVANCED MODULES (TIER 5) ================= */}
        {activeTab === 'arsenal' && (
          <div className="space-y-4">
            {currentTier < 5 ? (
              <div className="bg-[#121215] border border-[#F43F5E]/60 rounded-md p-6 sm:p-10 text-center font-mono space-y-4">
                <div className="w-12 h-12 rounded-sm bg-[#F43F5E]/15 border border-[#F43F5E] flex items-center justify-center text-[#F43F5E] mx-auto">
                  <Lock size={24} />
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#F43F5E] tracking-widest uppercase">
                    ENGINEERING CLEARANCE REQUIRED // TIER 5
                  </div>
                  <h3 className="text-lg font-bold text-[#FAFAFA] tracking-wide">
                    ADVANCED LAB MODULES LOCKED
                  </h3>
                  <p className="text-xs text-[#D4D4D8] max-w-lg mx-auto leading-relaxed">
                    Specialized Tier 5 modules require all 6 rig subsystems to be upgraded to <span className="text-[#FAFAFA] font-bold">Tier 5</span>.
                  </p>
                </div>

                <div className="max-w-md mx-auto bg-[#18181B] border border-[#27272A] rounded-md p-3 space-y-2 text-left">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Current Rig Specification:</span>
                    <Badge variant="blue" size="sm">TIER {currentTier}</Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Tier 5 Subsystems Synchronized:</span>
                    <span className="font-bold text-[#FAFAFA] tabular-nums">{t5Count} / 6</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#27272A] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#10B981] transition-all"
                      style={{ width: `${(t5Count / 6) * 100}%` }}
                    />
                  </div>
                  <div className="text-xs text-[#A1A1AA] pt-1 text-center">
                    Requires CPU, GPU, RAM, Uplink, Storage, and Cloak at Tier 5
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-[#121215] border border-[#27272A] rounded-md p-3 font-mono text-xs flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-[#FAFAFA] text-sm flex items-center gap-2">
                      <Unlock size={16} className="text-[#10B981]" />
                      ADVANCED ENGINEERING MODULES // CLEARANCE AUTHORIZED
                    </h3>
                    <p className="text-[#A1A1AA] text-xs">
                      Tier 5 synchronized rig verified. Specialized research and telemetry modules unlocked.
                    </p>
                  </div>
                  <Badge variant="green" size="sm">TIER 5 VERIFIED</Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {ARSENAL_CATALOG.map((item) => {
                    const owned = (currentProfile?.arsenal || []).includes(item.id);
                    const canAfford = (currentProfile?.credits || 0) >= item.costCredits;

                    return (
                      <Card
                        key={item.id}
                        accentColor={owned ? 'green' : 'none'}
                        className="flex flex-col justify-between font-mono"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-1.5">
                              {getArsenalIcon(item.icon)}
                              <span className="text-xs font-bold uppercase text-[#A1A1AA]">
                                {item.type}
                              </span>
                            </div>
                            <Badge variant={owned ? 'green' : 'gray'} size="sm">
                              {owned ? 'OWNED' : `¤ ${item.costCredits}`}
                            </Badge>
                          </div>

                          <h4 className="text-sm font-bold text-[#FAFAFA] mb-1">{item.name}</h4>

                          <p className="text-xs text-[#D4D4D8] leading-relaxed mb-3">
                            {item.description}
                          </p>

                          <div className="text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 rounded-sm p-2 mb-3 font-mono">
                            {item.statBonus}
                          </div>
                        </div>

                        <Button
                          variant={owned ? 'secondary' : canAfford ? 'primary' : 'secondary'}
                          size="sm"
                          disabled={owned || !canAfford}
                          onClick={() => handleBuyArsenal(item)}
                          className="w-full text-xs"
                        >
                          {owned
                            ? 'MODULE ACQUIRED'
                            : canAfford
                            ? `ACQUIRE (¤${item.costCredits})`
                            : 'INSUFFICIENT FUNDS'}
                        </Button>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= CONFIRMATION MODAL ================= */}
        {confirmModal && (
          <div className="fixed inset-0 z-50 bg-[#09090B]/85 backdrop-blur-sm flex items-center justify-center p-4 select-none">
            <div className="bg-[#121215] border border-[#27272A] rounded-md max-w-lg w-full p-5 font-mono space-y-4">
              <div className="flex items-center justify-between border-b border-[#27272A] pb-3">
                <div className="flex items-center gap-2">
                  <Cpu size={16} className="text-[#10B981]" />
                  <span className="font-bold text-[#FAFAFA] text-sm uppercase tracking-wider">
                    CONFIRM HARDWARE UPGRADE
                  </span>
                </div>
                <button
                  onClick={() => setConfirmModal(null)}
                  className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Subsystem Slot:</span>
                    <span className="text-[#FAFAFA] font-bold uppercase">{confirmModal.item.slot}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Selected Hardware:</span>
                    <span className="text-[#38BDF8] font-bold">{confirmModal.item.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Condition & Tier:</span>
                    <span className="text-[#FAFAFA] uppercase">
                      {confirmModal.item.condition} (Tier {confirmModal.item.tier})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Installed Component:</span>
                    <span className="text-[#D4D4D8]">
                      {confirmModal.currentInstalled.name} (Tier {confirmModal.currentInstalled.tier})
                    </span>
                  </div>
                </div>

                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 space-y-1.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Catalog Price:</span>
                    <span className="text-[#FAFAFA] font-bold">¤ {confirmModal.item.priceCredits}</span>
                  </div>

                  {confirmModal.isTradeIn && confirmModal.tradeInValue > 0 && (
                    <div className="flex items-center justify-between text-[#10B981]">
                      <span>Trade-in Credit (60% salvage):</span>
                      <span className="font-bold">- ¤ {confirmModal.tradeInValue}</span>
                    </div>
                  )}

                  <div className="border-t border-[#27272A] pt-1.5 flex items-center justify-between text-sm">
                    <span className="text-[#FAFAFA] font-bold">Net Total Due:</span>
                    <span className="text-[#38BDF8] font-bold text-base">¤ {confirmModal.netCost}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                    <span>Credits Remaining After:</span>
                    <span className="font-bold text-[#FAFAFA]">¤ {wallet.credits - confirmModal.netCost}</span>
                  </div>
                </div>

                {confirmModal.resolvesBottleneck && (
                  <div className="bg-[#10B981]/10 border border-[#10B981]/40 rounded-sm p-2.5 flex items-center gap-2 text-[#D4D4D8] text-xs">
                    <Sparkles size={16} className="text-[#10B981] shrink-0" />
                    <span>
                      <strong>ELIMINATES BOTTLENECK:</strong> Upgrading {confirmModal.item.slot.toUpperCase()} elevates your overall Rig Tier from <strong>Tier {currentTier}</strong> to <strong>Tier {confirmModal.projectedTier}</strong>.
                    </span>
                  </div>
                )}

                <div className="text-xs text-[#A1A1AA]">
                  {confirmModal.isTradeIn
                    ? `Your current ${confirmModal.currentInstalled.name} will be decommissioned for salvage credits.`
                    : `Your current ${confirmModal.currentInstalled.name} will be stored in Spare Inventory.`}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#27272A]">
                <Button variant="secondary" size="sm" onClick={() => setConfirmModal(null)}>
                  CANCEL
                </Button>
                <Button variant="primary" size="sm" onClick={handleExecutePurchase}>
                  AUTHORIZE UPGRADE
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
