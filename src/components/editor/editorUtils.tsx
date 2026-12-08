import React from 'react';

export interface DocumentHeading {
  id: string;
  level: number;
  text: string;
  offset: number;
  line: number;
}

export interface InlineSuggestion {
  id: string;
  kind: 'clarify' | 'missing';
  targetPhrase?: string;
  insertText: string;
  label?: string;
}

export interface PaginatedPage {
  lines: { text: string; lineIndex: number }[];
}

export interface TextEditResult {
  nextText: string;
  selectionStart: number;
  selectionEnd: number;
}

/**
 * Extract Markdown headings (#, ##, ###) with character offsets and line numbers.
 */
export function parseDocumentHeadings(text: string): DocumentHeading[] {
  const lines = text.split('\n');
  const headings: DocumentHeading[] = [];
  let offset = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/^(#{1,3})\s+(.+)$/);
    if (match) {
      headings.push({
        id: `h-${i}-${offset}`,
        level: match[1].length,
        text: match[2].trim(),
        offset,
        line: i,
      });
    }
    offset += line.length + 1;
  }

  return headings;
}

/**
 * Paginate raw text lines into discrete pages based on font size, zoom, and page geometry.
 */
export function paginateDocumentLines(
  text: string,
  editorFontSize: number,
  zoomFactor: number,
  pageWidthPx: number,
  pagePadXPx: number,
  usablePageHeightPx: number
): PaginatedPage[] {
  const lines = text.split('\n');
  const pages: PaginatedPage[] = [];
  let current: { text: string; lineIndex: number }[] = [];
  let usedHeight = 0;

  const scaledFont = Math.round(editorFontSize * zoomFactor);
  const baseLineH = Math.round(scaledFont * 1.65);
  const charsPerLine = Math.max(
    40,
    Math.round((pageWidthPx - pagePadXPx * 2) / (scaledFont * 0.54))
  );

  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i];
    const trimmed = lineText.trim();

    if (trimmed === '---pagebreak---' || trimmed === '\\pagebreak' || lineText.includes('\f')) {
      pages.push({ lines: current });
      current = [];
      usedHeight = 0;
      continue;
    }

    let itemH = baseLineH + Math.round(6 * zoomFactor);
    if (!trimmed) {
      itemH = Math.round(14 * zoomFactor);
    } else if (/^#\s+/.test(trimmed)) {
      itemH =
        Math.round(scaledFont * 2.2) *
        Math.max(1, Math.ceil(trimmed.length / (charsPerLine * 0.7)));
    } else if (/^##\s+/.test(trimmed)) {
      itemH =
        Math.round(scaledFont * 1.9) *
        Math.max(1, Math.ceil(trimmed.length / (charsPerLine * 0.8)));
    } else if (/^###\s+/.test(trimmed)) {
      itemH =
        Math.round(scaledFont * 1.75) *
        Math.max(1, Math.ceil(trimmed.length / (charsPerLine * 0.85)));
    } else {
      const wrappedLines = Math.max(1, Math.ceil(lineText.length / charsPerLine));
      itemH = wrappedLines * baseLineH + Math.round(6 * zoomFactor);
    }

    if (current.length > 0 && usedHeight + itemH > usablePageHeightPx) {
      pages.push({ lines: current });
      current = [];
      usedHeight = 0;
    }

    current.push({ text: lineText, lineIndex: i });
    usedHeight += itemH;
  }

  if (current.length > 0 || pages.length === 0) {
    pages.push({ lines: current });
  }

  return pages;
}

/**
 * Wrap the current selection with prefix/suffix markers.
 */
export function computeWrapSelectionEdit(
  text: string,
  start: number,
  end: number,
  prefix: string,
  suffix = prefix,
  placeholder = 'text'
): TextEditResult {
  const selected = text.slice(start, end) || placeholder;
  const nextText = `${text.slice(0, start)}${prefix}${selected}${suffix}${text.slice(end)}`;
  return {
    nextText,
    selectionStart: start + prefix.length,
    selectionEnd: start + prefix.length + selected.length,
  };
}

/**
 * Apply or clear a block/list prefix on all lines covered by the selection, preserving indentation.
 */
export function computePrefixLinesEdit(
  text: string,
  start: number,
  end: number,
  linePrefix: string
): TextEditResult {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lineEndIdx = text.indexOf('\n', end);
  const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx;
  const block = text.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const updated = lines
    .map((line, i) => {
      const indentMatch = line.match(/^([ \t]*)/);
      const indent = indentMatch ? indentMatch[1] : '';
      const rest = line.slice(indent.length);
      const clean = rest.replace(/^(#{1,3}\s+|>\s+|- \[[ x]\]\s+|[-*]\s+|\d+\.\s+)/, '');
      if (!linePrefix) return `${indent}${clean}`;
      return linePrefix === '1. '
        ? `${indent}${i + 1}. ${clean}`
        : `${indent}${linePrefix}${clean}`;
    })
    .join('\n');

  return {
    nextText: `${text.slice(0, lineStart)}${updated}${text.slice(lineEnd)}`,
    selectionStart: lineStart,
    selectionEnd: lineStart + updated.length,
  };
}

/**
 * Indent or outdent all lines covered by the selection by 2 spaces.
 */
export function computeIndentEdit(
  text: string,
  start: number,
  end: number,
  direction: 'indent' | 'outdent'
): TextEditResult | null {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lineEndIdx = text.indexOf('\n', end);
  const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx;
  const block = text.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  let firstLineDelta = 0;
  let totalDelta = 0;

  const updatedLines = lines.map((line, idx) => {
    if (direction === 'indent') {
      if (idx === 0) firstLineDelta = 2;
      totalDelta += 2;
      return `  ${line}`;
    }
    if (line.startsWith('  ')) {
      if (idx === 0) firstLineDelta = -2;
      totalDelta -= 2;
      return line.slice(2);
    }
    if (line.startsWith(' ') || line.startsWith('\t')) {
      if (idx === 0) firstLineDelta = -1;
      totalDelta -= 1;
      return line.slice(1);
    }
    return line;
  });

  const updated = updatedLines.join('\n');
  if (updated === block) return null;

  const nextStart = Math.max(lineStart, start + firstLineDelta);
  const nextEnd = Math.max(nextStart, end + totalDelta);

  return {
    nextText: `${text.slice(0, lineStart)}${updated}${text.slice(lineEnd)}`,
    selectionStart: nextStart,
    selectionEnd: nextEnd,
  };
}

/**
 * Strip inline and block formatting from the selection (or current line if collapsed).
 */
export function computeClearFormattingEdit(
  text: string,
  start: number,
  end: number
): TextEditResult {
  if (start !== end) {
    const selected = text.slice(start, end);
    const cleaned = selected
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/__(.+?)__/g, '$1')
      .replace(/~~(.+?)~~/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/^([ \t]*)(#{1,3}\s+|>\s+|- \[[ x]\]\s+|[-*]\s+|\d+\.\s+)/gm, '$1');

    return {
      nextText: `${text.slice(0, start)}${cleaned}${text.slice(end)}`,
      selectionStart: start,
      selectionEnd: start + cleaned.length,
    };
  }

  return computePrefixLinesEdit(text, start, end, '');
}

/**
 * Handle Enter key to preserve indentation and continue lists automatically.
 */
export function computeSmartEnterEdit(
  text: string,
  start: number,
  end: number
): TextEditResult | null {
  if (start !== end) return null;

  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const currentLineBeforeCursor = text.slice(lineStart, start);
  const listMatch = currentLineBeforeCursor.match(
    /^([ \t]*)(- \[[ x]\] |[-*] |(\d+)\. )(.*)$/
  );

  if (listMatch) {
    const [, indent, marker, numStr, content] = listMatch;
    if (!content.trim()) {
      const caret = lineStart + indent.length;
      return {
        nextText: `${text.slice(0, lineStart)}${indent}${text.slice(start)}`,
        selectionStart: caret,
        selectionEnd: caret,
      };
    }

    const nextMarker = numStr
      ? `${Number(numStr) + 1}. `
      : marker.startsWith('- [')
        ? '- [ ] '
        : marker;
    const insertion = `\n${indent}${nextMarker}`;
    const caret = start + insertion.length;
    return {
      nextText: `${text.slice(0, start)}${insertion}${text.slice(end)}`,
      selectionStart: caret,
      selectionEnd: caret,
    };
  }

  const indentOnlyMatch = currentLineBeforeCursor.match(/^([ \t]+)/);
  if (indentOnlyMatch) {
    const insertion = `\n${indentOnlyMatch[1]}`;
    const caret = start + insertion.length;
    return {
      nextText: `${text.slice(0, start)}${insertion}${text.slice(end)}`,
      selectionStart: caret,
      selectionEnd: caret,
    };
  }

  return null;
}

/**
 * Safely render inline Markdown tokens (bold, italic, underline, strike, code, links, badges).
 */
export function renderPreviewInline(text: string, light: boolean): React.ReactNode[] {
  const tokenRegex =
    /(\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)|!\[[^\]]*\]\([^)]+\)|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    // Linked badge/image: [![alt](imgUrl)](linkUrl)
    const linkedImg = part.match(/^\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^)]+)\)$/);
    if (linkedImg) {
      const [, alt, imgUrl, href] = linkedImg;
      const safeHref = /^https?:\/\//i.test(href) ? href : '#';
      const safeImg = /^https?:\/\//i.test(imgUrl) ? imgUrl : '';
      return (
        <a
          key={idx}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block align-middle mr-1.5 my-0.5"
        >
          {safeImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={safeImg} alt={alt} className="inline-block h-5 rounded-xs" />
          ) : (
            <span className="underline text-xs">{alt}</span>
          )}
        </a>
      );
    }

    // Standalone image: ![alt](imgUrl)
    const imgMatch = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const [, alt, imgUrl] = imgMatch;
      if (/^https?:\/\//i.test(imgUrl)) {
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={idx}
            src={imgUrl}
            alt={alt}
            className="inline-block max-h-60 rounded my-1 align-middle"
          />
        );
      }
      return <span key={idx}>{alt}</span>;
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
      return <u key={idx}>{part.slice(2, -2)}</u>;
    }
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <s key={idx} className="opacity-70">
          {part.slice(2, -2)}
        </s>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className={`px-1.5 py-0.5 rounded font-mono text-[0.88em] ${
            light ? 'bg-[#E5E7EB] text-[#111827]' : 'bg-[#262729] text-[#E3E3E3]'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const safeHref = /^https?:\/\//i.test(href) ? href : '#';
      return (
        <a
          key={idx}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 ${
            light ? 'text-[#2563EB] hover:text-[#1D4ED8]' : 'text-[#8AB4F8] hover:text-[#AECBFA]'
          }`}
        >
          {label}
        </a>
      );
    }

    return <span key={idx}>{part}</span>;
  });
}

function escapeHtmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMarkdownToHtml(text: string): string {
  const tokenRegex =
    /(\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)|!\[[^\]]*\]\([^)]+\)|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;

  return text
    .split(tokenRegex)
    .map((part) => {
      if (!part) return '';

      const linkedImg = part.match(/^\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^)]+)\)$/);
      if (linkedImg) {
        const [, alt, imgUrl, href] = linkedImg;
        const safeHref = /^https?:\/\//i.test(href) ? escapeHtmlText(href) : '#';
        const safeImg = /^https?:\/\//i.test(imgUrl) ? escapeHtmlText(imgUrl) : '';
        if (safeImg) {
          return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer"><img src="${safeImg}" alt="${escapeHtmlText(alt)}" style="display:inline-block;height:20px;vertical-align:middle;margin-right:4px;" /></a>`;
        }
        return `<a href="${safeHref}">${escapeHtmlText(alt)}</a>`;
      }

      const imgMatch = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imgMatch) {
        const [, alt, imgUrl] = imgMatch;
        if (/^https?:\/\//i.test(imgUrl)) {
          return `<img src="${escapeHtmlText(imgUrl)}" alt="${escapeHtmlText(alt)}" style="max-height:220px;vertical-align:middle;" />`;
        }
        return escapeHtmlText(alt);
      }

      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return `<strong>${escapeHtmlText(part.slice(2, -2))}</strong>`;
      }
      if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
        return `<u>${escapeHtmlText(part.slice(2, -2))}</u>`;
      }
      if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
        return `<s>${escapeHtmlText(part.slice(2, -2))}</s>`;
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return `<code>${escapeHtmlText(part.slice(1, -1))}</code>`;
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return `<em>${escapeHtmlText(part.slice(1, -1))}</em>`;
      }

      const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        const safeHref = /^https?:\/\//i.test(href) ? escapeHtmlText(href) : '#';
        return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${escapeHtmlText(label)}</a>`;
      }

      return escapeHtmlText(part);
    })
    .join('');
}

/**
 * Convert plain text / Markdown into semantic HTML for the live WYSIWYG editor,
 * preserving headings, lists, checklists, blockquotes, links, badges, and leading indentation.
 */
export function markdownToEditorHtml(markdown: string): string {
  if (!markdown) return '<p><br></p>';

  const lines = markdown.split('\n');
  const blocks: string[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let listItems: string[] = [];

  const flushList = () => {
    if (!listType || listItems.length === 0) return;
    blocks.push(`<${listType}>${listItems.join('')}</${listType}>`);
    listType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const expanded = rawLine.replace(/\t/g, '    ');
    const leadingSpaces = expanded.match(/^ */)?.[0].length ?? 0;
    const trimmed = expanded.trimStart();
    const indentAttr =
      leadingSpaces > 0
        ? ` data-indent="${leadingSpaces}" style="margin-left:${leadingSpaces * 8}px"`
        : '';

    if (!trimmed) {
      flushList();
      blocks.push('<p><br></p>');
      continue;
    }

    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      flushList();
      blocks.push('<hr />');
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      flushList();
      const tag = `h${hMatch[1].length}`;
      blocks.push(`<${tag}${indentAttr}>${inlineMarkdownToHtml(hMatch[2])}</${tag}>`);
      continue;
    }

    if (trimmed.startsWith('> ')) {
      flushList();
      blocks.push(`<blockquote${indentAttr}>${inlineMarkdownToHtml(trimmed.slice(2))}</blockquote>`);
      continue;
    }

    const checkMatch = trimmed.match(/^- \[([ xX])\] (.*)$/);
    if (checkMatch) {
      flushList();
      const checked = checkMatch[1].toLowerCase() === 'x';
      blocks.push(
        `<div data-checklist-item="true" data-checked="${checked ? 'true' : 'false'}"${indentAttr}><input type="checkbox" ${checked ? 'checked' : ''} contenteditable="false" /><span>${inlineMarkdownToHtml(checkMatch[2]) || '<br>'}</span></div>`
      );
      continue;
    }

    const ulMatch = trimmed.match(/^[-*] (.*)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
      }
      listItems.push(`<li${indentAttr}>${inlineMarkdownToHtml(ulMatch[1]) || '<br>'}</li>`);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\. (.*)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
      }
      listItems.push(`<li${indentAttr}>${inlineMarkdownToHtml(olMatch[1]) || '<br>'}</li>`);
      continue;
    }

    flushList();
    blocks.push(`<p${indentAttr}>${inlineMarkdownToHtml(trimmed)}</p>`);
  }

  flushList();
  return blocks.join('');
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === 'br') return '';
  if (tag === 'img') {
    const src = el.getAttribute('src') ?? '';
    const alt = el.getAttribute('alt') ?? '';
    return src ? `![${alt}](${src})` : alt;
  }

  const inner = Array.from(el.childNodes).map(serializeInlineNode).join('');

  if (tag === 'strong' || tag === 'b') {
    return inner.trim() ? `**${inner}**` : inner;
  }
  if (tag === 'em' || tag === 'i') {
    return inner.trim() ? `*${inner}*` : inner;
  }
  if (tag === 'u') {
    return inner.trim() ? `__${inner}__` : inner;
  }
  if (tag === 's' || tag === 'strike' || tag === 'del') {
    return inner.trim() ? `~~${inner}~~` : inner;
  }
  if (tag === 'code') {
    return inner.trim() ? `\`${inner}\`` : inner;
  }
  if (tag === 'a') {
    const href = el.getAttribute('href') ?? '';
    if (!href || href === '#') return inner;
    return `[${inner}](${href})`;
  }

  return inner;
}

function getElementIndentPrefix(el: HTMLElement): string {
  const dataIndent = Number(el.getAttribute('data-indent') ?? '0');
  if (dataIndent > 0) return ' '.repeat(dataIndent);
  const ml = el.style.marginLeft || el.style.paddingLeft;
  if (ml && ml.endsWith('px')) {
    const spaces = Math.max(0, Math.round(parseFloat(ml) / 8));
    if (spaces > 0) return ' '.repeat(spaces);
  }
  return '';
}

/**
 * Serialize the live WYSIWYG editor DOM back into clean Markdown/plain text.
 */
export function editorHtmlToMarkdown(root: HTMLElement): string {
  const lines: string[] = [];

  const walkBlock = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent ?? '').replace(/\u00A0/g, ' ').trim();
      if (txt) lines.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const indent = getElementIndentPrefix(el);

    if (tag === 'hr') {
      lines.push('---');
      return;
    }

    if (el.getAttribute('data-checklist-item') === 'true') {
      const cb = el.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
      const checked = cb ? cb.checked : el.getAttribute('data-checked') === 'true';
      const span = el.querySelector('span');
      const text = span ? serializeInlineNode(span) : serializeInlineNode(el);
      lines.push(`${indent}- [${checked ? 'x' : ' '}] ${text}`);
      return;
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const level = Number(tag[1]);
      const content = serializeInlineNode(el).trim();
      lines.push(content ? `${indent}${'#'.repeat(level)} ${content}` : '');
      return;
    }

    if (tag === 'blockquote') {
      const content = serializeInlineNode(el).trim();
      lines.push(`${indent}> ${content}`);
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children).filter(
        (child) => child.tagName.toLowerCase() === 'li'
      );
      items.forEach((li, idx) => {
        const liEl = li as HTMLElement;
        const liIndent = getElementIndentPrefix(liEl) || indent;
        const content = serializeInlineNode(liEl);
        const prefix = tag === 'ol' ? `${idx + 1}. ` : '- ';
        lines.push(`${liIndent}${prefix}${content}`);
      });
      return;
    }

    if (tag === 'p' || tag === 'div') {
      // If div/p contains nested block elements, walk them; otherwise serialize inline
      const hasBlockChildren = Array.from(el.children).some((c) =>
        ['p', 'div', 'h1', 'h2', 'h3', 'ul', 'ol', 'blockquote', 'hr'].includes(
          c.tagName.toLowerCase()
        )
      );
      if (hasBlockChildren) {
        Array.from(el.childNodes).forEach(walkBlock);
        return;
      }
      const content = serializeInlineNode(el);
      lines.push(content ? `${indent}${content}` : '');
      return;
    }

    lines.push(`${indent}${serializeInlineNode(el)}`);
  };

  Array.from(root.childNodes).forEach(walkBlock);
  return lines.join('\n');
}
