'use client';

import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronRight } from 'lucide-react';
import { FigmaIcon } from './FigmaIcon';
import { type DynamicRoleLens, type RoadblockerAlert } from '@/types/brief';

interface RoadblockerRadarProps {
  roadblockers: RoadblockerAlert[];
  lenses: DynamicRoleLens[];
  enabledLensIds: string[];
  onJumpToQuestion: (questionId: string) => void;
}

export function RoadblockerRadar({
  roadblockers,
  lenses,
  enabledLensIds,
  onJumpToQuestion,
}: RoadblockerRadarProps) {
  const [collapsed, setCollapsed] = useState(false);

  const roadblockerLens = lenses.find((l) => l.isRoadblocker || l.id.includes('ROADBLOCKER'));
  if (roadblockerLens && !enabledLensIds.includes(roadblockerLens.id)) {
    return null;
  }
  if (roadblockers.length === 0) {
    return null;
  }

  return (
    <section className="rounded-xl border border-[#2E3033] bg-[#1E1F20] px-4 py-3">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <FigmaIcon name="alarm" className="w-3.5 h-3.5 text-[#F87171]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E3E3E3]">
            Roadblocker Radar
          </h2>
          <span className="text-[11px] font-mono text-[#9AA0A6]">· {roadblockers.length}</span>
        </div>
        <span className="text-[#6E7277] hover:text-[#E3E3E3] transition-colors">
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {!collapsed && (
        <div className="mt-3 divide-y divide-[#2E3033] rounded-lg border border-[#2E3033] bg-[#131314]/60">
          {roadblockers.map((blocker, idx) => (
            <div
              key={`${blocker.title}-${idx}`}
              className="px-3 py-2.5 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase shrink-0 ${
                      blocker.severity === 'HIGH'
                        ? 'bg-[#F87171]/15 text-[#F87171]'
                        : 'bg-[#F6AD55]/15 text-[#F6AD55]'
                    }`}
                  >
                    {blocker.severity}
                  </span>
                  <span className="text-xs font-medium text-[#E3E3E3] truncate">
                    {blocker.title}
                  </span>
                </div>
                <p className="text-[11px] text-[#9AA0A6] leading-snug">{blocker.whyItStallsWork}</p>
              </div>

              {blocker.unblockingQuestionId && (
                <button
                  type="button"
                  onClick={() => onJumpToQuestion(blocker.unblockingQuestionId)}
                  className="shrink-0 inline-flex items-center gap-1 text-[11px] text-[#E3E3E3] hover:text-white bg-[#262729] hover:bg-[#2E3033] border border-[#3C3E42] px-2 py-1 rounded-md transition-colors cursor-pointer"
                >
                  <span>{blocker.unblockingQuestionId.toUpperCase()}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
