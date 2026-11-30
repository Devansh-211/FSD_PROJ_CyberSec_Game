// src/components/ui/EmptyState.tsx
import React from 'react';
import { Layers } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = <Layers size={32} className="text-[#A1A1AA]" />,
  title = 'NO ACTIVE SUITE SELECTED',
  description,
  actionLabel = 'OPEN TOPOLOGY GRAPH',
  onAction
}) => {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center font-mono select-none bg-[#09090B]">
      <div className="p-2.5 bg-[#121215] border border-[#27272A] rounded-md mb-2 flex items-center justify-center">
        {icon}
      </div>
      <h4 className="text-xs font-semibold text-[#FAFAFA] tracking-wider uppercase mb-1">{title}</h4>
      <p className="text-xs text-[#A1A1AA] max-w-sm mb-4 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
