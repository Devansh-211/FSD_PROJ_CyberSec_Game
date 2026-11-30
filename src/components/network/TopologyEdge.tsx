// src/components/network/TopologyEdge.tsx
// Orthogonal smooth-step Edge with collision-free EdgeLabelRenderer pills
import React, { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  getSmoothStepPath,
  Position,
} from '@xyflow/react';
import { DerivedEdge } from './edgeDerivation';

export interface TopologyEdgeData extends Partial<DerivedEdge> {
  isDimmed?: boolean;
  isHighlighted?: boolean;
  showLabel?: boolean;
}

export const TopologyEdge = memo(({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition = Position.Right,
  targetPosition = Position.Left,
  style = {},
  markerEnd,
  data,
  selected,
}: EdgeProps) => {
  const edgeData = (data || {}) as TopologyEdgeData;
  const {
    label,
    curveOffset = 0,
    labelFraction = 0.5,
    styleToken,
    isAttackPath,
    isDimmed,
    isHighlighted,
    showLabel = true,
  } = edgeData;

  const effectiveSourceY = sourceY + (curveOffset !== 0 ? curveOffset * 0.4 : 0);
  const effectiveTargetY = targetY + (curveOffset !== 0 ? curveOffset * 0.4 : 0);

  const [edgePath, , defaultCenterY] = getSmoothStepPath({
    sourceX,
    sourceY: effectiveSourceY,
    sourcePosition,
    targetX,
    targetY: effectiveTargetY,
    targetPosition,
    borderRadius: 8,
    offset: 24 + Math.abs(curveOffset),
  });

  const labelX = sourceX + (targetX - sourceX) * labelFraction;
  const labelY = defaultCenterY + (curveOffset !== 0 ? curveOffset * 0.75 : -14);

  const strokeColor = isHighlighted
    ? '#FAFAFA'
    : isAttackPath
    ? '#10B981'
    : styleToken?.stroke || '#A1A1AA';

  const strokeWidth = isHighlighted
    ? 2.5
    : isAttackPath
    ? 2.5
    : styleToken?.strokeWidth || 1.5;

  const strokeDasharray = isAttackPath
    ? undefined
    : styleToken?.strokeDasharray;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray,
          opacity: isDimmed ? 0.2 : 1,
          transition: 'stroke 0.2s, stroke-width 0.2s, opacity 0.2s',
        }}
      />

      {showLabel && label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${Math.round(labelX)}px, ${Math.round(labelY)}px)`,
              pointerEvents: 'all',
            }}
            className={`px-1.5 py-0.5 rounded-sm text-xs font-mono font-medium tracking-tight whitespace-nowrap bg-[#121215] border select-none transition-all z-10 ${
              isDimmed ? 'opacity-20' : 'opacity-100'
            } ${
              selected || isHighlighted
                ? 'border-[#FAFAFA] text-[#FAFAFA] ring-1 ring-[#FAFAFA]/30'
                : isAttackPath
                ? 'border-[#10B981] text-[#10B981] bg-[#10B981]/10'
                : 'border-[#27272A] text-[#D4D4D8] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
            }`}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

TopologyEdge.displayName = 'TopologyEdge';
