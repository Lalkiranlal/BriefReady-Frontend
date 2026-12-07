'use client';

import { CheckSquare, Mail, Plus, RefreshCw, Square } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FigmaIcon } from './FigmaIcon';
import type { ClientQuestion, EditableBrief } from '@/types/brief';

interface EditableBriefTabProps {
  brief: EditableBrief;
  questions?: ClientQuestion[];
  onChangeBrief: (updated: EditableBrief) => void;
  onRefreshWithAI?: () => void;
  isRefreshing?: boolean;
}

type BriefViewMode = 'email' | 'fields';

export function EditableBriefTab({
  brief,
  questions = [],
  onChangeBrief,
  onRefreshWithAI,
  isRefreshing = false,
}: EditableBriefTabProps) {
  const [viewMode, setViewMode] = useState<BriefViewMode>('email');
  const [includeQuestions, setIncludeQuestions] = useState(true);
  const [copied, setCopied] = useState<'email' | 'md' | null>(null);
  const [newDeliverable, setNewDeliverable] = useState('');

  const toggleDeliverable = (id: string) => {
    onChangeBrief({
      ...brief,
      deliverables: brief.deliverables.map((d) =>
        d.id === id ? { ...d, confirmed: !d.confirmed } : d
      ),
    });
  };

  const addDeliverable = () => {
    const label = newDeliverable.trim();
    if (!label) return;
    onChangeBrief({
      ...brief,
      deliverables: [
        ...brief.deliverables,
        {
          id: `custom-${Date.now()}`,
          label,
          confirmed: true,
          exactQuote: null,
        },
      ],
    });
    setNewDeliverable('');
  };

  const updateField = (key: keyof Omit<EditableBrief, 'deliverables'>, value: string) => {
    onChangeBrief({ ...brief, [key]: value });
  };

  const sortedQuestions = useMemo(() => {
    const order: Record<ClientQuestion['priority'], number> = { P1: 0, P2: 1, P3: 2 };
    return [...questions].sort((a, b) => (order[a.priority] ?? 3) - (order[b.priority] ?? 3));
  }, [questions]);

  const emailSubject = `Scope Confirmation — ${brief.projectTitle || 'Project Brief'}`;

  const emailBody = useMemo(() => {
    const confirmed = brief.deliverables.filter((d) => d.confirmed);
    const pending = brief.deliverables.filter((d) => !d.confirmed);

    const lines: string[] = [
      'Hi,',
      '',
      `Thanks for sharing the details for ${brief.projectTitle || 'this project'}. Here is a quick summary of what we have aligned on so far so we can move forward cleanly:`,
      '',
      brief.summary,
      '',
    ];

    if (confirmed.length > 0) {
      lines.push('Confirmed Deliverables:');
      confirmed.forEach((d) => lines.push(`  • ${d.label}`));
      lines.push('');
    }

    if (pending.length > 0) {
      lines.push('Deliverables to Confirm:');
      pending.forEach((d) => lines.push(`  • ${d.label} (To be confirmed)`));
      lines.push('');
    }

    lines.push('Key Project Details:');
    lines.push(`  • Timeline: ${brief.timeline}`);
    lines.push(`  • Budget / Tier: ${brief.budgetOrTier}`);
    lines.push(`  • Constraints & Formats: ${brief.constraintsOrFormats}`);
    lines.push(`  • Sign-off Owner: ${brief.signOffOwner}`);

    if (includeQuestions && sortedQuestions.length > 0) {
      lines.push('');
      lines.push('Questions to Confirm (P1–P3):');
      sortedQuestions.forEach((q, idx) =>
        lines.push(`  ${idx + 1}. [${q.priority}] ${q.question}`)
      );
    }

    lines.push('');
    lines.push('Please reply to confirm or adjust any of the items above, and we can get started right away.');
    lines.push('');
    lines.push('Best,');

    return lines.join('\n');
  }, [brief, includeQuestions, sortedQuestions]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(`Subject: ${emailSubject}\n\n${emailBody}`);
    setCopied('email');
    setTimeout(() => setCopied(null), 1800);
  };

  const copyMarkdown = async () => {
    const md = [
      `# ${brief.projectTitle}`,
      '',
      brief.summary,
      '',
      '## Deliverables',
      ...brief.deliverables.map((d) => `- [${d.confirmed ? 'x' : ' '}] ${d.label}`),
      '',
      `- **Timeline:** ${brief.timeline}`,
      `- **Budget / Tier:** ${brief.budgetOrTier}`,
      `- **Constraints & Formats:** ${brief.constraintsOrFormats}`,
      `- **Sign-off Owner:** ${brief.signOffOwner}`,
      ...(sortedQuestions.length > 0
        ? [
            '',
            '## Questions to Confirm (P1–P3)',
            ...sortedQuestions.map((q, i) => `${i + 1}. **[${q.priority}]** ${q.question}`),
          ]
        : []),
    ].join('\n');

    await navigator.clipboard.writeText(md);
    setCopied('md');
    setTimeout(() => setCopied(null), 1800);
  };

  const mailtoHref = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center rounded-lg bg-[#131314] p-0.5 border border-[#2E3033]">
          <button
            type="button"
            onClick={() => setViewMode('email')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'email'
                ? 'bg-[#262729] text-[#E3E3E3]'
                : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Email Format
          </button>
          <button
            type="button"
            onClick={() => setViewMode('fields')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'fields'
                ? 'bg-[#262729] text-[#E3E3E3]'
                : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
            }`}
          >
            <FigmaIcon name="edit" className="w-3.5 h-3.5" />
            Edit Fields
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onRefreshWithAI && (
            <button
              type="button"
              disabled={isRefreshing}
              onClick={onRefreshWithAI}
              title="Re-run AI audit using your latest edits in Client Request"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#262729] hover:bg-[#2E3033] disabled:opacity-50 text-[#E3E3E3] border border-[#2E3033] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Updating...' : 'AI Refresh'}
            </button>
          )}

          {viewMode === 'email' ? (
            <>
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#262729] hover:bg-[#2E3033] text-[#E3E3E3] border border-[#2E3033] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                Open Mail
              </a>
              <button
                type="button"
                onClick={copyEmail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-colors cursor-pointer"
              >
                {copied === 'email' ? (
                  <FigmaIcon name="check" className="w-3.5 h-3.5" />
                ) : (
                  <FigmaIcon name="copy" className="w-3.5 h-3.5" />
                )}
                {copied === 'email' ? 'Copied' : 'Copy Email'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={copyMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#262729] hover:bg-[#2E3033] text-[#E3E3E3] border border-[#2E3033] transition-colors cursor-pointer"
            >
              {copied === 'md' ? (
                <FigmaIcon name="check" className="w-3.5 h-3.5 text-[#10A37F]" />
              ) : (
                <FigmaIcon name="copy" className="w-3.5 h-3.5" />
              )}
              {copied === 'md' ? 'Copied' : 'Copy Markdown'}
            </button>
          )}
        </div>
      </div>

      {/* EMAIL FORMAT VIEW */}
      {viewMode === 'email' && (
        <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2E3033] bg-[#161719] flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[#E3E3E3] truncate">
              <span className="text-[#6E7277] mr-2">Subject:</span>
              <span className="font-medium">{emailSubject}</span>
            </div>

            {sortedQuestions.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#9AA0A6] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeQuestions}
                  onChange={(e) => setIncludeQuestions(e.target.checked)}
                  className="accent-[#E3E3E3] rounded"
                />
                Include {sortedQuestions.length} P1–P3{' '}
                {sortedQuestions.length === 1 ? 'question' : 'questions'}
              </label>
            )}
          </div>

          <pre className="p-4 text-xs leading-relaxed text-[#E3E3E3] whitespace-pre-wrap font-sans">
            {emailBody}
          </pre>

          <div className="px-4 py-2.5 border-t border-[#2E3033] bg-[#131314]/40 flex items-center justify-between text-[11px] text-[#6E7277]">
            <span>
              Edited your source request? Click <span className="text-[#E3E3E3]">AI Refresh</span>{' '}
              to update this brief.
            </span>
            <button
              type="button"
              onClick={() => setViewMode('fields')}
              className="text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
            >
              Edit fields →
            </button>
          </div>

          {sortedQuestions.length > 0 && (
            <div className="pt-3 border-t border-[#2E3033] space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-[#6E7277]">
                Aligned Client Questions (P1 · P2 · P3)
              </div>
              <div className="space-y-1.5">
                {sortedQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-start gap-2 rounded-lg bg-[#131314]/70 border border-[#2E3033] px-2.5 py-1.5 text-xs"
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                        q.priority === 'P1'
                          ? 'bg-[#F87171]/15 text-[#F87171]'
                          : q.priority === 'P2'
                            ? 'bg-[#F6AD55]/15 text-[#F6AD55]'
                            : 'bg-[#8AB4F8]/15 text-[#8AB4F8]'
                      }`}
                    >
                      {q.priority}
                    </span>
                    <span className="text-[#E3E3E3]/90 leading-snug">{q.question}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* INLINE FIELDS VIEW */}
      {viewMode === 'fields' && (
        <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-4 space-y-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-1">
              Project Title
            </label>
            <input
              type="text"
              value={brief.projectTitle}
              onChange={(e) => updateField('projectTitle', e.target.value)}
              className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-sm text-[#E3E3E3] focus:outline-none focus:border-[#44474A]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-1">
              Summary
            </label>
            <textarea
              rows={2}
              value={brief.summary}
              onChange={(e) => updateField('summary', e.target.value)}
              className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs leading-relaxed text-[#E3E3E3] focus:outline-none focus:border-[#44474A]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-2">
              Deliverables Checklist
            </label>
            <div className="space-y-1.5">
              {brief.deliverables.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleDeliverable(item.id)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#131314] border border-[#2E3033] hover:border-[#44474A] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    {item.confirmed ? (
                      <CheckSquare className="w-4 h-4 text-[#10A37F] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-[#6E7277] shrink-0" />
                    )}
                    <span className="text-xs text-[#E3E3E3]">{item.label}</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono ${
                      item.confirmed ? 'text-[#10A37F]' : 'text-[#F6AD55]'
                    }`}
                  >
                    {item.confirmed ? 'Confirmed' : 'To be confirmed'}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                value={newDeliverable}
                onChange={(e) => setNewDeliverable(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDeliverable();
                  }
                }}
                placeholder="Add deliverable..."
                className="flex-1 bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-1.5 text-xs text-[#E3E3E3] placeholder:text-[#6E7277] focus:outline-none focus:border-[#44474A]"
              />
              <button
                type="button"
                onClick={addDeliverable}
                disabled={!newDeliverable.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#262729] hover:bg-[#2E3033] disabled:opacity-40 text-[#E3E3E3] border border-[#2E3033] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-1">
                Timeline
              </label>
              <input
                type="text"
                value={brief.timeline}
                onChange={(e) => updateField('timeline', e.target.value)}
                className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#44474A]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-1">
                Budget / Tier
              </label>
              <input
                type="text"
                value={brief.budgetOrTier}
                onChange={(e) => updateField('budgetOrTier', e.target.value)}
                className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#44474A]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-1">
                Constraints, Formats & Revisions
              </label>
              <input
                type="text"
                value={brief.constraintsOrFormats}
                onChange={(e) => updateField('constraintsOrFormats', e.target.value)}
                className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#44474A]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-1">
                Sign-Off Owner
              </label>
              <input
                type="text"
                value={brief.signOffOwner}
                onChange={(e) => updateField('signOffOwner', e.target.value)}
                className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#44474A]"
              />
            </div>
          </div>

          {sortedQuestions.length > 0 && (
            <div className="pt-3 border-t border-[#2E3033] space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-[#6E7277]">
                Aligned Client Questions (P1 · P2 · P3)
              </div>
              <div className="space-y-1.5">
                {sortedQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-start gap-2 rounded-lg bg-[#131314]/70 border border-[#2E3033] px-2.5 py-1.5 text-xs"
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                        q.priority === 'P1'
                          ? 'bg-[#F87171]/15 text-[#F87171]'
                          : q.priority === 'P2'
                            ? 'bg-[#F6AD55]/15 text-[#F6AD55]'
                            : 'bg-[#8AB4F8]/15 text-[#8AB4F8]'
                      }`}
                    >
                      {q.priority}
                    </span>
                    <span className="text-[#E3E3E3]/90 leading-snug">{q.question}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
