// src/components/tutorial/MentalModelPrimer.tsx
// 30-Second Mental Model Interactive Primer (B1)

import React, { useState } from 'react';
import {
  ShieldAlert,
  Network,
  KeyRound,
  EyeOff,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Play,
  CheckCircle2
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { audioSynth } from '../../engine/audio';

interface MentalModelPrimerProps {
  onComplete: (startGuided: boolean) => void;
}

interface PrimerSlide {
  title: string;
  tagline: string;
  body: string;
  icon: React.ReactNode;
  accentColor: string;
  animationClass: string;
}

const PRIMER_SLIDES: PrimerSlide[] = [
  {
    title: 'YOU ARE THE ATTACKER (WITH PERMISSION)',
    tagline: 'Authorized Simulation',
    body: 'A company hired you to test its defenses.',
    icon: <ShieldAlert size={48} className="text-[#00FF66]" />,
    accentColor: '#00FF66',
    animationClass: 'shadow-[0_0_30px_rgba(0,255,102,0.2)]',
  },
  {
    title: 'EXPLORE THE NETWORK',
    tagline: 'Perimeter Reconnaissance',
    body: 'Map what is out there: computers, doors (ports), people.',
    icon: <Network size={48} className="text-[#00E5FF]" />,
    accentColor: '#00E5FF',
    animationClass: 'shadow-[0_0_30px_rgba(0,229,255,0.2)]',
  },
  {
    title: 'FIND A WAY IN, THEN CLIMB',
    tagline: 'Foothold & Escalation',
    body: 'Use clues to get access, then reach the target.',
    icon: <KeyRound size={48} className="text-[#F59E0B]" />,
    accentColor: '#F59E0B',
    animationClass: 'shadow-[0_0_30px_rgba(245,158,11,0.2)]',
  },
  {
    title: 'STAY QUIET',
    tagline: 'OpSec & Counterplay',
    body: 'A defender watches. Loud actions get you noticed.',
    icon: <EyeOff size={48} className="text-[#FF2A55]" />,
    accentColor: '#FF2A55',
    animationClass: 'shadow-[0_0_30px_rgba(255,42,85,0.2)]',
  },
];

export const MentalModelPrimer: React.FC<MentalModelPrimerProps> = () => {
  return null;
};
