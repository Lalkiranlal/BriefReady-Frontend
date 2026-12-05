'use client';

import { ArrowUpRight } from 'lucide-react';
import { FigmaIcon } from './FigmaIcon';
import { getLensById, type DynamicRoleLens, type RoadblockerAlert } from '@/types/brief';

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
  const roadblockerLens = lenses.find((l) => l.isRoadblocker || l.id.includes('ROADBLOCKER'));
  if (roadblockerLens && !enabledLensIds.includes(roadblockerLens.id)) {
    return null;
  }
  if (roadblockers.length === 0) {
    return null;
  }

  return (
    <section className="rounded-xl border border-[#F87171]/25 bg-[#1E1F20] p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <FigmaIcon name="alarm" className="w-4 h-4 text-[#F87171]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E3E3E3]">
            Roadblocker Radar
          </h2>
        </div>
        <span className="text-[11px] text-[#9AA0A6]">
          {roadblockers.length} critical {roadblockers.length === 1 ? 'blocker' : 'blockers'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {roadblockers.map((blocker, idx) => (
          <div
            key={`${blocker.title}-${idx}`}
            className="rounded-lg border border-[#2E3033] bg-[#131314]/70 p-3 flex flex-col gap-2"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase ${
                    blocker.severity === 'HIGH'
                      ? 'bg-[#F87171]/15 text-[#F87171] border border-[#F87171]/30'
                      : 'bg-[#F6AD55]/15 text-[#F6AD55] border border-[#F6AD55]/30'
                  }`}
                >
                  {blocker.severity}
                </span>
                <span className="text-sm font-medium text-[#E3E3E3]">{blocker.title}</span>
              </div>

              {blocker.unblockingQuestionId && (
                <button
                  type="button"
                  onClick={() => onJumpToQuestion(blocker.unblockingQuestionId)}
                  className="shrink-0 inline-flex items-center gap-1 text-xs text-[#8AB4F8] hover:text-[#AECBFA] transition-colors"
                >
                  <span>Unlock ({blocker.unblockingQuestionId.toUpperCase()})</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <p className="text-xs text-[#9AA0A6] leading-relaxed">{blocker.whyItStallsWork}</p>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#6E7277]">Stalls:</span>
              {blocker.blockedLensIds.map((id) => (
                <span
                  key={id}
                  className="px-1.5 py-0.5 rounded text-[10px] border bg-[#262729] text-[#E3E3E3] border-[#3C3E42]"
                >
                  {getLensById(lenses, id).shortTitle}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
