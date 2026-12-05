'use client';

import { useMemo, useState } from 'react';
import { FigmaIcon } from './FigmaIcon';
import { getLensById, type ClientQuestion, type DynamicRoleLens } from '@/types/brief';
import { RoleFilterPills } from './RoleLensBar';

interface ClientQuestionsTabProps {
  questions: ClientQuestion[];
  lenses: DynamicRoleLens[];
  enabledLensIds: string[];
  focusedQuestionId: string | null;
}

export function ClientQuestionsTab({
  questions,
  lenses,
  enabledLensIds,
  focusedQuestionId,
}: ClientQuestionsTabProps) {
  const [selectedLensId, setSelectedLensId] = useState<string | 'ALL'>('ALL');
  const [exportTone, setExportTone] = useState<'email' | 'chat'>('email');
  const [copied, setCopied] = useState(false);

  const teamQuestions = useMemo(
    () => questions.filter((q) => q.lensIds.some((id) => enabledLensIds.includes(id))),
    [questions, enabledLensIds]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of teamQuestions) {
      for (const id of q.lensIds) {
        if (enabledLensIds.includes(id)) {
          map[id] = (map[id] ?? 0) + 1;
        }
      }
    }
    return map;
  }, [teamQuestions, enabledLensIds]);

  const filtered = useMemo(
    () =>
      selectedLensId === 'ALL'
        ? teamQuestions
        : teamQuestions.filter((q) => q.lensIds.includes(selectedLensId)),
    [teamQuestions, selectedLensId]
  );

  const priorityLabel = (p: ClientQuestion['priority']) => {
    if (p === 'P1') return 'P1 Blocker';
    if (p === 'P2') return 'P2 Core';
    return 'P3 Polish';
  };

  const priorityClass = (p: ClientQuestion['priority']) => {
    if (p === 'P1') return 'bg-[#F87171]/15 text-[#F87171] border-[#F87171]/30';
    if (p === 'P2') return 'bg-[#F6AD55]/15 text-[#F6AD55] border-[#F6AD55]/30';
    return 'bg-[#8AB4F8]/15 text-[#8AB4F8] border-[#8AB4F8]/30';
  };

  const handleCopy = async () => {
    const lines = filtered.map((q, idx) => {
      const roles = q.lensIds.map((id) => getLensById(lenses, id).shortTitle).join('/');
      if (exportTone === 'email') {
        return `${idx + 1}. ${q.question}\n   - Unlocks: ${q.unlocksPhase} (${roles})`;
      }
      return `${idx + 1}) ${q.question} (Unlocks: ${q.unlocksPhase})`;
    });

    const formatted =
      exportTone === 'email'
        ? `Hi there,\n\nThanks for sharing the project details! Before we lock in the scope and timeline, could you clarify a few quick items?\n\n${lines.join('\n\n')}\n\nOnce confirmed, we can finalize the schedule and kick off right away.\n\nBest regards,`
        : `Hey! Quick questions so we can lock scope & kick off:\n${lines.join('\n')}`;

    await navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RoleFilterPills
          lenses={lenses}
          enabledLensIds={enabledLensIds}
          selectedLensId={selectedLensId}
          onSelectLens={setSelectedLensId}
          counts={counts}
        />

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg bg-[#131314] p-0.5 border border-[#2E3033]">
            <button
              type="button"
              onClick={() => setExportTone('email')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition-colors ${
                exportTone === 'email'
                  ? 'bg-[#262729] text-[#E3E3E3]'
                  : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
              }`}
            >
              <FigmaIcon name="mail" className="w-3.5 h-3.5" />
              Formal Email
            </button>
            <button
              type="button"
              onClick={() => setExportTone('chat')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition-colors ${
                exportTone === 'chat'
                  ? 'bg-[#262729] text-[#E3E3E3]'
                  : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
              }`}
            >
              <FigmaIcon name="message" className="w-3.5 h-3.5" />
              Chat / WhatsApp
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#E3E3E3] hover:bg-white disabled:opacity-40 text-[#131314] transition-colors"
          >
            {copied ? <FigmaIcon name="check" className="w-3.5 h-3.5" /> : <FigmaIcon name="copy" className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Questions'}
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {filtered.map((q) => {
          const isFocused = focusedQuestionId === q.id;
          return (
            <div
              key={q.id}
              id={`question-${q.id}`}
              className={`rounded-xl border p-3.5 transition-colors bg-[#1E1F20] ${
                isFocused ? 'border-[#8AB4F8] bg-[#8AB4F8]/5' : 'border-[#2E3033]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-mono text-[#6E7277] uppercase">{q.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${priorityClass(
                      q.priority
                    )}`}
                  >
                    {priorityLabel(q.priority)}
                  </span>
                  {q.lensIds.map((id) => (
                    <span
                      key={id}
                      className="px-2 py-0.5 rounded-full text-[10px] border bg-[#262729] text-[#E3E3E3] border-[#3C3E42]"
                    >
                      {getLensById(lenses, id).shortTitle}
                    </span>
                  ))}
                </div>

                <span className="text-[11px] text-[#8AB4F8]">Unlocks: {q.unlocksPhase}</span>
              </div>

              <p className="text-sm font-medium text-[#E3E3E3] leading-snug mb-1.5">
                {q.question}
              </p>
              <p className="text-xs text-[#9AA0A6] leading-relaxed">{q.whyItMatters}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
