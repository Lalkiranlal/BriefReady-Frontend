'use client';

import { CheckSquare, Square } from 'lucide-react';
import { useState } from 'react';
import { FigmaIcon } from './FigmaIcon';
import type { EditableBrief } from '@/types/brief';

interface EditableBriefTabProps {
  brief: EditableBrief;
  onChangeBrief: (updated: EditableBrief) => void;
}

export function EditableBriefTab({ brief, onChangeBrief }: EditableBriefTabProps) {
  const [copied, setCopied] = useState(false);

  const toggleDeliverable = (id: string) => {
    onChangeBrief({
      ...brief,
      deliverables: brief.deliverables.map((d) =>
        d.id === id ? { ...d, confirmed: !d.confirmed } : d
      ),
    });
  };

  const updateField = (key: keyof Omit<EditableBrief, 'deliverables'>, value: string) => {
    onChangeBrief({ ...brief, [key]: value });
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
    ].join('\n');

    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#9AA0A6]">
          Edit any field inline. Unverified items remain locked as{' '}
          <span className="text-[#F6AD55] font-mono">To be confirmed</span>.
        </p>
        <button
          type="button"
          onClick={copyMarkdown}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#262729] hover:bg-[#2E3033] text-[#E3E3E3] border border-[#2E3033] transition-colors"
        >
          {copied ? <FigmaIcon name="check" className="w-3.5 h-3.5 text-[#10A37F]" /> : <FigmaIcon name="copy" className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy Markdown'}
        </button>
      </div>

      <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-4 space-y-4">
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-[#6E7277] mb-1">
            Project Title
          </label>
          <input
            type="text"
            value={brief.projectTitle}
            onChange={(e) => updateField('projectTitle', e.target.value)}
            className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-sm text-[#E3E3E3] focus:outline-none focus:border-[#8AB4F8]"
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
            className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs leading-relaxed text-[#E3E3E3] focus:outline-none focus:border-[#8AB4F8]"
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
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#131314] border border-[#2E3033] hover:border-[#44474A] text-left transition-colors"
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
              className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#8AB4F8]"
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
              className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#8AB4F8]"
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
              className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#8AB4F8]"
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
              className="w-full bg-[#131314] border border-[#2E3033] rounded-lg px-3 py-2 text-xs text-[#E3E3E3] focus:outline-none focus:border-[#8AB4F8]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
