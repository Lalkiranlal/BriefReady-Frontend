'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, FileText, Minimize2, Plus } from 'lucide-react';
import { getApiUrl } from '@/lib/api';
import { BriefReadyLoader, BriefReadyLogo, BriefReadyMark, GeminiThinkingDots } from './BriefReadyLogo';
import { FigmaIcon } from './FigmaIcon';
import { ZoomedDocumentEditor } from './editor/ZoomedDocumentEditor';
import {
  computeIndentEdit,
  computeSmartEnterEdit,
  type InlineSuggestion,
} from './editor/editorUtils';
import {
  DIMENSION_LABELS,
  getLensById,
  type ClientQuestion,
  type DynamicRoleLens,
  type PerspectiveAuditItem,
  type SessionMessage,
  type UploadedFileMeta,
  type VagueTermHighlight,
} from '@/types/brief';

interface SourceViewerProps {
  rawRequest: string;
  onChangeRequest: (val: string, sampleId?: string) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  highlightedQuote: string | null;
  vagueTerms: VagueTermHighlight[];
  auditItems: PerspectiveAuditItem[];
  questions: ClientQuestion[];
  lenses: DynamicRoleLens[];
  hasAnalysis: boolean;
  isChatting?: boolean;
  sessionMessages?: SessionMessage[];
  uploadedFiles?: UploadedFileMeta[];
  onFileUploaded?: (file: UploadedFileMeta, extractedText: string) => void;
  onRemoveUploadedFile?: (fileId: string) => void;
  onAppendContext?: (text: string) => void;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#F1F3F4]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-[#262729] text-[#E3E3E3] font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function findQuoteSpan(source: string, rawPhrase: string): { start: number; end: number } | null {
  const cleaned = rawPhrase
    .trim()
    .replace(/^[“"']+|[”"']+$/g, '')
    .replace(/^\.\.\.|\.\.\.$/g, '')
    .trim();
  if (!cleaned) return null;

  const exactIdx = source.toLowerCase().indexOf(cleaned.toLowerCase());
  if (exactIdx !== -1) {
    return { start: exactIdx, end: exactIdx + cleaned.length };
  }

  const tokens = cleaned.split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (tokens.length === 0) return null;
  const pattern = new RegExp(tokens.join('\\s+'), 'i');
  const match = pattern.exec(source);
  if (match && typeof match.index === 'number') {
    return { start: match.index, end: match.index + match[0].length };
  }

  return null;
}

export function SourceViewer({
  rawRequest,
  onChangeRequest,
  onAnalyze,
  isAnalyzing,
  highlightedQuote,
  vagueTerms,
  auditItems,
  questions,
  lenses,
  hasAnalysis,
  isChatting = false,
  sessionMessages = [],
  uploadedFiles = [],
  onFileUploaded,
  onRemoveUploadedFile,
  onAppendContext,
}: SourceViewerProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'evidence'>('edit');
  const [followUpText, setFollowUpText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'docx' | 'pdf' | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);

  const [activeTooltip, setActiveTooltip] = useState<{
    roleTitle: string;
    reason: string;
    kind?: 'vague' | 'blunder';
    x: number;
    y: number;
  } | null>(null);

  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [isEditorZoomed, setIsEditorZoomed] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const [userSelection, setUserSelection] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);

  const markRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const prevHasAnalysisRef = useRef<boolean>(hasAnalysis);
  const prevUploadingRef = useRef<boolean>(isUploading);
  const prevAnalyzingRef = useRef<boolean>(isAnalyzing);

  const followUpMessages = useMemo(
    () => sessionMessages.filter((m) => m.kind !== 'initial'),
    [sessionMessages]
  );

  const scrollToChatEnd = () => {
    const doScroll = () => {
      if (bodyRef.current) {
        bodyRef.current.scrollTo({
          top: bodyRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    };
    requestAnimationFrame(doScroll);
    setTimeout(doScroll, 120);
  };

  useEffect(() => {
    if (followUpMessages.length > 0 || isChatting) {
      scrollToChatEnd();
    }
  }, [followUpMessages.length, isChatting, viewMode]);

  useEffect(() => {
    const wasUploading = prevUploadingRef.current;
    prevUploadingRef.current = isUploading;
    const wasAnalyzing = prevAnalyzingRef.current;
    prevAnalyzingRef.current = isAnalyzing;

    if ((wasUploading && !isUploading) || (wasAnalyzing && !isAnalyzing)) {
      scrollToChatEnd();
    }
  }, [isUploading, isAnalyzing]);

  const handleSendFollowUp = () => {
    const trimmed = followUpText.trim();
    if (!trimmed || isAnalyzing || isChatting || !onAppendContext) return;
    onAppendContext(trimmed);
    setFollowUpText('');
  };

  useEffect(() => {
    const prev = prevHasAnalysisRef.current;
    prevHasAnalysisRef.current = hasAnalysis;

    if (hasAnalysis && !prev) {
      setViewMode('evidence');
      setResolvedIds([]);
    } else if (!hasAnalysis && prev) {
      setViewMode('edit');
      setUserSelection(null);
      setResolvedIds([]);
    }
  }, [hasAnalysis]);

  useEffect(() => {
    if (!hasAnalysis && !rawRequest) {
      setUploadedFilename(null);
      setUploadError(null);
    }
  }, [hasAnalysis, rawRequest]);

  useEffect(() => {
    if (!highlightedQuote) return;
    setUserSelection(null);
    setViewMode('evidence');
    const raf = requestAnimationFrame(() => {
      markRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => cancelAnimationFrame(raf);
  }, [highlightedQuote]);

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

      const filename = data.filename || file.name;
      const ext = filename.split('.').pop()?.toLowerCase() ?? 'txt';
      const fileMeta: UploadedFileMeta = {
        id: `file-${Date.now()}`,
        filename,
        ext,
        charCount: data.text.length,
        uploadedAt: Date.now(),
        snippet: data.text.slice(0, 220),
      };

      if (onFileUploaded) {
        onFileUploaded(fileMeta, data.text);
      } else {
        onChangeRequest(data.text, undefined);
      }
      setUploadedFilename(filename);
      setViewMode('edit');
    } catch {
      setUploadError('Upload failed while contacting /api/parse-document.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleExport = async (format: 'docx' | 'pdf') => {
    if (!rawRequest.trim()) return;
    setExportingFormat(format);
    setUploadError(null);

    try {
      const baseTitle = uploadedFilename
        ? uploadedFilename.replace(/\.[^.]+$/, '') + '_Updated'
        : 'BriefReady_Updated_Brief';

      const res = await fetch(getApiUrl('/api/export-document'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: baseTitle,
          content: rawRequest,
          format,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setUploadError(err.error || `Failed to export .${format}`);
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseTitle}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setUploadError(`Export failed while contacting /api/export-document.`);
    } finally {
      setExportingFormat(null);
    }
  };

  const allSuggestions = useMemo<InlineSuggestion[]>(() => {
    if (!hasAnalysis) return [];
    const items: InlineSuggestion[] = [];

    vagueTerms.forEach((term, idx) => {
      items.push({
        id: `vague-${idx}`,
        kind: 'clarify',
        targetPhrase: term.phrase,
        insertText: `[CLARIFY: ${term.reason}]`,
      });
    });

    auditItems
      .filter((a) => a.status === 'MISSING')
      .slice(0, 4)
      .forEach((m, idx) => {
        items.push({
          id: `missing-${idx}`,
          kind: 'missing',
          insertText: `- ${DIMENSION_LABELS[m.dimension]}: [TO BE CONFIRMED — ${m.finding}]`,
        });
      });

    if (items.length === 0 && questions.length > 0) {
      questions.slice(0, 3).forEach((q, idx) => {
        items.push({
          id: `q-${idx}`,
          kind: 'missing',
          insertText: `- [${q.priority}] ${q.question}`,
        });
      });
    }

    return items;
  }, [hasAnalysis, vagueTerms, auditItems, questions]);

  const pendingSuggestions = useMemo(
    () => allSuggestions.filter((s) => !resolvedIds.includes(s.id)),
    [allSuggestions, resolvedIds]
  );

  const applySuggestion = (item: InlineSuggestion) => {
    let next = rawRequest;
    if (item.kind === 'clarify' && item.targetPhrase) {
      const span = findQuoteSpan(next, item.targetPhrase);
      if (span) {
        const original = next.slice(span.start, span.end);
        next =
          next.slice(0, span.start) +
          `${original} ${item.insertText}` +
          next.slice(span.end);
      } else {
        next = `${next.trimEnd()}\n${item.insertText}`;
      }
    } else {
      const header = '--- Clarifications to Confirm ---';
      if (!next.includes(header)) {
        next = `${next.trimEnd()}\n\n${header}\n${item.insertText}`;
      } else {
        next = `${next.trimEnd()}\n${item.insertText}`;
      }
    }
    onChangeRequest(next, undefined);
    setResolvedIds((prev) => [...prev, item.id]);
  };

  const applyAllSuggestions = () => {
    let next = rawRequest;
    if (pendingSuggestions.length === 0) return;

    const missingLines: string[] = [];
    for (const item of pendingSuggestions) {
      if (item.kind === 'clarify' && item.targetPhrase) {
        const span = findQuoteSpan(next, item.targetPhrase);
        if (span) {
          const original = next.slice(span.start, span.end);
          next =
            next.slice(0, span.start) +
            `${original} ${item.insertText}` +
            next.slice(span.end);
          continue;
        }
      }
      missingLines.push(item.insertText);
    }

    if (missingLines.length > 0) {
      const header = '--- Clarifications to Confirm ---';
      if (!next.includes(header)) {
        next = `${next.trimEnd()}\n\n${header}\n${missingLines.join('\n')}`;
      } else {
        next = `${next.trimEnd()}\n${missingLines.join('\n')}`;
      }
    }

    onChangeRequest(next, undefined);
    setResolvedIds(allSuggestions.map((s) => s.id));
  };

  const handleTextMouseUp = () => {
    const sel = window.getSelection();
    const selectedText = sel?.toString().trim() ?? '';
    if (selectedText.length < 3 || !sel || sel.rangeCount === 0) {
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const maxLeft = typeof window !== 'undefined' ? window.innerWidth - 320 : rect.left;
    setUserSelection({
      text: selectedText,
      x: Math.min(maxLeft, Math.max(16, rect.left)),
      y: Math.min(
        typeof window !== 'undefined' ? window.innerHeight - 170 : rect.bottom + 8,
        rect.bottom + 8
      ),
    });
  };

  const matchingAuditForSelection = useMemo(() => {
    if (!userSelection) return null;
    const needle = userSelection.text.toLowerCase();
    return (
      auditItems.find(
        (item) =>
          item.exactQuote &&
          (item.exactQuote.toLowerCase().includes(needle) ||
            needle.includes(item.exactQuote.toLowerCase()))
      ) ?? null
    );
  }, [userSelection, auditItems]);

  const handleTextChange = (nextVal: string) => {
    setUndoStack((prev) => [...prev.slice(-29), rawRequest]);
    setRedoStack([]);
    onChangeRequest(nextVal);
    setUploadedFilename(null);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevVal = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, rawRequest]);
    onChangeRequest(prevVal);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextVal = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, rawRequest]);
    onChangeRequest(nextVal);
  };

  const handleInlineTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Tab') {
      e.preventDefault();
      const res = computeIndentEdit(
        rawRequest,
        el.selectionStart ?? 0,
        el.selectionEnd ?? 0,
        e.shiftKey ? 'outdent' : 'indent'
      );
      if (res) {
        handleTextChange(res.nextText);
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(res.selectionStart, res.selectionEnd);
        }, 0);
      }
      return;
    }
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      const res = computeSmartEnterEdit(rawRequest, el.selectionStart ?? 0, el.selectionEnd ?? 0);
      if (res) {
        e.preventDefault();
        handleTextChange(res.nextText);
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(res.selectionStart, res.selectionEnd);
        }, 0);
      }
    }
  };

  const renderEvidenceText = () => {
    if (!rawRequest.trim()) {
      return <p className="text-xs text-[#6E7277]">No client request loaded.</p>;
    }

    const targetPhrase = userSelection?.text || highlightedQuote?.trim() || null;

    if (targetPhrase) {
      const span = findQuoteSpan(rawRequest, targetPhrase);
      if (span) {
        const before = rawRequest.slice(0, span.start);
        const match = rawRequest.slice(span.start, span.end);
        const after = rawRequest.slice(span.end);
        const isUser = Boolean(userSelection?.text);
        return (
          <div className="text-sm leading-relaxed text-[#E3E3E3] whitespace-pre-wrap font-normal">
            {before}
            <mark
              ref={isUser ? undefined : markRef}
              className={
                isUser
                  ? 'bg-[#262729] text-[#E3E3E3] px-1 py-0.5 rounded border border-[#9AA0A6]'
                  : 'bg-[#E3E3E3]/20 text-[#FFFFFF] px-1 py-0.5 rounded border border-[#E3E3E3]/70 ring-1 ring-[#E3E3E3]/30'
              }
            >
              {match}
            </mark>
            {after}
          </div>
        );
      }
    }

    type Span = {
      start: number;
      end: number;
      kind: 'vague' | 'blunder';
      lensId: string;
      reason: string;
    };
    const spans: Span[] = [];

    // 1. Highlight blunders / contradictions / unclear risky phrases in red (double-confirm)
    for (const item of auditItems) {
      if (
        item.status === 'UNCLEAR' &&
        item.exactQuote &&
        item.exactQuote.trim().length <= 140
      ) {
        const span = findQuoteSpan(rawRequest, item.exactQuote);
        if (span) {
          const overlaps = spans.some((s) => !(span.end <= s.start || span.start >= s.end));
          if (!overlaps) {
            spans.push({
              start: span.start,
              end: span.end,
              kind: 'blunder',
              lensId: item.lensId,
              reason: item.roadblockImpact || item.finding,
            });
          }
        }
      }
    }

    // 2. Highlight vague buzzwords in amber
    for (const term of vagueTerms) {
      const span = findQuoteSpan(rawRequest, term.phrase);
      if (span) {
        const overlaps = spans.some((s) => !(span.end <= s.start || span.start >= s.end));
        if (!overlaps) {
          spans.push({
            start: span.start,
            end: span.end,
            kind: 'vague',
            lensId: term.lensId,
            reason: term.reason,
          });
        }
      }
    }

    if (spans.length === 0) {
      return (
        <div className="text-sm leading-relaxed text-[#E3E3E3] whitespace-pre-wrap">
          {rawRequest}
        </div>
      );
    }

    spans.sort((a, b) => a.start - b.start);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    spans.forEach((span, i) => {
      if (span.start > cursor) {
        nodes.push(rawRequest.slice(cursor, span.start));
      }
      const lens = getLensById(lenses, span.lensId);
      const isBlunder = span.kind === 'blunder';
      nodes.push(
        <span
          key={`${span.start}-${i}`}
          onMouseEnter={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const cardRect = cardRef.current?.getBoundingClientRect();
            const tooltipWidth = 288;
            const estimatedHeight = 92;
            const minLeft = cardRect ? cardRect.left + 12 : 16;
            const maxLeft = cardRect
              ? cardRect.right - tooltipWidth - 12
              : typeof window !== 'undefined'
                ? window.innerWidth - tooltipWidth - 16
                : r.left;
            const fitsBelow =
              typeof window === 'undefined' || r.bottom + 6 + estimatedHeight <= window.innerHeight - 12;
            const y = fitsBelow ? r.bottom + 6 : Math.max(12, r.top - estimatedHeight - 6);
            setActiveTooltip({
              roleTitle: isBlunder
                ? `Blunder · Double Confirm (${lens.shortTitle})`
                : lens.roleTitle,
              reason: span.reason,
              kind: span.kind,
              x: Math.max(minLeft, Math.min(maxLeft, r.left)),
              y,
            });
          }}
          onMouseLeave={() => setActiveTooltip(null)}
          className={
            isBlunder
              ? 'bg-[#F87171]/15 text-[#F87171] border-b border-dashed border-[#F87171]/70 px-0.5 rounded-sm cursor-help'
              : 'bg-[#F6AD55]/15 text-[#F6AD55] border-b border-dashed border-[#F6AD55]/60 px-0.5 rounded-sm cursor-help'
          }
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
      ref={cardRef}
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
        accept=".docx,.pdf,.md,.markdown,.txt,.csv"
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

          {hasAnalysis ? (
            <div className="flex items-center rounded-lg bg-[#131314] p-0.5 border border-[#2E3033]">
              <button
                type="button"
                onClick={() => {
                  setViewMode('evidence');
                  setUserSelection(null);
                }}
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
                data-tour="edit-button"
                onClick={() => {
                  setViewMode('edit');
                  setUserSelection(null);
                  setIsEditorZoomed(true);
                }}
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
          ) : (
            <button
              type="button"
              data-tour="edit-button"
              onClick={() => {
                setViewMode('edit');
                setUserSelection(null);
                setIsEditorZoomed(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#262729] hover:bg-[#2E3033] text-[#E3E3E3] border border-[#2E3033] transition-colors whitespace-nowrap"
            >
              <FigmaIcon name="edit" className="w-3.5 h-3.5" />
              Edit
            </button>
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
        ref={bodyRef}
        onScroll={() => {
          setActiveTooltip(null);
          setUserSelection(null);
        }}
        onMouseUp={() => {
          if (viewMode === 'evidence') {
            handleTextMouseUp();
          }
        }}
        className="flex-1 p-4 overflow-y-auto min-h-[240px]"
      >
        {isUploading ? (
          <BriefReadyLoader
            label="Parsing document..."
            thinkingSteps={[
              'Reading uploaded document...',
              'Extracting text & formatting...',
              'Preparing brief for Virtual Review...',
            ]}
          />
        ) : viewMode === 'edit' ? (
          isEditorZoomed ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#2E3033] bg-[#161719]/50 p-6 text-center">
              <p className="text-xs text-[#9AA0A6]">
                Editing in zoomed Document Editor mode.
              </p>
              <button
                type="button"
                onClick={() => setIsEditorZoomed(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#262729] hover:bg-[#2E3033] text-xs text-[#E3E3E3] border border-[#3C3E42] transition-colors"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Return to Split View
              </button>
            </div>
          ) : (
            <textarea
              ref={editorRef}
              value={rawRequest}
              onChange={(e) => handleTextChange(e.target.value)}
              onKeyDown={handleInlineTextareaKeyDown}
              style={{ tabSize: 4 }}
              placeholder="Paste any freelance inquiry (dev, video, design, copywriting, events) — or drop a .docx, .pdf, .md, or .csv file..."
              className="w-full h-full min-h-[260px] bg-transparent text-sm leading-relaxed text-[#E3E3E3] placeholder:text-[#6E7277] whitespace-pre-wrap resize-none focus:outline-none"
            />
          )
        ) : (
          <div className="space-y-3">
            {renderEvidenceText()}
            <p className="text-[11px] text-[#6E7277] pt-3 border-t border-[#2E3033]">
              Hover <span className="text-[#F6AD55]">amber</span> for vague terms or{' '}
              <span className="text-[#F87171]">red</span> for blunders to double-confirm.
            </p>
          </div>
        )}

        {/* Session Chat & Bot Thread */}
        {(followUpMessages.length > 0 || isChatting) && (
          <div className="mt-5 pt-4 border-t border-[#2E3033] space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#9AA0A6]">
                <BriefReadyLogo className="h-4 w-auto" />
                <span>Chat</span>
              </div>
              <span className="text-[10px] font-mono text-[#6E7277]">
                {followUpMessages.length} msg{followUpMessages.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="space-y-3">
              {followUpMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start items-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div
                      className="w-6 h-6 rounded-full bg-[#161719] border border-[#3C3E42] flex items-center justify-center shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      <BriefReadyMark className="w-4 h-4" />
                    </div>
                  )}

                  {msg.role === 'user' ? (
                    <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[#2B2C2F] border border-[#3C3E42]/60 px-3.5 py-2 text-xs leading-relaxed text-[#E3E3E3]">
                      <p className="whitespace-pre-wrap">{renderInlineMarkdown(msg.content)}</p>
                    </div>
                  ) : (
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-[#161719] border border-[#2E3033] px-3.5 py-2.5 text-xs leading-relaxed text-[#E3E3E3]/95">
                      <p className="whitespace-pre-wrap">{renderInlineMarkdown(msg.content)}</p>
                    </div>
                  )}
                </div>
              ))}
              {isChatting && (
                <div className="flex items-start gap-2.5 justify-start">
                  <div
                    className="w-6 h-6 rounded-full bg-[#161719] border border-[#3C3E42] flex items-center justify-center shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    <BriefReadyMark className="w-4 h-4" />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm bg-[#161719] border border-[#2E3033] px-3.5 py-2.5">
                    <GeminiThinkingDots size="sm" />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Minimal Chat Composer */}
      <div data-tour="chat-composer" className="px-3 pb-3 pt-1">
        <div className="rounded-3xl bg-[#262729] border border-[#36383B] px-3.5 py-2.5 focus-within:border-[#52555A] transition-colors">
          {(uploadedFiles.length > 0 || uploadedFilename) && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {uploadedFiles.length > 0 ? (
                uploadedFiles.map((f) => (
                  <span
                    key={f.id}
                    title={`${f.filename} (${f.charCount} chars)`}
                    className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-full bg-[#1B1C1E] border border-[#36383B] text-[11px] text-[#E3E3E3]"
                  >
                    <FileText className="w-3 h-3 text-[#8AB4F8] shrink-0" />
                    <span className="truncate font-mono max-w-[200px]">{f.filename}</span>
                    {onRemoveUploadedFile && (
                      <button
                        type="button"
                        onClick={() => onRemoveUploadedFile(f.id)}
                        className="text-[#6E7277] hover:text-[#E3E3E3] ml-0.5 leading-none"
                        aria-label={`Remove ${f.filename}`}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))
              ) : (
                <span className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-full bg-[#1B1C1E] border border-[#36383B] text-[11px] text-[#E3E3E3]">
                  <FileText className="w-3 h-3 text-[#8AB4F8] shrink-0" />
                  <span className="truncate font-mono max-w-[220px]">{uploadedFilename}</span>
                  <button
                    type="button"
                    onClick={() => setUploadedFilename(null)}
                    className="text-[#6E7277] hover:text-[#E3E3E3] ml-0.5 leading-none"
                    aria-label="Dismiss filename"
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          )}
          <textarea
            rows={1}
            value={followUpText}
            disabled={isAnalyzing || isChatting}
            onChange={(e) => setFollowUpText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendFollowUp();
              }
            }}
            placeholder={
              hasAnalysis
                ? 'Message BriefReady or add client updates...'
                : 'Message BriefReady...'
            }
            className="w-full bg-transparent px-0.5 py-0.5 text-xs leading-relaxed text-[#E3E3E3] placeholder:text-[#8E9196] resize-none focus:outline-none disabled:opacity-50 max-h-28 overflow-y-auto"
          />
          <div className="flex items-center justify-between gap-2 pt-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || isAnalyzing}
                title="Attach .docx, .pdf, .md, or .csv"
                aria-label="Attach file"
                className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[#9AA0A6] hover:text-[#E3E3E3] hover:bg-[#343639] transition-colors disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
              {(!hasAnalysis || viewMode === 'edit') && rawRequest.trim() && (
                <button
                  type="button"
                  onClick={onAnalyze}
                  disabled={isAnalyzing}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
                    !hasAnalysis
                      ? 'bg-[#E3E3E3] hover:bg-white text-[#131314]'
                      : 'bg-[#343639] hover:bg-[#424549] text-[#E3E3E3]'
                  }`}
                >
                  <FigmaIcon name="star" className="w-3 h-3" />
                  {isAnalyzing ? 'Auditing...' : hasAnalysis ? 'Re-run' : 'Run Review'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSendFollowUp}
              disabled={isAnalyzing || isChatting || !followUpText.trim() || !onAppendContext}
              aria-label="Send message"
              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#E3E3E3] hover:bg-white disabled:bg-[#3A3C3F] disabled:text-[#6E7277] disabled:cursor-not-allowed text-[#131314] transition-colors shrink-0"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Hover tooltip for vague terms (portaled to body so ancestor transforms never offset fixed coords) */}
      {typeof document !== 'undefined' &&
        activeTooltip &&
        !userSelection &&
        createPortal(
          <div
            role="tooltip"
            style={{ top: activeTooltip.y, left: activeTooltip.x }}
            className="fixed z-50 w-72 rounded-xl border border-[#44474A] bg-[#262729] p-3 shadow-2xl pointer-events-none"
          >
            <div
              className={`text-[11px] font-semibold uppercase tracking-wider mb-1 ${
                activeTooltip.kind === 'blunder' ? 'text-[#F87171]' : 'text-[#F6AD55]'
              }`}
            >
              {activeTooltip.roleTitle}
            </div>
            <div className="text-xs text-[#E3E3E3] leading-relaxed">{activeTooltip.reason}</div>
          </div>,
          document.body
        )}

      {/* Floating Inspector for user-highlighted section */}
      {typeof document !== 'undefined' &&
        userSelection &&
        createPortal(
          <div
            style={{ top: userSelection.y, left: userSelection.x }}
            className="fixed z-50 w-76 rounded-xl border border-[#3C3E42] border-t-2 border-t-[#9AA0A6] bg-[#161719]/95 backdrop-blur-md p-3.5 shadow-2xl animate-br-fade-in"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#9AA0A6]">
                Highlighted Section
              </span>
              <button
                type="button"
                onClick={() => setUserSelection(null)}
                className="text-[#6E7277] hover:text-[#E3E3E3]"
                aria-label="Clear highlight"
              >
                <FigmaIcon name="close" className="w-3 h-3" />
              </button>
            </div>

            <p className="text-xs font-mono text-[#E3E3E3] line-clamp-2 mb-2 bg-[#1E1F20] px-2 py-1 rounded border border-[#2E3033]">
              &ldquo;{userSelection.text}&rdquo;
            </p>

            {matchingAuditForSelection ? (
              <div className="text-[11px] text-[#9AA0A6] mb-2.5 leading-snug">
                <span className="text-[#E3E3E3] font-medium">
                  {DIMENSION_LABELS[matchingAuditForSelection.dimension]}:{' '}
                </span>
                {matchingAuditForSelection.finding}
              </div>
            ) : (
              <div className="text-[11px] text-[#6E7277] mb-2.5">
                No direct audit citation matched this exact span.
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2E3033]">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(userSelection.text);
                  setUserSelection(null);
                }}
                className="text-[11px] text-[#9AA0A6] hover:text-[#E3E3E3]"
              >
                Copy quote
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('edit');
                  setUserSelection(null);
                  setIsEditorZoomed(true);
                }}
                className="text-[11px] font-medium text-[#E3E3E3] hover:text-white"
              >
                Insert in Edit →
              </button>
            </div>
          </div>,
          document.body
        )}

      <ZoomedDocumentEditor
        isOpen={isEditorZoomed && viewMode === 'edit'}
        onClose={() => setIsEditorZoomed(false)}
        rawRequest={rawRequest}
        documentTitle={uploadedFilename || 'Client Brief Document'}
        onTextChange={handleTextChange}
        undoStack={undoStack}
        redoStack={redoStack}
        onUndo={handleUndo}
        onRedo={handleRedo}
        pendingSuggestions={pendingSuggestions}
        onApplySuggestion={applySuggestion}
        onDismissSuggestion={(id) => setResolvedIds((prev) => [...prev, id])}
        onApplyAllSuggestions={applyAllSuggestions}
        exportingFormat={exportingFormat}
        onExport={(fmt) => void handleExport(fmt)}
      />
    </div>
  );
}
