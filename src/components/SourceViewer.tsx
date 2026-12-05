'use client';

import { useEffect, useRef, useState } from 'react';
import { getApiUrl } from '@/lib/api';
import { FigmaIcon } from './FigmaIcon';
import { getLensById, type DynamicRoleLens, type VagueTermHighlight } from '@/types/brief';

interface SourceViewerProps {
  rawRequest: string;
  onChangeRequest: (val: string, sampleId?: string) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  highlightedQuote: string | null;
  vagueTerms: VagueTermHighlight[];
  lenses: DynamicRoleLens[];
  hasAnalysis: boolean;
}

export function SourceViewer({
  rawRequest,
  onChangeRequest,
  onAnalyze,
  isAnalyzing,
  highlightedQuote,
  vagueTerms,
  lenses,
  hasAnalysis,
}: SourceViewerProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'evidence'>('edit');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState<{
    roleTitle: string;
    reason: string;
    x: number;
    y: number;
  } | null>(null);

  const markRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (hasAnalysis) {
      setViewMode('evidence');
    } else {
      setViewMode('edit');
      if (!rawRequest) {
        setUploadedFilename(null);
        setUploadError(null);
      }
    }
  }, [hasAnalysis, rawRequest]);

  useEffect(() => {
    if (highlightedQuote && viewMode !== 'evidence') {
      setViewMode('evidence');
    }
    if (highlightedQuote && markRef.current) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedQuote, viewMode]);

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(getApiUrl('/api/parse-document'), {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as {
        filename?: string;
        text?: string;
        error?: string;
      };

      if (!res.ok || !data.text) {
        setUploadError(data.error || 'Could not extract text from file.');
        return;
      }

      onChangeRequest(data.text, undefined);
      setUploadedFilename(data.filename || file.name);
      setViewMode('edit');
    } catch {
      setUploadError('Upload failed while contacting /api/parse-document.');
    } finally {
      setIsUploading(false);
    }
  };

  const renderEvidenceText = () => {
    if (!rawRequest.trim()) {
      return <p className="text-xs text-[#6E7277]">No client request loaded.</p>;
    }

    const targetPhrase = highlightedQuote?.trim() || null;

    if (targetPhrase) {
      const idx = rawRequest.toLowerCase().indexOf(targetPhrase.toLowerCase());
      if (idx !== -1) {
        const before = rawRequest.slice(0, idx);
        const match = rawRequest.slice(idx, idx + targetPhrase.length);
        const after = rawRequest.slice(idx + targetPhrase.length);
        return (
          <div className="text-sm leading-relaxed text-[#E3E3E3] whitespace-pre-wrap font-normal">
            {before}
            <mark
              ref={markRef}
              className="bg-[#8AB4F8]/25 text-[#E3E3E3] px-1 py-0.5 rounded border border-[#8AB4F8]/50"
            >
              {match}
            </mark>
            {after}
          </div>
        );
      }
    }

    if (vagueTerms.length === 0) {
      return (
        <div className="text-sm leading-relaxed text-[#E3E3E3] whitespace-pre-wrap">
          {rawRequest}
        </div>
      );
    }

    type Span = { start: number; end: number; term: VagueTermHighlight };
    const spans: Span[] = [];
    const lower = rawRequest.toLowerCase();

    for (const term of vagueTerms) {
      const idx = lower.indexOf(term.phrase.toLowerCase());
      if (idx !== -1) {
        const overlaps = spans.some(
          (s) => !(idx + term.phrase.length <= s.start || idx >= s.end)
        );
        if (!overlaps) {
          spans.push({ start: idx, end: idx + term.phrase.length, term });
        }
      }
    }

    spans.sort((a, b) => a.start - b.start);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    spans.forEach((span, i) => {
      if (span.start > cursor) {
        nodes.push(rawRequest.slice(cursor, span.start));
      }
      const lens = getLensById(lenses, span.term.lensId);
      nodes.push(
        <span
          key={`${span.start}-${i}`}
          onMouseEnter={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const maxLeft = typeof window !== 'undefined' ? window.innerWidth - 304 : r.left;
            setActiveTooltip({
              roleTitle: lens.roleTitle,
              reason: span.term.reason,
              x: Math.min(maxLeft, Math.max(16, r.left)),
              y: r.bottom + 6,
            });
          }}
          onMouseLeave={() => setActiveTooltip(null)}
          className="bg-[#F6AD55]/15 text-[#F6AD55] border-b border-dashed border-[#F6AD55]/60 px-0.5 rounded-sm cursor-help"
        >
          {rawRequest.slice(span.start, span.end)}
        </span>
      );
      cursor = span.end;
    });
    if (cursor < rawRequest.length) {
      nodes.push(rawRequest.slice(cursor));
    }

    return (
      <div className="text-sm leading-relaxed text-[#E3E3E3] whitespace-pre-wrap">{nodes}</div>
    );
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) {
          void handleFileUpload(dropped);
        }
      }}
      className={`flex flex-col h-full rounded-xl border transition-colors bg-[#1E1F20] overflow-hidden ${
        isDragging ? 'border-[#E3E3E3]' : 'border-[#2E3033]'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,.pdf,.md,.markdown,.txt"
        className="hidden"
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected) {
            void handleFileUpload(selected);
          }
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div className="px-4 py-3 border-b border-[#2E3033] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <FigmaIcon name="file" className="w-4 h-4 text-[#9AA0A6]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#E3E3E3] whitespace-nowrap">
            Client Request
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#262729] hover:bg-[#2E3033] disabled:opacity-50 text-[#E3E3E3] border border-[#2E3033] transition-colors whitespace-nowrap"
            title="Upload .docx, .pdf, or .md file"
          >
            <FigmaIcon name="file" className="w-3.5 h-3.5" />
            <span>{isUploading ? 'Parsing...' : 'Upload'}</span>
          </button>

          {hasAnalysis && (
            <div className="flex items-center rounded-lg bg-[#131314] p-0.5 border border-[#2E3033]">
              <button
                type="button"
                onClick={() => setViewMode('evidence')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors whitespace-nowrap ${
                  viewMode === 'evidence'
                    ? 'bg-[#262729] text-[#E3E3E3]'
                    : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                }`}
              >
                <FigmaIcon name="eye" className="w-3.5 h-3.5" />
                Evidence
              </button>
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors whitespace-nowrap ${
                  viewMode === 'edit'
                    ? 'bg-[#262729] text-[#E3E3E3]'
                    : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                }`}
              >
                <FigmaIcon name="edit" className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
          )}
        </div>
      </div>

      {uploadError && (
        <div className="px-4 py-2 border-b border-[#F87171]/30 bg-[#F87171]/10 text-xs text-[#F87171]">
          {uploadError}
        </div>
      )}

      {/* Body */}
      <div
        onScroll={() => setActiveTooltip(null)}
        className="flex-1 p-4 overflow-y-auto min-h-[240px]"
      >
        {viewMode === 'edit' ? (
          <textarea
            value={rawRequest}
            onChange={(e) => {
              onChangeRequest(e.target.value);
              setUploadedFilename(null);
            }}
            placeholder="Paste any freelance inquiry (dev, video, design, copywriting, events) — or drop a .docx, .pdf, or .md file..."
            className="w-full h-full min-h-[260px] bg-transparent text-sm leading-relaxed text-[#E3E3E3] placeholder:text-[#6E7277] resize-none focus:outline-none"
          />
        ) : (
          <div className="space-y-3">
            {renderEvidenceText()}
            {vagueTerms.length > 0 && (
              <p className="text-[11px] text-[#6E7277] pt-3 border-t border-[#2E3033]">
                Amber underlined phrases are vague terms. Hover to inspect risk or click an audit item to highlight its exact quote.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="px-4 py-3 border-t border-[#2E3033] bg-[#131314]/40 flex items-center justify-between gap-3">
        <span className="text-[11px] text-[#6E7277] truncate">
          {uploadedFilename ? (
            <span className="font-mono text-[#9AA0A6]">{uploadedFilename}</span>
          ) : (
            'Zero-Assumption · .docx / .pdf / .md'
          )}
        </span>
        <button
          type="button"
          onClick={onAnalyze}
          disabled={isAnalyzing || !rawRequest.trim()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#E3E3E3] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed text-[#131314] transition-colors whitespace-nowrap"
        >
          <FigmaIcon name="star" className="w-3.5 h-3.5" />
          {isAnalyzing ? 'Auditing...' : 'Run Virtual Review'}
        </button>
      </div>

      {activeTooltip && (
        <div
          role="tooltip"
          style={{ top: activeTooltip.y, left: activeTooltip.x }}
          className="fixed z-50 w-72 rounded-xl border border-[#44474A] bg-[#262729] p-3 shadow-2xl pointer-events-none"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#F6AD55] mb-1">
            {activeTooltip.roleTitle}
          </div>
          <div className="text-xs text-[#E3E3E3] leading-relaxed">{activeTooltip.reason}</div>
        </div>
      )}
    </div>
  );
}
