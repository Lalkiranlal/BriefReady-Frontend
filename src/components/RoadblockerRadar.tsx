'use client';

import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronRight, MessageSquare } from 'lucide-react';
import { FigmaIcon } from './FigmaIcon';
import { type DynamicRoleLens, type RoadblockerAlert } from '@/types/brief';

interface RoadblockerRadarProps {
  roadblockers: RoadblockerAlert[];
  lenses: DynamicRoleLens[];
  enabledLensIds: string[];
  onJumpToQuestion: (questionId: string) => void;
  blockerNotes?: Record<string, string>;
  onSaveBlockerNote?: (blockerTitle: string, note: string) => void;
}

export function RoadblockerRadar({
  roadblockers,
  lenses,
  enabledLensIds,
  onJumpToQuestion,
  blockerNotes = {},
  onSaveBlockerNote,
}: RoadblockerRadarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');

  const roadblockerLens = lenses.find((l) => l.isRoadblocker || l.id.includes('ROADBLOCKER'));
  if (roadblockerLens && !enabledLensIds.includes(roadblockerLens.id)) {
    return null;
  }
  if (roadblockers.length === 0) {
    return (
      <section className="rounded-xl border border-[#2E3033] bg-[#1E1F20] px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FigmaIcon name="alarm" className="w-3.5 h-3.5 text-[#10A37F]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#E3E3E3]">
            Roadblockers
          </h2>
          <span className="text-[11px] font-mono text-[#6E7277]">0</span>
        </div>
        <span className="text-[11px] text-[#9AA0A6]">No critical blockers detected</span>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-[#2E3033] bg-[#1E1F20] px-3.5 py-2.5">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <FigmaIcon name="alarm" className="w-3.5 h-3.5 text-[#F87171]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#E3E3E3]">
            Roadblockers
          </h2>
          <span className="text-[11px] font-mono text-[#6E7277]">{roadblockers.length}</span>
        </div>
        <span className="text-[#6E7277] hover:text-[#E3E3E3] transition-colors">
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>

      {!collapsed && (
        <div className="mt-2 pt-1.5 border-t border-[#2E3033]/70 divide-y divide-[#2E3033]/50">
          {roadblockers.map((blocker, idx) => {
            const savedNote = blockerNotes[blocker.title];
            const isEditing = editingTitle === blocker.title;

            return (
              <div
                key={`${blocker.title}-${idx}`}
                title={blocker.whyItStallsWork}
                className="py-1.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase shrink-0 ${
                        savedNote
                          ? 'bg-[#10A37F]/15 text-[#10A37F]'
                          : blocker.severity === 'HIGH'
                            ? 'bg-[#F87171]/15 text-[#F87171]'
                            : 'bg-[#F6AD55]/15 text-[#F6AD55]'
                      }`}
                    >
                      {savedNote ? 'INTENTIONAL' : blocker.severity === 'HIGH' ? 'HIGH' : 'MED'}
                    </span>
                    <span className="text-xs text-[#E3E3E3] truncate">{blocker.title}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onSaveBlockerNote && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingTitle(null);
                          } else {
                            setDraftNote(savedNote ?? '');
                            setEditingTitle(blocker.title);
                          }
                        }}
                        title={savedNote ? 'Edit intentional note' : 'Mark intentional / add comment'}
                        className={`p-1 rounded transition-colors cursor-pointer ${
                          savedNote || isEditing
                            ? 'text-[#10A37F] bg-[#10A37F]/10'
                            : 'text-[#6E7277] hover:text-[#E3E3E3] hover:bg-[#262729]'
                        }`}
                      >
                        <MessageSquare className="w-3 h-3" />
                      </button>
                    )}

                    {blocker.unblockingQuestionId && (
                      <button
                        type="button"
                        onClick={() => onJumpToQuestion(blocker.unblockingQuestionId)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-mono text-[#9AA0A6] hover:text-[#E3E3E3] px-1.5 py-0.5 rounded hover:bg-[#262729] transition-colors cursor-pointer"
                      >
                        <span>{blocker.unblockingQuestionId.toUpperCase()}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {savedNote && !isEditing && (
                  <p className="text-[11px] text-[#10A37F]/90 pl-2 border-l border-[#10A37F]/40">
                    {savedNote}
                  </p>
                )}

                {isEditing && onSaveBlockerNote && (
                  <div className="flex items-center gap-1.5 pl-1">
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onSaveBlockerNote(blocker.title, draftNote.trim());
                          setEditingTitle(null);
                        } else if (e.key === 'Escape') {
                          setEditingTitle(null);
                        }
                      }}
                      placeholder="Note why this is intentional (e.g. Client handles OCR)..."
                      className="flex-1 px-2.5 py-1 rounded-md bg-[#131314] border border-[#3C3E42] text-[11px] text-[#E3E3E3] placeholder:text-[#6E7277] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSaveBlockerNote(blocker.title, draftNote.trim());
                        setEditingTitle(null);
                      }}
                      className="px-2 py-1 rounded-md bg-[#E3E3E3] hover:bg-white text-[#131314] text-[10px] font-semibold"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
