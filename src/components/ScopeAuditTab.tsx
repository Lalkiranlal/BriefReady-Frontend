'use client';

import { useMemo, useState } from 'react';
import { Quote } from 'lucide-react';
import { FigmaIcon } from './FigmaIcon';
import {
  DIMENSION_LABELS,
  ROLE_META,
  type PerspectiveAuditItem,
  type RolePerspective,
} from '@/types/brief';
import { RoleFilterPills } from './RoleLensBar';

interface ScopeAuditTabProps {
  items: PerspectiveAuditItem[];
  activeTeamRoles: RolePerspective[];
  onHighlightQuote: (quote: string | null) => void;
}

export function ScopeAuditTab({
  items,
  activeTeamRoles,
  onHighlightQuote,
}: ScopeAuditTabProps) {
  const [selectedLens, setSelectedLens] = useState<RolePerspective | 'ALL'>('ALL');

  const teamItems = useMemo(
    () => items.filter((item) => activeTeamRoles.includes(item.perspective)),
    [items, activeTeamRoles]
  );

  const counts = useMemo(() => {
    const map: Partial<Record<RolePerspective, number>> = {};
    for (const item of teamItems) {
      map[item.perspective] = (map[item.perspective] ?? 0) + 1;
    }
    return map;
  }, [teamItems]);

  const filteredItems = useMemo(
    () =>
      selectedLens === 'ALL'
        ? teamItems
        : teamItems.filter((item) => item.perspective === selectedLens),
    [teamItems, selectedLens]
  );

  const statusBadge = (status: PerspectiveAuditItem['status']) => {
    if (status === 'CONFIRMED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#10A37F]/15 text-[#10A37F] border border-[#10A37F]/30">
          <FigmaIcon name="check" className="w-3 h-3" />
          Confirmed
        </span>
      );
    }
    if (status === 'UNCLEAR') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F6AD55]/15 text-[#F6AD55] border border-[#F6AD55]/30">
          <FigmaIcon name="question" className="w-3 h-3" />
          Unclear
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F87171]/15 text-[#F87171] border border-[#F87171]/30">
        <FigmaIcon name="close" className="w-3 h-3" />
        Missing
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <RoleFilterPills
        selectedLens={selectedLens}
        onSelectLens={setSelectedLens}
        activeTeamRoles={activeTeamRoles}
        counts={counts}
      />

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-6 text-center text-xs text-[#9AA0A6]">
          No audit findings for the selected role lens.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item, idx) => {
            const roleMeta = ROLE_META[item.perspective];
            const clickable = Boolean(item.exactQuote);

            return (
              <div
                key={`${item.dimension}-${item.perspective}-${idx}`}
                onClick={() => clickable && onHighlightQuote(item.exactQuote)}
                className={`rounded-xl border border-[#2E3033] bg-[#1E1F20] p-3.5 transition-colors ${
                  clickable ? 'cursor-pointer hover:border-[#8AB4F8]/50' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-[#E3E3E3]">
                      {DIMENSION_LABELS[item.dimension]}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${roleMeta.badgeClass}`}
                    >
                      {roleMeta.shortLabel}
                    </span>
                  </div>
                  {statusBadge(item.status)}
                </div>

                <p className="text-xs text-[#E3E3E3]/90 leading-relaxed mb-2">{item.finding}</p>

                {item.exactQuote && (
                  <div className="flex items-start gap-1.5 text-[11px] text-[#8AB4F8] bg-[#131314]/60 border border-[#2E3033] rounded-lg px-2.5 py-1.5 mb-2 font-mono">
                    <Quote className="w-3 h-3 shrink-0 mt-0.5" />
                    <span>&ldquo;{item.exactQuote}&rdquo;</span>
                  </div>
                )}

                {item.roadblockImpact && item.status !== 'CONFIRMED' && (
                  <p className="text-[11px] text-[#9AA0A6] leading-relaxed">
                    <span className="text-[#F87171] font-medium">Impact: </span>
                    {item.roadblockImpact}
                  </p>
                )}

                <div className="mt-2 pt-2 border-t border-[#2E3033]/70 flex items-center justify-between text-[11px]">
                  <span className="text-[#6E7277]">Brief Value:</span>
                  <span
                    className={
                      item.briefFieldValue === 'To be confirmed'
                        ? 'text-[#F6AD55] font-mono'
                        : 'text-[#10A37F] font-medium'
                    }
                  >
                    {item.briefFieldValue}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
