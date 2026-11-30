// src/components/ui/Badge.tsx
import React from 'react';
import { clsx } from 'clsx';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'green' | 'cyan' | 'amber' | 'crimson' | 'purple' | 'gray' | 'red' | 'blue';
  size?: 'sm' | 'md';
  pulse?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'green',
  size = 'md',
  pulse = false,
  className,
}) => {
  const variantStyles = {
    green: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40',
    cyan: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40',
    blue: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40',
    amber: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
    crimson: 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40',
    red: 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40',
    purple: 'bg-[#27272A] text-[#FAFAFA] border-[#3F3F46]',
    gray: 'bg-[#18181B] text-[#D4D4D8] border-[#27272A]',
  }[variant];

  const sizeStyles = {
    sm: 'text-xs px-2 py-0.5 micro-label',
    md: 'text-xs px-2.5 py-1 tracking-wider',
  }[size];

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 font-mono uppercase font-semibold border rounded-sm select-none',
        variantStyles,
        sizeStyles,
        className
      )}
    >
      {pulse && (
        <span className="inline-flex rounded-full h-1.5 w-1.5 bg-current" aria-hidden="true" />
      )}
      {children}
    </span>
  );
};
