'use client';

import { useEffect, useState } from 'react';

export interface TourStep {
  target: string;
  title: string;
  story: string;
  placement: 'right' | 'bottom' | 'left';
}

export const WORKSPACE_TOUR_STEPS: TourStep[] = [
  {
    target: 'source-pane',
    title: '1 · Paste or Upload Any Brief',
    story:
      'Drop raw WhatsApp/email inquiries or upload .docx, .pdf, .md, and .csv files. BriefReady never invents requirements—only verbatim quotes enter the brief.',
    placement: 'right',
  },
  {
    target: 'edit-button',
    title: '2 · Full Document Editor',
    story:
      'Click Edit anytime to open the full-page rich-text Document Editor with live headings outline, rulers, page-wise layout, formatting toolbar, shortcuts, and .docx/.pdf export.',
    placement: 'bottom',
  },
  {
    target: 'chat-composer',
    title: '3 · BriefReady Assistant & Context',
    story:
      'Chat directly with the BriefReady bot, ask about risks or client replies, or append follow-up details anytime—your session context stays intact.',
    placement: 'right',
  },
  {
    target: 'settings-trigger',
    title: '4 · Domain & Custom Verticals',
    story:
      'Open Settings to choose Auto-Detect (with an optional custom vertical hint), lock a preset domain, or switch AI provider failover.',
    placement: 'right',
  },
  {
    target: 'review-pane',
    title: '5 · 5-Perspective Review Board',
    story:
      'One pass spins up 4 domain specialists plus Roadblocker Radar, conditional tasks, and Email/WhatsApp client questions.',
    placement: 'left',
  },
  {
    target: 'app-drawer',
    title: '6 · Saved Sessions & History',
    story:
      'Expand the left rail to revisit Firestore-saved audits with their full chat context, start a New Audit, or adjust settings.',
    placement: 'right',
  },
];

export const ANALYSIS_TOUR_STEPS: TourStep[] = [
  {
    target: 'readiness-pill',
    title: '1 · Scope Readiness Score',
    story:
      'A deterministic 0–100% clarity gauge across all 7 dimensions (automatically excluding N/A items for retainers or hourly advisory work).',
    placement: 'bottom',
  },
  {
    target: 'roadblocker-radar',
    title: '2 · Roadblocker Radar',
    story:
      'Surfaces critical-path blockers that will stall delivery. Click any blocker to jump straight to its unblocking question.',
    placement: 'left',
  },
  {
    target: 'tab-audit',
    title: '3 · Scope Audit',
    story:
      'Inspect 7-dimension findings backed by verbatim client quotes and filter by specialist lens. Click any finding to highlight it on the left.',
    placement: 'left',
  },
  {
    target: 'tab-plan',
    title: '4 · AI Project Plan',
    story:
      'Separates Ready-to-Start tasks from [BLOCKED] tasks that stay gated until the client answers the prerequisite question.',
    placement: 'left',
  },
  {
    target: 'tab-questions',
    title: '5 · Client Questions',
    story:
      'Prioritized P1, P2, and P3 follow-up questions formatted and ready to copy for Email or Chat / WhatsApp.',
    placement: 'left',
  },
  {
    target: 'tab-brief',
    title: '6 · Editable Brief',
    story:
      'Refine project details inline and check off confirmed deliverables once client answers are locked in.',
    placement: 'left',
  },
  {
    target: 'edit-button',
    title: '7 · Full Document Editor & Suggestions',
    story:
      'Open Edit for the full-page rich-text editor—format headings, lists, colors, and indentation, insert AI suggestions from the side drawer, and export to .docx or .pdf.',
    placement: 'bottom',
  },
  {
    target: 'chat-composer',
    title: '8 · Follow-up Chat & Live Updates',
    story:
      'Append client replies, budget, or timeline updates here to re-audit and update your Readiness Score while keeping full session history.',
    placement: 'right',
  },
];

interface SpotlightTourProps {
  steps?: TourStep[];
  onStepChange?: (step: TourStep) => void;
  onFinish: () => void;
}

export function SpotlightTour({
  steps = WORKSPACE_TOUR_STEPS,
  onStepChange,
  onFinish,
}: SpotlightTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const current = steps[stepIdx] ?? steps[0];

  useEffect(() => {
    onStepChange?.(current);
  }, [current, onStepChange]);

  useEffect(() => {
    const updateRect = () => {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      if (el) {
        setRect(el.getBoundingClientRect());
      } else {
        setRect(null);
      }
    };

    updateRect();
    const retry = setTimeout(updateRect, 80);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);
    return () => {
      clearTimeout(retry);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [current.target]);

  if (!rect) return null;

  const pad = 6;
  const top = Math.max(8, rect.top - pad);
  const left = Math.max(8, rect.left - pad);
  const width = rect.width + pad * 2;
  const height = rect.height + pad * 2;

  // Position tooltip cleanly inside viewport
  const cardWidth = 300;
  let cardTop = top + height + 14;
  let cardLeft = left;

  if (current.placement === 'right') {
    cardTop = Math.min(window.innerHeight - 190, Math.max(16, top + 16));
    cardLeft = Math.min(window.innerWidth - cardWidth - 16, left + width + 14);
  } else if (current.placement === 'left') {
    cardTop = Math.min(window.innerHeight - 190, Math.max(16, top + 16));
    cardLeft = Math.max(16, left - cardWidth - 14);
  } else {
    cardTop = Math.min(window.innerHeight - 190, top + height + 12);
    cardLeft = Math.min(window.innerWidth - cardWidth - 16, Math.max(16, left));
  }

  const isLast = stepIdx === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      {/* Animated spotlight cutout */}
      <div
        className="fixed rounded-xl border border-[#E3E3E3]/60 transition-all duration-300 ease-out pointer-events-none"
        style={{
          top,
          left,
          width,
          height,
          boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.72)',
        }}
      />

      {/* Minimalistic floating story card */}
      <div
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
        className="fixed rounded-xl border border-[#3C3E42] bg-[#1E1F20] p-4 shadow-2xl transition-all duration-300 ease-out"
      >
        <div key={stepIdx} className="animate-br-step-forward">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[#E3E3E3]">{current.title}</span>
            <span className="text-[10px] font-mono text-[#6E7277]">
              {stepIdx + 1}/{steps.length}
            </span>
          </div>

          <p className="text-xs text-[#9AA0A6] leading-relaxed mb-4">{current.story}</p>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onFinish}
              className="text-xs text-[#6E7277] hover:text-[#E3E3E3] transition-colors cursor-pointer"
            >
              Skip
            </button>

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onFinish();
                } else {
                  setStepIdx((i) => i + 1);
                }
              }}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-all active:scale-[0.98] cursor-pointer"
            >
              {isLast ? 'Done' : 'Next →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
