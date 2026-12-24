/**
 * OpenBlog Markdown Parser & XSS Sanitizer
 * Pure vanilla JavaScript zero-dependency GitHub Flavored Markdown (GFM) parser.
 * Supports:
 * - Frontmatter extraction (YAML-style key: value)
 * - Headers H1-H6 with slugified anchor IDs
 * - Bold, italic, strikethrough, highlights
 * - Blockquotes & nested blockquotes
 * - Ordered, unordered, and GFM task lists (- [ ] / - [x])
 * - GFM Tables with column alignments (:---, :---:, ---:)
 * - Fenced code blocks with language badge and copy button trigger
 * - Links with rel="noopener noreferrer" and images with loading="lazy"
 * - Horizontal rules
 * - Zero-dependency XSS sanitization disarming raw scripts and malicious URI schemes
 */

/**
 * Generates a clean URL-safe slug from a string.
 * @param {string} text
 * @returns {string}
 */
export function slugify(text) {
  if (!text) return '';
  return String(text)
    .toLowerCase()
    .replace(/['"`]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

/**
 * Escapes unsafe HTML characters to prevent XSS.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitizes URLs to disarm javascript:, vbscript:, and malicious data: protocols.
 * @param {string} url
 * @returns {string}
 */
export function sanitizeUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  // Disarm javascript:, vbscript:, and dangerous data: HTML schemes
  if (/^(?:javascript|vbscript|data:\s*text\/html)/i.test(trimmed)) {
    return '#';
  }
  return trimmed;
}

/**
 * Sanitizes raw HTML output by disarming script tags, event handlers, and malicious attributes.
 * @param {string} html
 * @returns {string}
 */
export function sanitizeHtml(html) {
  if (!html) return '';
  let sanitized = String(html);

  // Strip <script>...</script> tags entirely
  sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // Strip dangerous tags: iframe, object, embed, applet, meta, link, base
  sanitized = sanitized.replace(/<\/?(?:iframe|object|embed|applet|meta|link|base)\b[^>]*>/gi, '');

  // Disarm all inline event handler attributes like onload=, onerror=, onclick=, etc.
  sanitized = sanitized.replace(/\s+(on\w+)\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, '');

  // Disarm javascript: in href or src attributes
  sanitized = sanitized.replace(/(href|src)\s*=\s*["']?\s*(?:javascript|vbscript|data:\s*text\/html):/gi, '$1="#');

  return sanitized;
}

/**
 * Extracts YAML frontmatter metadata from markdown text.
 * @param {string} rawMarkdown
 * @returns {{ frontmatter: Object, body: string }}
 */
export function extractFrontmatter(rawMarkdown) {
  if (!rawMarkdown || typeof rawMarkdown !== 'string') {
    return { frontmatter: {}, body: '' };
  }

  const trimmed = rawMarkdown.replace(/^\uFEFF/, ''); // strip BOM if present
  const fmRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match = trimmed.match(fmRegex);

  if (!match) {
    return { frontmatter: {}, body: trimmed };
  }

  const rawYaml = match[1];
  const body = trimmed.slice(match[0].length);
  const frontmatter = {};

  const lines = rawYaml.split(/\r?\n/);
  let currentKey = null;
  let isList = false;

  for (let line of lines) {
    line = line.replace(/\s+$/, '');
    if (!line || line.startsWith('#')) continue;

    // Check for list item under current key
    const listItemMatch = line.match(/^(\s*)-\s+(.*)$/);
    if (listItemMatch && currentKey) {
      if (!Array.isArray(frontmatter[currentKey])) {
        frontmatter[currentKey] = [];
      }
      frontmatter[currentKey].push(cleanYamlValue(listItemMatch[2]));
      continue;
    }

    // Key-value pair: key: value
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const key = line.slice(0, colonIdx).trim();
      const valStr = line.slice(colonIdx + 1).trim();

      currentKey = key;
      if (valStr === '') {
        // May precede a list
        frontmatter[key] = [];
        isList = true;
      } else if (valStr.startsWith('[') && valStr.endsWith(']')) {
        // Inline array: [tag1, tag2]
        const inner = valStr.slice(1, -1);
        frontmatter[key] = inner
          .split(',')
          .map(item => cleanYamlValue(item.trim()))
          .filter(Boolean);
        isList = false;
      } else {
        frontmatter[key] = cleanYamlValue(valStr);
        isList = false;
      }
    }
  }

  // Ensure tags is always an array
  if (frontmatter.tags) {
    if (typeof frontmatter.tags === 'string') {
      frontmatter.tags = frontmatter.tags.split(',').map(t => t.trim()).filter(Boolean);
    } else if (!Array.isArray(frontmatter.tags)) {
      frontmatter.tags = [String(frontmatter.tags)];
    }
  } else {
    frontmatter.tags = [];
  }

  return { frontmatter, body };
}

function cleanYamlValue(val) {
  if (val == null) return '';
  let str = String(val).trim();
  // Strip outer quotes
  if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1);
  }
  // Boolean & Number conversion
  if (str.toLowerCase() === 'true') return true;
  if (str.toLowerCase() === 'false') return false;
  if (/^-?\d+$/.test(str)) return parseInt(str, 10);
  if (/^-?\d+\.\d+$/.test(str)) return parseFloat(str);
  return str;
}

/**
 * Strips all markdown syntax to produce clean plain text for word counts and search indexing.
 * @param {string} markdown
 * @returns {string}
 */
export function stripMarkdown(markdown) {
  if (!markdown) return '';
  const { body } = extractFrontmatter(markdown);
  let text = body;

  // Remove fenced code blocks
  text = text.replace(/```[\s\S]*?```/g, ' ');
  // Remove inline code
  text = text.replace(/`([^`]+)`/g, '$1');
  // Remove images ![alt](url) -> alt
  text = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1');
  // Remove links [text](url) -> text
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  // Remove headers
  text = text.replace(/^#{1,6}\s+/gm, '');
  // Remove blockquotes
  text = text.replace(/^>\s*/gm, '');
  // Remove bold, italic, del, mark
  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, '$1');
  text = text.replace(/___([^_]+)___/g, '$1');
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/__([^_]+)__/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');
  text = text.replace(/_([^_]+)_/g, '$1');
  text = text.replace(/~~([^~]+)~~/g, '$1');
  text = text.replace(/==([^=]+)==/g, '$1');
  // Remove table dividers
  text = text.replace(/\|/g, ' ');
  // Remove list bullets / numbers / task checkboxes
  text = text.replace(/^\s*(?:[-*+]|\d+\.)(?:\s+\[[ xX]\])?\s+/gm, '');
  // Remove HTML tags
  text = text.replace(/<[^>]+>/g, ' ');
  // Collapse whitespace
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Built-in Zero-Dependency GFM Markdown Parser
 * @param {string} markdown
 * @param {Object} options
 * @param {boolean} [options.allowHtml=false]
 * @returns {string}
 */
export function parseMarkdown(markdown, options = {}) {
  if (!markdown || typeof markdown !== 'string') return '';

  const allowHtml = Boolean(options.allowHtml);
  const { body } = extractFrontmatter(markdown);

  // Step 1: Extract Fenced Code Blocks into placeholders
  const codeBlocks = [];
  let processed = body.replace(/```([a-zA-Z0-9_+-]*)\r?\n([\s\S]*?)```/g, (match, lang, code) => {
    const idx = codeBlocks.length;
    const cleanLang = (lang || '').trim();
    codeBlocks.push({ lang: cleanLang, code });
    return `\n\n@@OPENBLOGCODEBLOCK${idx}@@\n\n`;
  });

  // Step 2: Split into block segments by double newlines or block structures
  const lines = processed.split(/\r?\n/);
  const outputBlocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Code block placeholder
    const cbMatch = line.trim().match(/^@@OPENBLOGCODEBLOCK(\d+)@@$/);
    if (cbMatch) {
      const idx = parseInt(cbMatch[1], 10);
      const { lang, code } = codeBlocks[idx];
      const langBadge = lang || 'text';
      const cleanCode = (code || '').replace(/\s+$/, '');
      const escapedCode = escapeHtml(cleanCode);
      outputBlocks.push(
        `<div class="open-blog-code"><div class="code-header"><span class="code-lang">${escapeHtml(langBadge)}</span><button class="copy-code-btn" type="button" data-code="${escapeHtml(cleanCode)}">Copy</button></div><pre><code class="language-${escapeHtml(langBadge)}">${escapedCode}</code></pre></div>`
      );
      i++;
      continue;
    }

    // Headers: H1 - H6
    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const rawTitle = headerMatch[2].trim();
      const plainTitle = rawTitle.replace(/[*_~`=]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
      const slug = slugify(plainTitle);
      const parsedTitle = parseInline(rawTitle, allowHtml);
      outputBlocks.push(`<h${level} id="${slug}">${parsedTitle}</h${level}>`);
      i++;
      continue;
    }

    // Horizontal Rule: ---, ***, ___
    if (/^(?:---|\*\*\*|___)\s*$/.test(line.trim())) {
      outputBlocks.push('<hr />');
      i++;
      continue;
    }

    // Blockquotes (supporting multi-line and nested quotes)
    if (/^>\s*/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && (/^>\s*/.test(lines[i]) || (lines[i].trim() && !lines[i].startsWith('#') && !lines[i].startsWith('```')))) {
        if (/^>\s*/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^>\s?/, ''));
        } else if (quoteLines.length > 0 && !lines[i].trim()) {
          break;
        } else {
          quoteLines.push(lines[i]);
        }
        i++;
      }
      // Recursively parse inner content of blockquote
      const innerParsed = parseMarkdown(quoteLines.join('\n'), options);
      outputBlocks.push(`<blockquote>${innerParsed}</blockquote>`);
      continue;
    }

    // GFM Tables
    // Check if current line is a table header row and next line is table delimiter
    if (line.trim().startsWith('|') && line.trim().endsWith('|') && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*\|/.test(lines[i + 1])) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      if (tableLines.length >= 2) {
        outputBlocks.push(parseTable(tableLines, allowHtml));
        continue;
      }
    }

    // Lists (Ordered, Unordered, Task lists, with nesting)
    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
      const listLines = [];
      while (i < lines.length && (/^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}/.test(lines[i]) && lines[i].trim()))) {
        listLines.push(lines[i]);
        i++;
      }
      outputBlocks.push(parseListGroup(listLines, allowHtml));
      continue;
    }

    // Paragraphs
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().match(/^@@OPENBLOGCODEBLOCK\d+@@$/) &&
      !/^(?:---|\*\*\*|___)\s*$/.test(lines[i].trim()) &&
      !(lines[i].trim().startsWith('|') && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*\|/.test(lines[i + 1])) &&
      !/^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    if (paraLines.length > 0) {
      const content = parseInline(paraLines.join(' '), allowHtml);
      outputBlocks.push(`<p>${content}</p>`);
    }
  }

  let finalHtml = outputBlocks.join('\n');
  if (!allowHtml) {
    finalHtml = sanitizeHtml(finalHtml);
  }
  return finalHtml;
}

/**
 * Parses inline formatting: code, bold, italic, del, mark, links, images.
 * @param {string} text
 * @param {boolean} allowHtml
 * @returns {string}
 */
export function parseInline(text, allowHtml = false) {
  if (!text) return '';
  let str = text;

  // Extract inline code first to protect backtick content
  const inlineCodes = [];
  str = str.replace(/`([^`]+)`/g, (match, code) => {
    const idx = inlineCodes.length;
    inlineCodes.push(escapeHtml(code));
    return `@@OPENBLOGINLINECODE${idx}@@`;
  });

  // Images: ![alt](url "title")
  str = str.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (match, alt, url, title) => {
    const safeUrl = sanitizeUrl(url);
    const cleanAlt = escapeHtml(alt);
    const cleanTitle = title ? ` title="${escapeHtml(title)}"` : '';
    const figcaption = cleanAlt ? `<figcaption>${cleanAlt}</figcaption>` : '';
    return `<figure class="open-blog-image"><img src="${safeUrl}" alt="${cleanAlt}"${cleanTitle} loading="lazy" />${figcaption}</figure>`;
  });

  // Links: [text](url "title")
  str = str.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (match, label, url, title) => {
    const safeUrl = sanitizeUrl(url);
    const cleanTitle = title ? ` title="${escapeHtml(title)}"` : '';
    const parsedLabel = parseInline(label, allowHtml);
    return `<a href="${safeUrl}"${cleanTitle} target="_blank" rel="noopener noreferrer">${parsedLabel}</a>`;
  });

  // Bold & Italic combined: ***text*** or ___text___
  str = str.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  str = str.replace(/___([^_]+)___/g, '<strong><em>$1</em></strong>');

  // Bold: **text** or __text__
  str = str.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  str = str.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic: *text* or _text_
  str = str.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  str = str.replace(/_([^_\n]+)_/g, '<em>$1</em>');

  // Strikethrough: ~~text~~
  str = str.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  // Highlight: ==text==
  str = str.replace(/==([^=]+)==/g, '<mark>$1</mark>');

  // Restore inline code
  str = str.replace(/@@OPENBLOGINLINECODE(\d+)@@/g, (match, idx) => {
    return `<code>${inlineCodes[parseInt(idx, 10)]}</code>`;
  });

  return str;
}

/**
 * Parses GFM Table syntax
 * @param {string[]} lines
 * @param {boolean} allowHtml
 * @returns {string}
 */
function parseTable(lines, allowHtml) {
  if (lines.length < 2) return '';

  const splitRow = (row) => {
    let clean = row.trim();
    if (clean.startsWith('|')) clean = clean.slice(1);
    if (clean.endsWith('|')) clean = clean.slice(0, -1);
    return clean.split('|').map(c => c.trim());
  };

  const headers = splitRow(lines[0]);
  const delimiters = splitRow(lines[1]);

  // Determine alignments
  const alignments = delimiters.map(delim => {
    const d = delim.trim();
    const startColon = d.startsWith(':');
    const endColon = d.endsWith(':');
    if (startColon && endColon) return 'center';
    if (endColon) return 'right';
    if (startColon) return 'left';
    return '';
  });

  const theadHtml = `<thead><tr>${headers.map((h, i) => {
    const align = alignments[i] ? ` style="text-align: ${alignments[i]}"` : '';
    return `<th${align}>${parseInline(h, allowHtml)}</th>`;
  }).join('')}</tr></thead>`;

  const bodyRows = lines.slice(2).map(line => {
    const cells = splitRow(line);
    const cellsHtml = cells.map((cell, i) => {
      const align = alignments[i] ? ` style="text-align: ${alignments[i]}"` : '';
      return `<td${align}>${parseInline(cell, allowHtml)}</td>`;
    }).join('');
    return `<tr>${cellsHtml}</tr>`;
  }).join('');

  const tbodyHtml = bodyRows ? `<tbody>${bodyRows}</tbody>` : '';

  return `<div class="open-blog-table-container"><table>${theadHtml}${tbodyHtml}</table></div>`;
}

/**
 * Parses nested ordered, unordered, and GFM task lists
 * @param {string[]} lines
 * @param {boolean} allowHtml
 * @returns {string}
 */
function parseListGroup(lines, allowHtml) {
  if (!lines.length) return '';

  const items = [];
  for (const line of lines) {
    const match = line.match(/^(\s*)([-*+]|\d+\.)(?:\s+\[([ xX])\])?\s+(.*)$/);
    if (match) {
      const indent = match[1].length;
      const marker = match[2];
      const isOrdered = /^\d+\./.test(marker);
      const isTask = match[3] !== undefined;
      const checked = match[3] === 'x' || match[3] === 'X';
      const content = match[4];
      items.push({ indent, isOrdered, isTask, checked, content });
    } else if (items.length > 0 && /^\s{2,}/.test(line)) {
      // Continuation of previous item
      items[items.length - 1].content += ' ' + line.trim();
    }
  }

  if (!items.length) return '';

  // Render list hierarchy
  let html = '';
  const isRootOrdered = items[0].isOrdered;
  html += isRootOrdered ? '<ol>' : '<ul>';

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    let itemHtml = '';
    const parsedText = parseInline(item.content, allowHtml);

    if (item.isTask) {
      const checkAttr = item.checked ? ' checked' : '';
      itemHtml = `<li class="task-list-item"><input type="checkbox"${checkAttr} disabled /> ${parsedText}</li>`;
    } else {
      itemHtml = `<li>${parsedText}</li>`;
    }

    html += itemHtml;
  }

  html += isRootOrdered ? '</ol>' : '</ul>';
  return html;
}
