'use client';

import { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FigmaIcon } from './FigmaIcon';
import { getLensById, type DynamicRoleLens, type ProjectTask } from '@/types/brief';
import { RoleFilterPills } from './RoleLensBar';

interface ProjectPlanTabProps {
  tasks: ProjectTask[];
  lenses: DynamicRoleLens[];
  enabledLensIds: string[];
  onJumpToQuestion: (questionId: string) => void;
}

export function ProjectPlanTab({
  tasks,
  lenses,
  enabledLensIds,
  onJumpToQuestion,
}: ProjectPlanTabProps) {
  const [selectedLensId, setSelectedLensId] = useState<string | 'ALL'>('ALL');

  const teamTasks = useMemo(
    () => tasks.filter((t) => t.lensIds.some((id) => enabledLensIds.includes(id))),
    [tasks, enabledLensIds]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const task of teamTasks) {
      for (const id of task.lensIds) {
        if (enabledLensIds.includes(id)) {
          map[id] = (map[id] ?? 0) + 1;
        }
      }
    }
    return map;
  }, [teamTasks, enabledLensIds]);

  const filtered = useMemo(
    () =>
      selectedLensId === 'ALL'
        ? teamTasks
        : teamTasks.filter((t) => t.lensIds.includes(selectedLensId)),
    [teamTasks, selectedLensId]
  );

  const readyTasks = filtered.filter((t) => t.status === 'READY');
  const blockedTasks = filtered.filter((t) => t.status === 'BLOCKED');

  const renderTaskCard = (task: ProjectTask) => (
    <div
      key={task.id}
      className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-3.5 flex flex-col gap-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono text-[#6E7277]">{task.phase}</span>
          <h4 className="text-sm font-medium text-[#E3E3E3] mt-0.5">{task.title}</h4>
        </div>

        {task.status === 'READY' ? (
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#10A37F]/15 text-[#10A37F] border border-[#10A37F]/30">
            <FigmaIcon name="play" className="w-3 h-3" />
            Ready
          </span>
        ) : (
          <button
            type="button"
            onClick={() => task.blockedByQuestionId && onJumpToQuestion(task.blockedByQuestionId)}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-[#F87171]/15 text-[#F87171] border border-[#F87171]/30 hover:bg-[#F87171]/25 transition-colors"
          >
            <FigmaIcon name="lock" className="w-3 h-3" />
            BLOCKED — Needs {task.blockedByQuestionId?.toUpperCase()}
            <ArrowUpRight className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {task.lensIds.map((id) => (
          <span
            key={id}
            className="px-2 py-0.5 rounded-full text-[10px] border bg-[#262729] text-[#E3E3E3] border-[#3C3E42]"
          >
            {getLensById(lenses, id).shortTitle}
          </span>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <RoleFilterPills
        lenses={lenses}
        enabledLensIds={enabledLensIds}
        selectedLensId={selectedLensId}
        onSelectLens={setSelectedLensId}
        counts={counts}
      />

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#10A37F]">
            Ready-to-Start Tasks ({readyTasks.length})
          </h3>
          <span className="text-[11px] text-[#6E7277]">Derived from Confirmed facts</span>
        </div>
        {readyTasks.length === 0 ? (
          <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-4 text-xs text-[#9AA0A6]">
            No tasks can start safely without client clarification.
          </div>
        ) : (
          readyTasks.map(renderTaskCard)
        )}
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F87171]">
            Clarification-Gated Tasks ({blockedTasks.length})
          </h3>
          <span className="text-[11px] text-[#6E7277]">Paused until client replies</span>
        </div>
        {blockedTasks.length === 0 ? (
          <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-4 text-xs text-[#9AA0A6]">
            No blocked tasks for the selected lens.
          </div>
        ) : (
          blockedTasks.map(renderTaskCard)
        )}
      </div>
    </div>
  );
}
