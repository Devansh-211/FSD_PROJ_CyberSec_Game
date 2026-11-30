// src/components/ui/Card.tsx
import React from 'react';
import { clsx } from 'clsx';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  accentColor?: 'green' | 'cyan' | 'amber' | 'crimson' | 'purple' | 'red' | 'blue' | 'none';
  hoverEffect?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  accentColor = 'none',
  hoverEffect = false,
  ...props
}) => {
  const accentBorder = {
    green: 'border-l-2 border-l-[#10B981]',
    cyan: 'border-l-2 border-l-[#38BDF8]',
    blue: 'border-l-2 border-l-[#38BDF8]',
    amber: 'border-l-2 border-l-[#F59E0B]',
    crimson: 'border-l-2 border-l-[#F43F5E]',
    red: 'border-l-2 border-l-[#F43F5E]',
    purple: 'border-l-2 border-l-[#A1A1AA]',
    none: '',
  }[accentColor];

  return (
    <div
      className={clsx(
        'relative bg-[#121215] border border-[#27272A] rounded-md p-3 transition-colors duration-150',
        accentBorder,
        hoverEffect && 'hover:border-[#3F3F46] hover:bg-[#18181B]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
