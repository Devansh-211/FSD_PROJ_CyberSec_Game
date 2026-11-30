// src/components/ui/Button.tsx
import React from 'react';
import { clsx } from 'clsx';
import { audioSynth } from '../../engine/audio';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'cyan' | 'purple' | 'red' | 'blue';
  size?: 'sm' | 'md' | 'lg';
  glow?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  glow: _glow = false,
  fullWidth = false,
  icon,
  onClick,
  onMouseEnter,
  ...props
}) => {
  const baseStyles = 'relative inline-flex items-center justify-center font-mono font-medium tracking-wider uppercase transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed select-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]';

  const sizeStyles = {
    sm: 'text-xs px-2.5 py-1 gap-1.5 rounded-sm',
    md: 'text-sm px-3.5 py-1.5 gap-2 rounded-sm',
    lg: 'text-sm px-4 py-2 gap-2 rounded-sm font-semibold',
  }[size];

  const variantStyles = {
    primary: 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/50 hover:bg-[#10B981]/25 hover:border-[#10B981]',
    secondary: 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A] hover:bg-[#27272A] hover:border-[#3F3F46]',
    danger: 'bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]/50 hover:bg-[#F43F5E]/25 hover:border-[#F43F5E]',
    red: 'bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]/50 hover:bg-[#F43F5E]/25 hover:border-[#F43F5E]',
    blue: 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/50 hover:bg-[#38BDF8]/25 hover:border-[#38BDF8]',
    cyan: 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/50 hover:bg-[#38BDF8]/25 hover:border-[#38BDF8]',
    purple: 'bg-[#27272A] text-[#FAFAFA] border border-[#3F3F46] hover:bg-[#3F3F46]',
    ghost: 'bg-transparent text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B] border border-transparent',
  }[variant];

  const handleMouseEnter = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!props.disabled) {
      audioSynth.playKeystroke();
    }
    if (onMouseEnter) onMouseEnter(e);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!props.disabled) {
      audioSynth.playCommandSubmit();
    }
    if (onClick) onClick(e);
  };

  return (
    <button
      className={clsx(baseStyles, sizeStyles, variantStyles, fullWidth && 'w-full', className)}
      onMouseEnter={handleMouseEnter}
      onClick={handleClick}
      {...props}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};
