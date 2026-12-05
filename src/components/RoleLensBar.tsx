'use client';

import { ROLE_META, type RolePerspective } from '@/types/brief';
import { FigmaIcon, type FigmaIconName } from './FigmaIcon';

const ROLE_ICON: Record<RolePerspective, FigmaIconName> = {
  UI_UX: 'layers',
  FRONTEND: 'code',
  BACKEND: 'server',
  PROJECT_MANAGER: 'calendar',
  ROADBLOCKER: 'alarm',
};

const ALL_ROLES: RolePerspective[] = [
  'UI_UX',
  'FRONTEND',
  'BACKEND',
  'PROJECT_MANAGER',
  'ROADBLOCKER',
];

interface RoleFilterPillsProps {
  selectedLens: RolePerspective | 'ALL';
  onSelectLens: (lens: RolePerspective | 'ALL') => void;
  activeTeamRoles: RolePerspective[];
  counts?: Partial<Record<RolePerspective, number>>;
}

export function RoleFilterPills({
  selectedLens,
  onSelectLens,
  activeTeamRoles,
  counts,
}: RoleFilterPillsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => onSelectLens('ALL')}
        className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors border ${
          selectedLens === 'ALL'
            ? 'bg-[#E3E3E3] text-[#131314] border-[#E3E3E3]'
            : 'bg-[#1E1F20] text-[#9AA0A6] border-[#2E3033] hover:text-[#E3E3E3] hover:border-[#44474A]'
        }`}
      >
        All Lenses
      </button>

      {ALL_ROLES.filter((r) => activeTeamRoles.includes(r)).map((role) => {
        const meta = ROLE_META[role];
        const isSelected = selectedLens === role;
        const count = counts?.[role];

        return (
          <button
            key={role}
            type="button"
            onClick={() => onSelectLens(role)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors border flex items-center gap-1.5 ${
              isSelected
                ? 'bg-[#E3E3E3] text-[#131314] border-[#E3E3E3]'
                : 'bg-[#1E1F20] text-[#9AA0A6] border-[#2E3033] hover:text-[#E3E3E3] hover:border-[#44474A]'
            }`}
          >
            <FigmaIcon name={ROLE_ICON[role]} className="w-3.5 h-3.5" />
            <span>{meta.shortLabel}</span>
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
  activeTeamRoles: RolePerspective[];
  onToggleRole: (role: RolePerspective) => void;
}

export function TeamProfileToggles({ activeTeamRoles, onToggleRole }: TeamProfileTogglesProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] uppercase tracking-wider text-[#9AA0A6] mr-1">
        Virtual Team
      </span>
      {ALL_ROLES.map((role) => {
        const meta = ROLE_META[role];
        const enabled = activeTeamRoles.includes(role);
        return (
          <button
            key={role}
            type="button"
            title={meta.description}
            onClick={() => onToggleRole(role)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all border flex items-center gap-1.5 ${
              enabled
                ? 'bg-[#262729] text-[#E3E3E3] border-[#44474A]'
                : 'bg-transparent text-[#6E7277] border-[#2E3033]/70 hover:text-[#9AA0A6]'
            }`}
          >
            <FigmaIcon name={ROLE_ICON[role]} className="w-3.5 h-3.5" />
            {meta.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
