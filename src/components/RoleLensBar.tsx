'use client';

import type { DynamicRoleLens } from '@/types/brief';
import { FigmaIcon, type FigmaIconName } from './FigmaIcon';

export function getLensIcon(lens: DynamicRoleLens, index: number): FigmaIconName {
  if (lens.isRoadblocker || lens.id.includes('ROADBLOCKER')) return 'alarm';
  const id = lens.id.toLowerCase();
  if (id.includes('ui') || id.includes('design') || id.includes('creative') || id.includes('brand') || id.includes('spatial')) {
    return 'layers';
  }
  if (id.includes('front') || id.includes('video') || id.includes('editor') || id.includes('copy')) {
    return 'code';
  }
  if (id.includes('back') || id.includes('sound') || id.includes('print') || id.includes('seo') || id.includes('material')) {
    return 'server';
  }
  if (id.includes('pm') || id.includes('manager') || id.includes('producer') || id.includes('account') || id.includes('cost')) {
    return 'calendar';
  }
  const fallback: FigmaIconName[] = ['layers', 'code', 'server', 'calendar'];
  return fallback[index % fallback.length];
}

interface RoleFilterPillsProps {
  lenses: DynamicRoleLens[];
  enabledLensIds: string[];
  selectedLensId: string | 'ALL';
  onSelectLens: (lensId: string | 'ALL') => void;
  counts?: Record<string, number>;
}

export function RoleFilterPills({
  lenses,
  enabledLensIds,
  selectedLensId,
  onSelectLens,
  counts,
}: RoleFilterPillsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => onSelectLens('ALL')}
        className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors border ${
          selectedLensId === 'ALL'
            ? 'bg-[#E3E3E3] text-[#131314] border-[#E3E3E3]'
            : 'bg-[#1E1F20] text-[#9AA0A6] border-[#2E3033] hover:text-[#E3E3E3] hover:border-[#44474A]'
        }`}
      >
        All Lenses
      </button>

      {lenses
        .filter((l) => enabledLensIds.includes(l.id))
        .map((lens, idx) => {
          const isSelected = selectedLensId === lens.id;
          const count = counts?.[lens.id];

          return (
            <button
              key={lens.id}
              type="button"
              title={lens.focusSummary}
              onClick={() => onSelectLens(lens.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors border flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-[#E3E3E3] text-[#131314] border-[#E3E3E3]'
                  : 'bg-[#1E1F20] text-[#9AA0A6] border-[#2E3033] hover:text-[#E3E3E3] hover:border-[#44474A]'
              }`}
            >
              <FigmaIcon name={getLensIcon(lens, idx)} className="w-3.5 h-3.5" />
              <span>{lens.shortTitle}</span>
              {typeof count === 'number' && (
                <span className="text-[10px] opacity-75 font-mono">{count}</span>
              )}
            </button>
          );
        })}
    </div>
  );
}

interface TeamProfileTogglesProps {
  lenses: DynamicRoleLens[];
  enabledLensIds: string[];
  onToggleLens: (lensId: string) => void;
}

export function TeamProfileToggles({
  lenses,
  enabledLensIds,
  onToggleLens,
}: TeamProfileTogglesProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] uppercase tracking-wider text-[#9AA0A6] mr-1">
        Virtual Team
      </span>
      {lenses.map((lens, idx) => {
        const enabled = enabledLensIds.includes(lens.id);
        return (
          <button
            key={lens.id}
            type="button"
            title={`${lens.roleTitle}: ${lens.focusSummary}`}
            onClick={() => onToggleLens(lens.id)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all border flex items-center gap-1.5 ${
              enabled
                ? 'bg-[#262729] text-[#E3E3E3] border-[#44474A]'
                : 'bg-transparent text-[#6E7277] border-[#2E3033]/70 hover:text-[#9AA0A6]'
            }`}
          >
            <FigmaIcon name={getLensIcon(lens, idx)} className="w-3.5 h-3.5" />
            {lens.shortTitle}
          </button>
        );
      })}
    </div>
  );
}
