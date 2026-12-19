import React from 'react';
import { InstanceIconId } from '../types/launcher';

interface InstanceIconProps {
  iconId: InstanceIconId;
  customUrl?: string;
  size?: number;
  className?: string;
}

export const InstanceIcon: React.FC<InstanceIconProps> = ({
  iconId,
  customUrl,
  size = 40,
  className = '',
}) => {
  if (iconId === 'custom' && customUrl) {
    return (
      <img
        src={customUrl}
        alt="Ícone da instância"
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className={`rounded-lg object-cover border border-white/10 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-lg overflow-hidden shrink-0 flex items-center justify-center bg-slate-900 border border-white/10 ${className}`}
    >
      <svg viewBox="0 0 16 16" className="w-full h-full pixelated" shapeRendering="crispEdges">
        {iconId === 'tnt' && (
          <>
            <rect width="16" height="16" fill="#B91C1C" />
            <rect y="0" width="16" height="4" fill="#DC2626" />
            <rect y="12" width="16" height="4" fill="#991B1B" />
            <rect y="5" width="16" height="6" fill="#F8FAFC" />
            <rect x="2" y="6" width="3" height="1" fill="#0F172A" />
            <rect x="3" y="7" width="1" height="3" fill="#0F172A" />
            <rect x="6" y="6" width="1" height="4" fill="#0F172A" />
            <rect x="7" y="7" width="1" height="1" fill="#0F172A" />
            <rect x="8" y="8" width="1" height="1" fill="#0F172A" />
            <rect x="9" y="6" width="1" height="4" fill="#0F172A" />
            <rect x="11" y="6" width="3" height="1" fill="#0F172A" />
            <rect x="12" y="7" width="1" height="3" fill="#0F172A" />
          </>
        )}
        {iconId === 'grass' && (
          <>
            <rect width="16" height="16" fill="#78350F" />
            <rect x="2" y="7" width="2" height="2" fill="#5C2D0C" />
            <rect x="10" y="10" width="3" height="2" fill="#5C2D0C" />
            <rect x="4" y="12" width="2" height="2" fill="#92400E" />
            <rect width="16" height="4" fill="#22C55E" />
            <rect x="0" y="4" width="3" height="2" fill="#16A34A" />
            <rect x="5" y="4" width="2" height="1" fill="#16A34A" />
            <rect x="10" y="4" width="3" height="2" fill="#16A34A" />
            <rect x="14" y="4" width="2" height="1" fill="#16A34A" />
          </>
        )}
        {iconId === 'diamond_sword' && (
          <>
            <rect width="16" height="16" fill="#0F172A" />
            <rect x="11" y="2" width="3" height="3" fill="#22D3EE" />
            <rect x="9" y="4" width="3" height="3" fill="#06B6D4" />
            <rect x="7" y="6" width="3" height="3" fill="#22D3EE" />
            <rect x="5" y="8" width="3" height="3" fill="#06B6D4" />
            <rect x="3" y="8" width="2" height="2" fill="#92400E" />
            <rect x="6" y="11" width="2" height="2" fill="#92400E" />
            <rect x="3" y="10" width="3" height="3" fill="#78350F" />
            <rect x="2" y="12" width="2" height="2" fill="#FBBF24" />
          </>
        )}
        {iconId === 'pickaxe' && (
          <>
            <rect width="16" height="16" fill="#0F172A" />
            <rect x="4" y="2" width="7" height="2" fill="#38BDF8" />
            <rect x="10" y="3" width="3" height="2" fill="#0284C7" />
            <rect x="11" y="5" width="2" height="4" fill="#38BDF8" />
            <rect x="9" y="4" width="2" height="2" fill="#78350F" />
            <rect x="7" y="6" width="2" height="2" fill="#92400E" />
            <rect x="5" y="8" width="2" height="2" fill="#78350F" />
            <rect x="3" y="10" width="2" height="2" fill="#92400E" />
            <rect x="2" y="12" width="2" height="2" fill="#78350F" />
          </>
        )}
        {iconId === 'crafting' && (
          <>
            <rect width="16" height="16" fill="#92400E" />
            <rect width="16" height="4" fill="#B45309" />
            <rect x="2" y="1" width="12" height="2" fill="#78350F" />
            <rect x="2" y="6" width="5" height="8" fill="#78350F" />
            <rect x="9" y="6" width="5" height="8" fill="#78350F" />
            <rect x="3" y="7" width="3" height="2" fill="#D97706" />
            <rect x="10" y="7" width="3" height="2" fill="#D97706" />
          </>
        )}
        {iconId === 'redstone' && (
          <>
            <rect width="16" height="16" fill="#1E293B" />
            <rect x="5" y="4" width="6" height="8" fill="#EF4444" />
            <rect x="4" y="6" width="8" height="4" fill="#DC2626" />
            <rect x="6" y="5" width="3" height="3" fill="#FCA5A5" />
            <rect x="2" y="11" width="2" height="2" fill="#EF4444" />
            <rect x="12" y="3" width="2" height="2" fill="#F87171" />
          </>
        )}
        {iconId === 'ender_pearl' && (
          <>
            <rect width="16" height="16" fill="#090D16" />
            <rect x="4" y="3" width="8" height="10" fill="#0F766E" />
            <rect x="3" y="4" width="10" height="8" fill="#0D9488" />
            <rect x="5" y="5" width="6" height="6" fill="#14B8A6" />
            <rect x="6" y="5" width="2" height="2" fill="#99F6E4" />
            <rect x="7" y="8" width="3" height="3" fill="#134E4A" />
          </>
        )}
        {iconId === 'creeper' && (
          <>
            <rect width="16" height="16" fill="#16A34A" />
            <rect x="2" y="1" width="3" height="3" fill="#22C55E" />
            <rect x="11" y="12" width="4" height="3" fill="#15803D" />
            <rect x="3" y="4" width="3" height="3" fill="#052E16" />
            <rect x="10" y="4" width="3" height="3" fill="#052E16" />
            <rect x="6" y="7" width="4" height="4" fill="#052E16" />
            <rect x="4" y="9" width="2" height="5" fill="#052E16" />
            <rect x="10" y="9" width="2" height="5" fill="#052E16" />
          </>
        )}
        {iconId === 'command' && (
          <>
            <rect width="16" height="16" fill="#C2410C" />
            <rect x="2" y="2" width="12" height="12" fill="#EA580C" />
            <rect x="4" y="4" width="8" height="8" fill="#1E293B" />
            <rect x="6" y="6" width="4" height="4" fill="#38BDF8" />
            <rect x="7" y="7" width="2" height="2" fill="#E0F2FE" />
          </>
        )}
        {iconId === 'golden_apple' && (
          <>
            <rect width="16" height="16" fill="#0F172A" />
            <rect x="7" y="2" width="2" height="2" fill="#78350F" />
            <rect x="4" y="4" width="8" height="9" fill="#EAB308" />
            <rect x="3" y="5" width="10" height="7" fill="#FACC15" />
            <rect x="5" y="6" width="2" height="3" fill="#FEF08A" />
            <rect x="5" y="12" width="6" height="2" fill="#CA8A04" />
          </>
        )}
        {iconId === 'chest' && (
          <>
            <rect width="16" height="16" fill="#92400E" />
            <rect x="1" y="1" width="14" height="14" fill="#B45309" />
            <rect x="1" y="6" width="14" height="1" fill="#1E293B" />
            <rect x="7" y="5" width="2" height="4" fill="#E2E8F0" />
            <rect x="2" y="2" width="12" height="2" fill="#D97706" />
          </>
        )}
        {iconId === 'netherite' && (
          <>
            <rect width="16" height="16" fill="#27272A" />
            <rect x="2" y="2" width="12" height="12" fill="#3F3F46" />
            <rect x="4" y="4" width="8" height="8" fill="#52525B" />
            <rect x="4" y="4" width="3" height="2" fill="#A1A1AA" />
            <rect x="9" y="9" width="3" height="3" fill="#18181B" />
          </>
        )}
      </svg>
    </div>
  );
};
