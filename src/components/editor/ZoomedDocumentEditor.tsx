'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Baseline,
  Bold,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  FileText,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minimize2,
  Minus,
  Moon,
  PanelLeft,
  Plus,
  Printer,
  Redo2,
  RemoveFormatting,
  Search,
  Sparkles,
  Strikethrough,
  Sun,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import {
  editorHtmlToMarkdown,
  markdownToEditorHtml,
  parseDocumentHeadings,
  type InlineSuggestion,
} from './editorUtils';

interface ZoomedDocumentEditorProps {
  isOpen: boolean;
  onClose: () => void;
  rawRequest: string;
  documentTitle: string;
  onTextChange: (nextVal: string) => void;
  undoStack: string[];
  redoStack: string[];
  onUndo: () => void;
  onRedo: () => void;
  pendingSuggestions: InlineSuggestion[];
  onApplySuggestion: (item: InlineSuggestion) => void;
  onDismissSuggestion: (id: string) => void;
  onApplyAllSuggestions: () => void;
  exportingFormat: 'docx' | 'pdf' | null;
  onExport: (format: 'docx' | 'pdf') => void;
}

const TEXT_COLORS = ['#1F2937', '#1A73E8', '#D93025', '#188038', '#E37400', '#9334E6', '#6B7280'];
const HIGHLIGHT_COLORS = ['transparent', '#FEF08A', '#BBF7D0', '#BFDBFE', '#FBCFE8', '#FED7AA'];

export function ZoomedDocumentEditor({
  isOpen,
  onClose,
  rawRequest,
  documentTitle,
  onTextChange,
  undoStack,
  redoStack,
  onUndo,
  onRedo,
  pendingSuggestions,
  onApplySuggestion,
  onDismissSuggestion,
  onApplyAllSuggestions,
  exportingFormat,
  onExport,
}: ZoomedDocumentEditorProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [editorZoom, setEditorZoom] = useState<75 | 100 | 125 | 150>(100);
  const [editorFontFamily, setEditorFontFamily] = useState<'sans' | 'serif' | 'mono'>('sans');
  const [editorFontPt, setEditorFontPt] = useState<number>(11);
  const [showOutlineSidebar, setShowOutlineSidebar] = useState(true);
  const [showSuggestionsDrawer, setShowSuggestionsDrawer] = useState(false);
  const [isLightPaper, setIsLightPaper] = useState(true);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [showColorMenu, setShowColorMenu] = useState<'text' | 'highlight' | null>(null);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [activePage, setActivePage] = useState(1);
  const [editorContentHeight, setEditorContentHeight] = useState(1056);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    insertUnorderedList: false,
    insertOrderedList: false,
    justifyLeft: true,
    justifyCenter: false,
    justifyRight: false,
    justifyFull: false,
    blockType: 'p',
  });

  const editorRef = useRef<HTMLDivElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const linkInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const lastSyncedMarkdownRef = useRef<string>('');
  const savedRangeRef = useRef<Range | null>(null);
  const pushedHistoryRef = useRef<boolean>(false);

  const handleClose = useCallback(() => {
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    if (!pushedHistoryRef.current) {
      window.history.pushState(
        { ...(window.history.state || {}), briefreadyEditorZoom: true },
        ''
      );
      pushedHistoryRef.current = true;
    }

    const onPopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        onClose();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Sync external Markdown -> live WYSIWYG HTML when opening or when external state changes
  useEffect(() => {
    if (!isOpen || !editorRef.current) return;
    if (rawRequest !== lastSyncedMarkdownRef.current || !editorRef.current.innerHTML) {
      editorRef.current.innerHTML = markdownToEditorHtml(rawRequest);
      lastSyncedMarkdownRef.current = rawRequest;
    }
  }, [isOpen, rawRequest]);

  // Measure live page height for pagination guides
  const measureHeight = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    setEditorContentHeight(Math.max(1056, el.scrollHeight + 144));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(measureHeight);
    return () => cancelAnimationFrame(raf);
  }, [isOpen, rawRequest, editorZoom, editorFontPt, editorFontFamily, measureHeight]);

  useEffect(() => {
    if (!isOpen) return;
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showLinkInput) {
          setShowLinkInput(false);
        } else if (showColorMenu) {
          setShowColorMenu(null);
        } else if (showFindReplace) {
          setShowFindReplace(false);
        } else if (showSuggestionsDrawer) {
          setShowSuggestionsDrawer(false);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [isOpen, showFindReplace, showSuggestionsDrawer, showLinkInput, showColorMenu, handleClose]);

  const zoomFactor = editorZoom / 100;
  const pageWidthPx = Math.round(816 * zoomFactor);
  const pageHeightPx = Math.round(1056 * zoomFactor);
  const pagePadXPx = Math.round(72 * zoomFactor);
  const pagePadYPx = Math.round(72 * zoomFactor);

  const wordCount = useMemo(() => {
    const trimmed = rawRequest.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [rawRequest]);

  const documentHeadings = useMemo(() => parseDocumentHeadings(rawRequest), [rawRequest]);
  const totalPages = Math.max(1, Math.ceil(editorContentHeight / pageHeightPx));

  useEffect(() => {
    setActivePage((p) => Math.min(p, totalPages));
  }, [totalPages]);

  const syncDomToMarkdown = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const nextMd = editorHtmlToMarkdown(el);
    lastSyncedMarkdownRef.current = nextMd;
    onTextChange(nextMd);
    requestAnimationFrame(measureHeight);
  }, [onTextChange, measureHeight]);

  const refreshActiveFormats = useCallback(() => {
    if (typeof document === 'undefined' || !editorRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    if (!editorRef.current.contains(sel.anchorNode)) return;

    const rawBlock = (document.queryCommandValue('formatBlock') || 'p')
      .toLowerCase()
      .replace(/[<>]/g, '');
    const blockType = ['p', 'h1', 'h2', 'h3', 'blockquote'].includes(rawBlock) ? rawBlock : 'p';

    setActiveFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      strikeThrough: document.queryCommandState('strikeThrough'),
      insertUnorderedList: document.queryCommandState('insertUnorderedList'),
      insertOrderedList: document.queryCommandState('insertOrderedList'),
      justifyLeft: document.queryCommandState('justifyLeft'),
      justifyCenter: document.queryCommandState('justifyCenter'),
      justifyRight: document.queryCommandState('justifyRight'),
      justifyFull: document.queryCommandState('justifyFull'),
      blockType,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('selectionchange', refreshActiveFormats);
    return () => document.removeEventListener('selectionchange', refreshActiveFormats);
  }, [isOpen, refreshActiveFormats]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const runExec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    syncDomToMarkdown();
    refreshActiveFormats();
  };

  const getCurrentBlockElement = (): HTMLElement | null => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return null;
    let node: Node | null = sel.anchorNode;
    while (node && node !== root) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        if (el.parentElement === root) return el;
      }
      node = node.parentNode;
    }
    return null;
  };

  const handleIndent = (direction: 'indent' | 'outdent') => {
    const root = editorRef.current;
    if (!root) return;
    root.focus();
    const block = getCurrentBlockElement();
    if (block && (block.tagName === 'UL' || block.tagName === 'OL')) {
      document.execCommand(direction, false);
      syncDomToMarkdown();
      return;
    }
    if (block) {
      const currentSpaces = Number(block.getAttribute('data-indent') ?? '0');
      const nextSpaces =
        direction === 'indent' ? currentSpaces + 4 : Math.max(0, currentSpaces - 4);
      if (nextSpaces > 0) {
        block.setAttribute('data-indent', String(nextSpaces));
        block.style.marginLeft = `${nextSpaces * 8}px`;
      } else {
        block.removeAttribute('data-indent');
        block.style.marginLeft = '';
      }
      syncDomToMarkdown();
    }
  };

  const insertChecklistItem = () => {
    const root = editorRef.current;
    if (!root) return;
    root.focus();
    const html =
      '<div data-checklist-item="true" data-checked="false"><input type="checkbox" contenteditable="false" /><span>&nbsp;</span></div>';
    document.execCommand('insertHTML', false, html);
    syncDomToMarkdown();
  };

  const handleReplaceAll = () => {
    if (!findText) return;
    const next = rawRequest.split(findText).join(replaceText);
    if (next !== rawRequest) {
      onTextChange(next);
    }
  };

  const handlePrint = () => {
    if (typeof window === 'undefined' || !editorRef.current) return;
    const printWin = window.open('', '_blank', 'width=850,height=950');
    if (!printWin) {
      window.print();
      return;
    }
    const fontCss =
      editorFontFamily === 'serif'
        ? 'Georgia, Cambria, "Times New Roman", serif'
        : editorFontFamily === 'mono'
          ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
          : 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    printWin.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${documentTitle}</title>
  <style>
    body { margin: 48px auto; max-width: 740px; padding: 0 24px; color: #111827; font-family: ${fontCss}; font-size: ${editorFontPt}pt; line-height: 1.6; }
    h1 { font-size: 1.8em; font-weight: 700; margin: 0.7em 0 0.3em; }
    h2 { font-size: 1.4em; font-weight: 600; margin: 0.6em 0 0.25em; }
    h3 { font-size: 1.15em; font-weight: 600; margin: 0.5em 0 0.2em; }
    blockquote { border-left: 3px solid #9CA3AF; padding-left: 12px; color: #4B5563; margin: 8px 0; }
    ul, ol { padding-left: 24px; margin: 6px 0; }
    a { color: #1A73E8; text-decoration: underline; }
    [data-checklist-item] { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
  </style>
</head>
<body>${editorRef.current.innerHTML}</body>
</html>`);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 150);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const isMod = e.metaKey || e.ctrlKey;

    if (e.key === 'Tab') {
      e.preventDefault();
      handleIndent(e.shiftKey ? 'outdent' : 'indent');
      return;
    }

    if (e.key === 'Enter' && !isMod && !e.shiftKey) {
      const block = getCurrentBlockElement();
      if (block && block.getAttribute('data-checklist-item') === 'true') {
        e.preventDefault();
        const text = (block.querySelector('span')?.textContent ?? '').replace(/\u00A0/g, '').trim();
        if (!text) {
          const p = document.createElement('p');
          p.innerHTML = '<br>';
          block.replaceWith(p);
          const range = document.createRange();
          range.setStart(p, 0);
          range.collapse(true);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        } else {
          const nextItem = document.createElement('div');
          nextItem.setAttribute('data-checklist-item', 'true');
          nextItem.setAttribute('data-checked', 'false');
          nextItem.innerHTML = '<input type="checkbox" contenteditable="false" /><span></span>';
          block.after(nextItem);
          const span = nextItem.querySelector('span')!;
          const range = document.createRange();
          range.setStart(span, 0);
          range.collapse(true);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
        syncDomToMarkdown();
        return;
      }
    }

    if (!isMod) return;
    const key = e.key.toLowerCase();

    if (key === 'b') {
      e.preventDefault();
      runExec('bold');
    } else if (key === 'i') {
      e.preventDefault();
      runExec('italic');
    } else if (key === 'u') {
      e.preventDefault();
      runExec('underline');
    } else if (key === 'k') {
      e.preventDefault();
      saveSelection();
      setShowLinkInput(true);
      setTimeout(() => linkInputRef.current?.focus(), 0);
    } else if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      onUndo();
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
      e.preventDefault();
      onRedo();
    } else if (key === 'f' || key === 'h') {
      e.preventDefault();
      setShowFindReplace(true);
      setTimeout(() => findInputRef.current?.focus(), 0);
    } else if (e.key === ']') {
      e.preventDefault();
      handleIndent('indent');
    } else if (e.key === '[') {
      e.preventDefault();
      handleIndent('outdent');
    } else if (e.key === '\\') {
      e.preventDefault();
      runExec('removeFormat');
      runExec('formatBlock', 'p');
    } else if (e.shiftKey && e.key === '8') {
      e.preventDefault();
      runExec('insertUnorderedList');
    } else if (e.shiftKey && e.key === '7') {
      e.preventDefault();
      runExec('insertOrderedList');
    } else if (e.shiftKey && e.key === '9') {
      e.preventDefault();
      insertChecklistItem();
    } else if (key === 'p') {
      e.preventDefault();
      handlePrint();
    }
  };

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const plain = e.clipboardData.getData('text/plain');
    const html = e.clipboardData.getData('text/html');
    if (!html && plain && (/^#{1,3}\s+/m.test(plain) || /^[-*]\s+/m.test(plain) || /^\d+\.\s+/m.test(plain))) {
      e.preventDefault();
      document.execCommand('insertHTML', false, markdownToEditorHtml(plain));
      syncDomToMarkdown();
    }
  };

  const goToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, targetPage));
    setActivePage(clamped);
    canvasRef.current?.scrollTo({
      top: (clamped - 1) * pageHeightPx,
      behavior: 'smooth',
    });
  };

  const jumpToHeading = (headingIndex: number) => {
    const root = editorRef.current;
    if (!root) return;
    const domHeadings = root.querySelectorAll('h1, h2, h3');
    const target = domHeadings[headingIndex] as HTMLElement | undefined;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  if (!isMounted || !isOpen) return null;

  const fontClass =
    editorFontFamily === 'serif'
      ? 'font-serif'
      : editorFontFamily === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const toolBtnClass = (active = false) =>
    active
      ? isLightPaper
        ? 'p-1.5 rounded-md bg-[#D3E3FD] text-[#041E49] transition-colors cursor-pointer'
        : 'p-1.5 rounded-md bg-[#2E3033] text-white transition-colors cursor-pointer'
      : isLightPaper
        ? 'p-1.5 rounded-md hover:bg-[#DDE3EA] hover:text-[#1F1F1F] disabled:opacity-30 transition-colors cursor-pointer'
        : 'p-1.5 rounded-md hover:bg-[#262729] hover:text-[#E3E3E3] disabled:opacity-30 transition-colors cursor-pointer';

  const selectClass = isLightPaper
    ? 'px-2 py-1 rounded-md bg-transparent hover:bg-[#DDE3EA] text-[12px] text-[#1F1F1F] focus:outline-none cursor-pointer'
    : 'px-2 py-1 rounded-md bg-transparent hover:bg-[#262729] text-[12px] text-[#E3E3E3] focus:outline-none cursor-pointer';

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex flex-col transition-colors ${
        isLightPaper ? 'bg-[#F9FBFD] text-[#1F1F1F]' : 'bg-[#131314] text-[#E3E3E3]'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Document Editor"
    >
      {/* Top Document Bar */}
      <div
        className={`px-4 pt-2.5 pb-2 flex flex-wrap items-center justify-between gap-3 ${
          isLightPaper ? 'bg-[#F9FBFD]' : 'bg-[#161719]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isLightPaper ? 'bg-[#E8F0FE] text-[#1A73E8]' : 'bg-[#262729] text-[#E3E3E3]'
            }`}
          >
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-medium truncate max-w-[260px]">
                {documentTitle}
              </span>
              <span
                className={`text-[11px] font-mono hidden sm:inline ${
                  isLightPaper ? 'text-[#5F6368]' : 'text-[#6E7277]'
                }`}
              >
                {wordCount} words
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Page Navigator */}
          <div
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-mono ${
              isLightPaper
                ? 'bg-white border-[#DADCE0] text-[#3C4043]'
                : 'bg-[#1E1F20] border-[#2E3033] text-[#9AA0A6]'
            }`}
          >
            <button
              type="button"
              disabled={activePage <= 1}
              onClick={() => goToPage(activePage - 1)}
              title="Previous page"
              className="p-0.5 rounded disabled:opacity-30 hover:opacity-80 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <span className="px-1">
              Page {activePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={activePage >= totalPages}
              onClick={() => goToPage(activePage + 1)}
              title="Next page"
              className="p-0.5 rounded disabled:opacity-30 hover:opacity-80 cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Unified Suggestions Trigger */}
          {pendingSuggestions.length > 0 && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowSuggestionsDrawer((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  showSuggestionsDrawer
                    ? isLightPaper
                      ? 'bg-[#D3E3FD] border-[#1A73E8]/30 text-[#041E49]'
                      : 'bg-[#262729] border-[#5F6368] text-[#E3E3E3]'
                    : isLightPaper
                      ? 'bg-white hover:bg-[#F1F3F4] border-[#DADCE0] text-[#3C4043]'
                      : 'bg-[#1E1F20] hover:bg-[#262729] border-[#2E3033] text-[#E3E3E3]'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[#F59E0B]" />
                Suggestions ({pendingSuggestions.length})
              </button>
              <button
                type="button"
                onClick={onApplyAllSuggestions}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  isLightPaper
                    ? 'bg-[#C2E7FF] hover:bg-[#A8D8F8] text-[#001D35]'
                    : 'bg-[#E3E3E3] hover:bg-white text-[#131314]'
                }`}
              >
                Insert All ↵
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsLightPaper((v) => !v)}
            title={isLightPaper ? 'Switch to dark sheet' : 'Switch to light paper'}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border transition-colors cursor-pointer ${
              isLightPaper
                ? 'bg-white hover:bg-[#F1F3F4] text-[#3C4043] border-[#DADCE0]'
                : 'bg-[#1E1F20] hover:bg-[#262729] text-[#E3E3E3] border-[#2E3033]'
            }`}
          >
            {isLightPaper ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isLightPaper ? 'Dark' : 'Light'}</span>
          </button>

          <button
            type="button"
            disabled={exportingFormat !== null || !rawRequest.trim()}
            onClick={() => void onExport('docx')}
            className={`px-2.5 py-1 rounded-full text-[11px] border disabled:opacity-40 transition-colors cursor-pointer ${
              isLightPaper
                ? 'bg-white hover:bg-[#F1F3F4] text-[#3C4043] border-[#DADCE0]'
                : 'bg-[#1E1F20] hover:bg-[#262729] text-[#E3E3E3] border-[#2E3033]'
            }`}
          >
            {exportingFormat === 'docx' ? 'Exporting...' : '.docx'}
          </button>
          <button
            type="button"
            disabled={exportingFormat !== null || !rawRequest.trim()}
            onClick={() => void onExport('pdf')}
            className={`px-2.5 py-1 rounded-full text-[11px] border disabled:opacity-40 transition-colors cursor-pointer ${
              isLightPaper
                ? 'bg-white hover:bg-[#F1F3F4] text-[#3C4043] border-[#DADCE0]'
                : 'bg-[#1E1F20] hover:bg-[#262729] text-[#E3E3E3] border-[#2E3033]'
            }`}
          >
            {exportingFormat === 'pdf' ? 'Exporting...' : '.pdf'}
          </button>

          <button
            type="button"
            onClick={handleClose}
            title="Done editing (Esc)"
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
              isLightPaper
                ? 'bg-[#C2E7FF] hover:bg-[#A8D8F8] text-[#001D35]'
                : 'bg-[#E3E3E3] hover:bg-white text-[#131314]'
            }`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Done
          </button>
        </div>
      </div>

      {/* Pill Formatting Toolbar */}
      <div className={`px-4 pb-2 ${isLightPaper ? 'bg-[#F9FBFD]' : 'bg-[#161719]'}`}>
        <div
          className={`px-3 py-1 rounded-full flex flex-wrap items-center gap-0.5 relative ${
            isLightPaper
              ? 'bg-[#EDF2FA] text-[#444746]'
              : 'bg-[#1E1F20] border border-[#2E3033] text-[#9AA0A6]'
          }`}
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setShowFindReplace((v) => !v);
              setTimeout(() => findInputRef.current?.focus(), 0);
            }}
            title="Find & Replace (Cmd/Ctrl+F)"
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] mr-1 transition-colors cursor-pointer ${
              isLightPaper
                ? 'bg-white hover:bg-[#F8FAFD] text-[#444746] shadow-2xs'
                : 'bg-[#262729] hover:bg-[#2E3033] text-[#E3E3E3]'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Menus</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onUndo}
            disabled={undoStack.length === 0}
            title="Undo (Cmd/Ctrl+Z)"
            className={toolBtnClass()}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRedo}
            disabled={redoStack.length === 0}
            title="Redo (Cmd/Ctrl+Shift+Z)"
            className={toolBtnClass()}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handlePrint}
            title="Print (Cmd/Ctrl+P)"
            className={toolBtnClass()}
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          <span className={`h-4 w-px mx-1 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#2E3033]'}`} />

          <select
            aria-label="Zoom level"
            value={editorZoom}
            onChange={(e) => setEditorZoom(Number(e.target.value) as 75 | 100 | 125 | 150)}
            className={selectClass}
          >
            <option value={75}>75%</option>
            <option value={100}>100%</option>
            <option value={125}>125%</option>
            <option value={150}>150%</option>
          </select>

          <span className={`h-4 w-px mx-1 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#2E3033]'}`} />

          <select
            aria-label="Block style"
            value={activeFormats.blockType}
            onChange={(e) => {
              const val = e.target.value;
              if (val) runExec('formatBlock', val);
            }}
            className={selectClass}
          >
            <option value="p">Normal text</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="blockquote">Quote</option>
          </select>

          <span className={`h-4 w-px mx-1 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#2E3033]'}`} />

          <select
            aria-label="Font family"
            value={editorFontFamily}
            onChange={(e) => setEditorFontFamily(e.target.value as 'sans' | 'serif' | 'mono')}
            className={selectClass}
          >
            <option value="sans">Arial / Sans</option>
            <option value="serif">Georgia / Serif</option>
            <option value="mono">Monospace</option>
          </select>

          <span className={`h-4 w-px mx-1 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#2E3033]'}`} />

          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setEditorFontPt((s) => Math.max(8, s - 1))}
              title="Decrease font size"
              className={toolBtnClass()}
            >
              <Minus className="w-3 h-3" />
            </button>
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-mono min-w-[28px] text-center ${
                isLightPaper
                  ? 'border-[#747775]/40 bg-white text-[#1F1F1F]'
                  : 'border-[#3C3E42] bg-[#161719] text-[#E3E3E3]'
              }`}
            >
              {editorFontPt}
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setEditorFontPt((s) => Math.min(24, s + 1))}
              title="Increase font size"
              className={toolBtnClass()}
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <span className={`h-4 w-px mx-1 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#2E3033]'}`} />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('bold')}
            title="Bold (Cmd/Ctrl+B)"
            className={toolBtnClass(activeFormats.bold)}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('italic')}
            title="Italic (Cmd/Ctrl+I)"
            className={toolBtnClass(activeFormats.italic)}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('underline')}
            title="Underline (Cmd/Ctrl+U)"
            className={toolBtnClass(activeFormats.underline)}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('strikeThrough')}
            title="Strikethrough"
            className={toolBtnClass(activeFormats.strikeThrough)}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>

          {/* Text Color */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowColorMenu((m) => (m === 'text' ? null : 'text'))}
              title="Text color"
              className={toolBtnClass(showColorMenu === 'text')}
            >
              <Baseline className="w-3.5 h-3.5" />
            </button>
            {showColorMenu === 'text' && (
              <div
                className={`absolute top-full left-0 mt-1 p-1.5 rounded-lg border shadow-lg flex items-center gap-1 z-30 ${
                  isLightPaper ? 'bg-white border-[#DADCE0]' : 'bg-[#262729] border-[#3C3E42]'
                }`}
              >
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      runExec('foreColor', c);
                      setShowColorMenu(null);
                    }}
                    style={{ backgroundColor: c }}
                    className="w-4 h-4 rounded-full border border-black/15 cursor-pointer"
                    title={c}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Highlight Color */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowColorMenu((m) => (m === 'highlight' ? null : 'highlight'))}
              title="Highlight color"
              className={toolBtnClass(showColorMenu === 'highlight')}
            >
              <Highlighter className="w-3.5 h-3.5" />
            </button>
            {showColorMenu === 'highlight' && (
              <div
                className={`absolute top-full left-0 mt-1 p-1.5 rounded-lg border shadow-lg flex items-center gap-1 z-30 ${
                  isLightPaper ? 'bg-white border-[#DADCE0]' : 'bg-[#262729] border-[#3C3E42]'
                }`}
              >
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      runExec('hiliteColor', c);
                      setShowColorMenu(null);
                    }}
                    style={{ backgroundColor: c === 'transparent' ? '#FFFFFF' : c }}
                    className="w-4 h-4 rounded-full border border-black/20 cursor-pointer"
                    title={c === 'transparent' ? 'None' : c}
                  />
                ))}
              </div>
            )}
          </div>

          <span className={`h-4 w-px mx-1 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#2E3033]'}`} />

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => {
              setShowLinkInput((v) => !v);
              setTimeout(() => linkInputRef.current?.focus(), 0);
            }}
            title="Insert link (Cmd/Ctrl+K)"
            className={toolBtnClass(showLinkInput)}
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('justifyLeft')}
            title="Align left"
            className={toolBtnClass(activeFormats.justifyLeft)}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('justifyCenter')}
            title="Align center"
            className={toolBtnClass(activeFormats.justifyCenter)}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('justifyRight')}
            title="Align right"
            className={toolBtnClass(activeFormats.justifyRight)}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('justifyFull')}
            title="Justify"
            className={toolBtnClass(activeFormats.justifyFull)}
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>

          <span className={`h-4 w-px mx-1 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#2E3033]'}`} />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={insertChecklistItem}
            title="Checklist (Cmd/Ctrl+Shift+9)"
            className={toolBtnClass()}
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('insertUnorderedList')}
            title="Bulleted list (Cmd/Ctrl+Shift+8)"
            className={toolBtnClass(activeFormats.insertUnorderedList)}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runExec('insertOrderedList')}
            title="Numbered list (Cmd/Ctrl+Shift+7)"
            className={toolBtnClass(activeFormats.insertOrderedList)}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleIndent('outdent')}
            title="Decrease indent (Shift+Tab / Cmd+[)"
            className={toolBtnClass()}
          >
            <IndentDecrease className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleIndent('indent')}
            title="Increase indent (Tab / Cmd+])"
            className={toolBtnClass()}
          >
            <IndentIncrease className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              runExec('removeFormat');
              runExec('formatBlock', 'p');
            }}
            title="Clear formatting (Cmd/Ctrl+\)"
            className={toolBtnClass()}
          >
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Insert Link Bar */}
      {showLinkInput && (
        <div
          className={`px-4 py-2 border-b flex flex-wrap items-center gap-2 ${
            isLightPaper ? 'border-[#E5E7EB] bg-[#F9FBFD]' : 'border-[#2E3033] bg-[#161719]'
          }`}
        >
          <span className="text-xs font-medium">Link URL:</span>
          <input
            ref={linkInputRef}
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                restoreSelection();
                if (linkUrl.trim()) {
                  runExec('createLink', linkUrl.trim());
                }
                setShowLinkInput(false);
              }
            }}
            placeholder="https://example.com"
            className={`px-2.5 py-1 rounded border text-xs w-64 focus:outline-none ${
              isLightPaper
                ? 'bg-white border-[#DADCE0] text-[#1F1F1F]'
                : 'bg-[#1E1F20] border-[#2E3033] text-[#E3E3E3]'
            }`}
          />
          <button
            type="button"
            onClick={() => {
              restoreSelection();
              if (linkUrl.trim()) {
                runExec('createLink', linkUrl.trim());
              }
              setShowLinkInput(false);
            }}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${
              isLightPaper ? 'bg-[#1A73E8] text-white' : 'bg-[#E3E3E3] text-[#131314]'
            }`}
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setShowLinkInput(false)}
            className="text-xs opacity-70 hover:opacity-100 px-2 py-1 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Find & Replace Bar */}
      {showFindReplace && (
        <div
          className={`px-4 py-2 border-b flex flex-wrap items-center gap-2 ${
            isLightPaper ? 'border-[#E5E7EB] bg-[#F9FBFD]' : 'border-[#2E3033] bg-[#161719]'
          }`}
        >
          <input
            ref={findInputRef}
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Find..."
            className={`px-2.5 py-1 rounded border text-xs w-44 focus:outline-none ${
              isLightPaper
                ? 'bg-white border-[#DADCE0] text-[#1F1F1F]'
                : 'bg-[#1E1F20] border-[#2E3033] text-[#E3E3E3]'
            }`}
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with..."
            className={`px-2.5 py-1 rounded border text-xs w-44 focus:outline-none ${
              isLightPaper
                ? 'bg-white border-[#DADCE0] text-[#1F1F1F]'
                : 'bg-[#1E1F20] border-[#2E3033] text-[#E3E3E3]'
            }`}
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={!findText}
            className={`px-3 py-1 rounded border text-xs disabled:opacity-40 cursor-pointer ${
              isLightPaper
                ? 'bg-white hover:bg-[#F1F3F4] text-[#1F1F1F] border-[#DADCE0]'
                : 'bg-[#262729] hover:bg-[#2E3033] text-[#E3E3E3] border-[#3C3E42]'
            }`}
          >
            Replace All
          </button>
          <button
            type="button"
            onClick={() => setShowFindReplace(false)}
            className="ml-auto text-xs opacity-70 hover:opacity-100 px-2 py-1 cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {/* Main 3-Column Document Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Vertical Ruler */}
        <div
          className={`hidden md:flex w-4 shrink-0 border-r flex-col items-center py-10 justify-between text-[8px] font-mono select-none ${
            isLightPaper
              ? 'border-[#E0E2E0] bg-[#FFFFFF] text-[#5F6368]'
              : 'border-[#2E3033] bg-[#161719] text-[#6E7277]'
          }`}
        >
          {Array.from({ length: 18 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-0.5">
              <span>{idx + 1}</span>
              <span className={`w-1 h-px ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#3C3E42]'}`} />
            </div>
          ))}
        </div>

        {/* Left Outline Sidebar */}
        {showOutlineSidebar && (
          <aside
            className={`w-60 shrink-0 flex flex-col transition-colors ${
              isLightPaper ? 'bg-[#F9FBFD]' : 'bg-[#161719] border-r border-[#2E3033]'
            }`}
          >
            <div className="px-3 pt-3 pb-1 flex items-center justify-between">
              <button
                type="button"
                onClick={handleClose}
                title="Back to Workbench (Esc)"
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isLightPaper
                    ? 'hover:bg-[#E1E5EA] text-[#444746]'
                    : 'hover:bg-[#262729] text-[#9AA0A6]'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowOutlineSidebar(false)}
                title="Hide outline"
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isLightPaper
                    ? 'hover:bg-[#E1E5EA] text-[#444746]'
                    : 'hover:bg-[#262729] text-[#9AA0A6]'
                }`}
              >
                <PanelLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="px-4 py-2 flex items-center justify-between">
              <span className="text-xs font-medium">Document tabs</span>
              <button
                type="button"
                onClick={() => {
                  const root = editorRef.current;
                  if (!root) return;
                  root.focus();
                  document.execCommand('insertHTML', false, '<h2>New Section</h2><p><br></p>');
                  syncDomToMarkdown();
                }}
                title="Add section heading"
                className={`p-1 rounded-full ${
                  isLightPaper
                    ? 'hover:bg-[#E1E5EA] text-[#444746]'
                    : 'hover:bg-[#262729] text-[#9AA0A6]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="px-3 pb-2">
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-full text-xs font-medium ${
                  isLightPaper
                    ? 'bg-[#D3E3FD] text-[#041E49]'
                    : 'bg-[#262729] text-[#E3E3E3]'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{documentTitle}</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-0.5">
              {documentHeadings.length > 0 ? (
                documentHeadings.map((h, idx) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => jumpToHeading(idx)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors truncate cursor-pointer ${
                      isLightPaper
                        ? 'hover:bg-[#E8F0FE] text-[#444746]'
                        : 'hover:bg-[#262729] text-[#E3E3E3]'
                    } ${
                      h.level === 1
                        ? 'font-semibold'
                        : h.level === 2
                          ? 'pl-5 opacity-85'
                          : 'pl-8 opacity-70'
                    }`}
                    title={h.text}
                  >
                    {h.text}
                  </button>
                ))
              ) : (
                <p
                  className={`px-3 py-2 text-xs italic leading-relaxed ${
                    isLightPaper ? 'text-[#5F6368]' : 'text-[#6E7277]'
                  }`}
                >
                  Headings that you add to the document will appear here.
                </p>
              )}
            </div>
          </aside>
        )}

        {/* Center Page Canvas */}
        <div
          ref={canvasRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const current = Math.min(
              totalPages,
              Math.max(1, Math.floor((el.scrollTop + pageHeightPx * 0.35) / pageHeightPx) + 1)
            );
            if (current !== activePage) setActivePage(current);
          }}
          className="flex-1 overflow-y-auto px-4 sm:px-8 pb-16 flex flex-col items-center"
        >
          {/* Horizontal Ruler with Margin Markers */}
          <div
            style={{ width: `min(100%, ${pageWidthPx}px)` }}
            className={`sticky top-0 z-10 pt-2 pb-2 ${
              isLightPaper ? 'bg-[#F9FBFD]' : 'bg-[#131314]'
            }`}
          >
            <div
              style={{ paddingLeft: `${pagePadXPx}px`, paddingRight: `${pagePadXPx}px` }}
              className={`h-5 border-b flex items-center justify-between text-[9px] font-mono select-none relative ${
                isLightPaper
                  ? 'border-[#E0E2E0] bg-white text-[#5F6368]'
                  : 'border-[#2E3033] bg-[#1A1B1E] text-[#6E7277]'
              }`}
            >
              <span
                style={{ left: `${pagePadXPx - 4}px` }}
                className="absolute top-0 w-2 h-2 bg-[#1A73E8] rounded-b-xs"
              />
              <span
                style={{ right: `${pagePadXPx - 4}px` }}
                className="absolute top-0 w-2 h-2 bg-[#1A73E8] rounded-b-xs"
              />
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((mark) => (
                <div key={mark} className="flex flex-col items-center">
                  <span>{mark}</span>
                  <span
                    className={`w-px h-1.5 ${isLightPaper ? 'bg-[#C4C7C5]' : 'bg-[#3C3E42]'}`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Live WYSIWYG Paginated Document Sheet */}
          <div
            style={{
              width: `min(100%, ${pageWidthPx}px)`,
              minHeight: `${totalPages * pageHeightPx}px`,
              padding: `${pagePadYPx}px ${pagePadXPx}px`,
            }}
            className={`relative rounded-xs border transition-colors ${
              isLightPaper
                ? 'bg-white border-[#E0E2E0] text-[#1F1F1F] shadow-[0_1px_3px_rgba(60,64,67,0.12)]'
                : 'bg-[#1E1F20] border-[#303134] text-[#E3E3E3] shadow-2xl'
            }`}
          >
            {/* Physical Page-Break Bands */}
            {Array.from({ length: Math.max(0, totalPages - 1) }).map((_, idx) => (
              <div
                key={idx}
                style={{ top: `${(idx + 1) * pageHeightPx - 10}px` }}
                className="pointer-events-none absolute -left-px -right-px z-10"
              >
                <div
                  className={`w-full h-5 border-y flex items-center justify-between px-5 text-[10px] font-mono ${
                    isLightPaper
                      ? 'border-[#DADCE0] bg-[#F9FBFD] text-[#5F6368]'
                      : 'border-[#303134] bg-[#131314] text-[#6E7277]'
                  }`}
                >
                  <span>End of Page {idx + 1}</span>
                  <span>Page {idx + 2}</span>
                </div>
              </div>
            ))}

            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={syncDomToMarkdown}
              onPaste={handleEditorPaste}
              onKeyUp={refreshActiveFormats}
              onMouseUp={refreshActiveFormats}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox') {
                  syncDomToMarkdown();
                  return;
                }
                const anchor = target.closest('a');
                if (anchor && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  window.open(anchor.href, '_blank', 'noopener,noreferrer');
                }
              }}
              onKeyDown={handleEditorKeyDown}
              style={{
                fontSize: `${Math.round(editorFontPt * 1.333 * zoomFactor)}px`,
                minHeight: `${pageHeightPx - pagePadYPx * 2}px`,
              }}
              className={`outline-none leading-[1.6] break-words ${fontClass}
                [&_h1]:text-[1.75em] [&_h1]:font-bold [&_h1]:mt-4 [&_h1]:mb-2
                [&_h2]:text-[1.35em] [&_h2]:font-semibold [&_h2]:mt-3.5 [&_h2]:mb-1.5
                [&_h3]:text-[1.15em] [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1
                [&_p]:my-1
                [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-1.5
                [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-1.5
                [&_blockquote]:border-l-3 [&_blockquote]:border-[#9AA0A6] [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:my-2
                [&_a]:text-[#1A73E8] [&_a]:underline
                [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:bg-black/5
                [&_hr]:my-4 [&_hr]:border-t [&_hr]:border-[#DADCE0]
                [&_[data-checklist-item]]:flex [&_[data-checklist-item]]:items-center [&_[data-checklist-item]]:gap-2 [&_[data-checklist-item]]:my-1
              `}
            />
          </div>
        </div>

        {/* Non-blocking Right Suggestions Drawer */}
        {showSuggestionsDrawer && pendingSuggestions.length > 0 && (
          <aside
            className={`w-80 shrink-0 border-l flex flex-col transition-colors ${
              isLightPaper
                ? 'border-[#E0E2E0] bg-[#F9FBFD]'
                : 'border-[#2E3033] bg-[#161719]'
            }`}
          >
            <div
              className={`px-4 py-3 border-b flex items-center justify-between ${
                isLightPaper ? 'border-[#E0E2E0]' : 'border-[#2E3033]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span className="text-xs font-semibold">
                  Suggestions ({pendingSuggestions.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSuggestionsDrawer(false)}
                className="p-1 rounded hover:opacity-70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {pendingSuggestions.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-lg border text-xs space-y-2 ${
                    isLightPaper
                      ? 'bg-white border-[#DADCE0] text-[#1F1F1F]'
                      : 'bg-[#1E1F20] border-[#2E3033] text-[#E3E3E3]'
                  }`}
                >
                  {item.targetPhrase && (
                    <div
                      className={`text-[11px] px-2 py-0.5 rounded truncate ${
                        isLightPaper
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#F6AD55]/15 text-[#F6AD55]'
                      }`}
                    >
                      &ldquo;{item.targetPhrase}&rdquo;
                    </div>
                  )}
                  <p className="font-mono text-[11px] leading-relaxed">{item.insertText}</p>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onApplySuggestion(item)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        isLightPaper
                          ? 'bg-[#1A73E8] hover:bg-[#1557B0] text-white'
                          : 'bg-[#E3E3E3] hover:bg-white text-[#131314]'
                      }`}
                    >
                      Insert ↵
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissSuggestion(item.id)}
                      className="text-[11px] opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>,
    document.body
  );
}
