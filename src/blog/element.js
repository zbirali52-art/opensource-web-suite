/**
 * OpenBlog Custom Web Component (<open-blog>)
 * Zero-database, zero-dependency static markdown publishing engine,
 * built-in GFM markdown parser, 250ms debounced live search with <mark> highlights,
 * dynamic tag frequency filtering, reading time calculation, and native Web Share triggers.
 */

import { OpenBlogCore, calculateReadingTime, formatTagLabel } from './core.js';
import { parseMarkdown, escapeHtml } from './parser.js';
import { sharePost, getShareUrl, copyToClipboard } from './share.js';

const STYLES = `
:host {
  --open-blog-primary: #8b5cf6;
  --open-blog-primary-hover: #7c3aed;
  --open-blog-bg: #03050c;
  --open-blog-surface: #0a0f26;
  --open-blog-card: rgba(13, 19, 44, 0.75);
  --open-blog-card-hover: rgba(20, 28, 62, 0.9);
  --open-blog-border: rgba(255, 255, 255, 0.08);
  --open-blog-border-hover: rgba(139, 92, 246, 0.3);
  --open-blog-text: #f8fafc;
  --open-blog-muted: #94a3b8;
  --open-blog-highlight-bg: rgba(245, 158, 11, 0.35);
  --open-blog-highlight-text: #fef3c7;
  --open-blog-radius: 16px;
  --open-blog-badge-bg: rgba(139, 92, 246, 0.15);
  --open-blog-badge-text: #c4b5fd;

  display: block;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  color: var(--open-blog-text);
  background-color: var(--open-blog-bg);
  box-sizing: border-box;
}

:host([theme="midnight"]) {
  --open-blog-primary: #38bdf8;
  --open-blog-primary-hover: #0284c7;
  --open-blog-bg: #050814;
  --open-blog-surface: #0a1128;
  --open-blog-card: rgba(10, 17, 40, 0.8);
  --open-blog-card-hover: rgba(15, 23, 42, 0.95);
  --open-blog-border: rgba(56, 189, 248, 0.15);
  --open-blog-border-hover: rgba(56, 189, 248, 0.4);
  --open-blog-badge-bg: rgba(56, 189, 248, 0.15);
  --open-blog-badge-text: #7dd3fc;
}

:host([theme="emerald"]) {
  --open-blog-primary: #10b981;
  --open-blog-primary-hover: #059669;
  --open-blog-bg: #02140d;
  --open-blog-surface: #062519;
  --open-blog-card: rgba(6, 37, 25, 0.8);
  --open-blog-card-hover: rgba(8, 48, 32, 0.95);
  --open-blog-border: rgba(16, 185, 129, 0.15);
  --open-blog-border-hover: rgba(16, 185, 129, 0.4);
  --open-blog-badge-bg: rgba(16, 185, 129, 0.15);
  --open-blog-badge-text: #6ee7b7;
}

:host([theme="light"]) {
  --open-blog-primary: #6366f1;
  --open-blog-primary-hover: #4f46e5;
  --open-blog-bg: #f8fafc;
  --open-blog-surface: #ffffff;
  --open-blog-card: #ffffff;
  --open-blog-card-hover: #f1f5f9;
  --open-blog-border: #e2e8f0;
  --open-blog-border-hover: rgba(99, 102, 241, 0.4);
  --open-blog-text: #0f172a;
  --open-blog-muted: #64748b;
  --open-blog-badge-bg: #e0e7ff;
  --open-blog-badge-text: #4338ca;
}

*, *::before, *::after {
  box-sizing: border-box;
}

.open-blog-container {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 32px 20px;
}

/* Header & Controls */
.open-blog-header {
  margin-bottom: 32px;
}

.open-blog-top-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}

.open-blog-title {
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.03em;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 12px;
}

.open-blog-search-box {
  position: relative;
  flex: 1;
  min-width: 260px;
  max-width: 420px;
}

.open-blog-search-input {
  width: 100%;
  background: var(--open-blog-card);
  border: 1px solid var(--open-blog-border);
  color: var(--open-blog-text);
  padding: 10px 16px 10px 38px;
  border-radius: 9999px;
  font-size: 14px;
  outline: none;
  transition: all 0.2s ease;
}

.open-blog-search-input:focus {
  border-color: var(--open-blog-primary);
  box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.2);
}

.open-blog-search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--open-blog-muted);
  pointer-events: none;
}

.open-blog-search-clear {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  color: var(--open-blog-muted);
  cursor: pointer;
  padding: 4px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.open-blog-search-clear:hover {
  color: var(--open-blog-text);
}

/* Tag Pills */
.open-blog-tags-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}

.open-blog-tag-pill {
  background: var(--open-blog-card);
  border: 1px solid var(--open-blog-border);
  color: var(--open-blog-muted);
  padding: 6px 14px;
  border-radius: 9999px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
  user-select: none;
}

.open-blog-tag-pill:hover {
  border-color: var(--open-blog-primary);
  color: var(--open-blog-text);
}

.open-blog-tag-pill.active {
  background: var(--open-blog-primary);
  border-color: var(--open-blog-primary);
  color: #03050c;
  font-weight: 700;
}

.open-blog-tag-count {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.1);
}

.open-blog-tag-pill.active .open-blog-tag-count {
  background: rgba(0, 0, 0, 0.2);
  color: #03050c;
}

/* Post Grid / List */
.open-blog-feed {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 24px;
}

.open-blog-feed.list-layout {
  grid-template-columns: 1fr;
}

/* Article Card */
.open-blog-card {
  background: var(--open-blog-card);
  border: 1px solid var(--open-blog-border);
  border-radius: var(--open-blog-radius);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
}

.open-blog-card:hover {
  background: var(--open-blog-card-hover);
  border-color: var(--open-blog-border-hover);
  transform: translateY(-4px);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
}

.open-blog-card-cover {
  width: 100%;
  height: 180px;
  object-fit: cover;
  background: var(--open-blog-surface);
}

.open-blog-card-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.open-blog-card-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--open-blog-muted);
  margin-bottom: 10px;
}

.open-blog-reading-badge {
  background: var(--open-blog-badge-bg);
  color: var(--open-blog-badge-text);
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 600;
  font-size: 11px;
}

.open-blog-card-title {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  margin: 0 0 8px 0;
  color: var(--open-blog-text);
}

.open-blog-card-summary {
  font-size: 14px;
  color: var(--open-blog-muted);
  line-height: 1.5;
  margin: 0 0 16px 0;
  flex: 1;
}

.open-blog-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--open-blog-border);
}

.open-blog-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.open-blog-card-tag {
  font-size: 11px;
  color: var(--open-blog-muted);
  background: rgba(255, 255, 255, 0.05);
  padding: 2px 6px;
  border-radius: 4px;
}

.open-blog-card-read-link {
  font-size: 13px;
  font-weight: 600;
  color: var(--open-blog-primary);
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* Empty State */
.open-blog-empty {
  text-align: center;
  padding: 60px 20px;
  background: var(--open-blog-card);
  border: 1px dashed var(--open-blog-border);
  border-radius: var(--open-blog-radius);
}

.open-blog-empty h3 {
  font-size: 20px;
  margin: 0 0 8px 0;
}

.open-blog-empty p {
  color: var(--open-blog-muted);
  margin: 0 0 20px 0;
}

.open-blog-clear-btn {
  background: var(--open-blog-primary);
  color: #03050c;
  border: none;
  padding: 10px 20px;
  border-radius: 9999px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

/* Article Reader View */
.open-blog-article-view {
  max-width: 800px;
  margin: 0 auto;
}

.open-blog-back-btn {
  background: transparent;
  border: 1px solid var(--open-blog-border);
  color: var(--open-blog-text);
  padding: 8px 16px;
  border-radius: 9999px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 28px;
  transition: all 0.2s ease;
}

.open-blog-back-btn:hover {
  border-color: var(--open-blog-primary);
  color: var(--open-blog-primary);
  transform: translateX(-2px);
}

.open-blog-article-header {
  margin-bottom: 32px;
}

.open-blog-article-title {
  font-size: 36px;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.02em;
  margin: 0 0 16px 0;
}

.open-blog-article-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  font-size: 14px;
  color: var(--open-blog-muted);
  margin-bottom: 24px;
}

/* Share Triggers Bar */
.open-blog-share-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  background: var(--open-blog-card);
  border: 1px solid var(--open-blog-border);
  border-radius: 12px;
  margin-bottom: 32px;
}

.open-blog-share-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--open-blog-muted);
  margin-right: 6px;
}

.open-blog-share-btn {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--open-blog-border);
  color: var(--open-blog-text);
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.15s ease;
  position: relative;
}

.open-blog-share-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: var(--open-blog-primary);
  color: var(--open-blog-primary);
}

.open-blog-copy-tooltip {
  position: absolute;
  top: -32px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--open-blog-primary);
  color: #03050c;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.open-blog-copy-tooltip.show {
  opacity: 1;
}

.open-blog-article-cover {
  width: 100%;
  max-height: 420px;
  object-fit: cover;
  border-radius: var(--open-blog-radius);
  margin-bottom: 32px;
  background: var(--open-blog-surface);
}

/* Article Markdown Content Styling */
.open-blog-content {
  font-size: 17px;
  line-height: 1.7;
  color: var(--open-blog-text);
}

.open-blog-content h1,
.open-blog-content h2,
.open-blog-content h3,
.open-blog-content h4,
.open-blog-content h5,
.open-blog-content h6 {
  color: var(--open-blog-text);
  font-weight: 700;
  line-height: 1.3;
  margin-top: 1.8em;
  margin-bottom: 0.8em;
}

.open-blog-content p {
  margin-top: 0;
  margin-bottom: 1.4em;
}

.open-blog-content a {
  color: var(--open-blog-primary);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.open-blog-content code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
  background: rgba(255, 255, 255, 0.08);
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--open-blog-badge-text);
}

.open-blog-content blockquote {
  border-left: 4px solid var(--open-blog-primary);
  background: rgba(255, 255, 255, 0.03);
  padding: 12px 20px;
  margin: 1.6em 0;
  border-radius: 0 8px 8px 0;
  color: var(--open-blog-muted);
}

.open-blog-content hr {
  border: none;
  border-top: 1px solid var(--open-blog-border);
  margin: 2.5em 0;
}

/* Code Blocks with Badge & Copy Button */
.open-blog-code {
  background: #0d1117;
  border: 1px solid var(--open-blog-border);
  border-radius: 10px;
  margin: 1.6em 0;
  overflow: hidden;
}

.code-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  background: rgba(255, 255, 255, 0.04);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12px;
  font-weight: 600;
  color: var(--open-blog-muted);
}

.code-header .code-lang {
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.code-header .copy-code-btn {
  background: transparent;
  border: 1px solid var(--open-blog-border);
  color: var(--open-blog-muted);
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.code-header .copy-code-btn:hover {
  color: var(--open-blog-text);
  border-color: var(--open-blog-primary);
}

.open-blog-code pre {
  margin: 0;
  padding: 14px;
  overflow-x: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13.5px;
  line-height: 1.55;
  color: #e6edf3;
}

.open-blog-code pre code {
  background: transparent;
  padding: 0;
  color: inherit;
}

/* Tables */
.open-blog-table-container {
  overflow-x: auto;
  margin: 1.6em 0;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  border: 1px solid var(--open-blog-border);
}

th, td {
  padding: 10px 14px;
  border: 1px solid var(--open-blog-border);
}

th {
  background: rgba(255, 255, 255, 0.05);
  font-weight: 700;
}

tr:nth-child(even) td {
  background: rgba(255, 255, 255, 0.02);
}

/* Lists & Tasks */
ul, ol {
  padding-left: 24px;
  margin: 1.2em 0;
}

li {
  margin-bottom: 0.4em;
}

.task-list-item {
  list-style: none;
  margin-left: -20px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.task-list-item input[type="checkbox"] {
  cursor: default;
}

/* Highlights */
mark, .open-blog-highlight {
  background: var(--open-blog-highlight-bg);
  color: var(--open-blog-highlight-text);
  padding: 1px 4px;
  border-radius: 3px;
}

/* Figures & Images */
figure.open-blog-image {
  margin: 1.8em 0;
  text-align: center;
}

figure.open-blog-image img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  border: 1px solid var(--open-blog-border);
}

figure.open-blog-image figcaption {
  font-size: 12px;
  color: var(--open-blog-muted);
  margin-top: 6px;
}
`;

/**
 * OpenBlogElement (<open-blog>) Custom Web Component
 */
export class OpenBlogElement extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {
  static get observedAttributes() {
    return [
      'src',
      'posts',
      'active-tag',
      'search-query',
      'active-post-id',
      'view',
      'wpm',
      'debounce',
      'theme',
      'layout',
      'posts-per-page',
      'show-search',
      'show-tags',
      'show-reading-time',
      'show-share',
      'allow-html',
      'light-dom',
      'render-mode',
    ];
  }

  constructor() {
    super();
    this.core = new OpenBlogCore();
    this._debounceMs = 250;
    this._debounceTimer = null;
    this._layout = 'grid';
    this._postsPerPage = 10;
    this._showSearch = true;
    this._showTags = true;
    this._showReadingTime = true;
    this._showShare = true;
    this._allowHtml = false;
    this._renderRoot = null;
    this._initialized = false;
  }

  /* ==========================================================================
     Custom Element Lifecycle
     ========================================================================== */

  connectedCallback() {
    if (!this._renderRoot) {
      const isLightDom = this.hasAttribute('light-dom') || this.getAttribute('render-mode') === 'light';
      if (isLightDom) {
        this._renderRoot = this;
      } else if (typeof this.attachShadow === 'function') {
        this._renderRoot = this.shadowRoot || this.attachShadow({ mode: 'open' });
      } else {
        this._renderRoot = this;
      }
    }

    this._readAttributes();

    // Check for inline embedded <script type="text/markdown"> or <script type="application/json">
    this._ingestInlineScripts();

    // Fetch remote source if src attribute provided and no posts loaded yet
    const src = this.getAttribute('src');
    if (src && this.core.posts.length === 0) {
      this.core.fetchUrl(src).then(() => {
        this.render();
      });
    }

    this._initialized = true;
    this.render();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;

    switch (name) {
      case 'src':
        if (this._initialized && newValue) {
          this.core.fetchUrl(newValue).then(() => this.render());
        }
        break;
      case 'posts':
        if (newValue) {
          this.core.loadManifest(newValue);
          if (this._initialized) this.render();
        }
        break;
      case 'active-tag':
        this.core.activeTag = newValue || 'all';
        if (this._initialized) this.render();
        break;
      case 'search-query':
        this.core.searchQuery = newValue || '';
        if (this._initialized) this.render();
        break;
      case 'active-post-id':
        this.core.activePostId = newValue || null;
        if (this._initialized) this.render();
        break;
      case 'wpm':
        this.core.wpm = Number(newValue) || 200;
        break;
      case 'debounce':
        this._debounceMs = Number(newValue) || 250;
        break;
      case 'layout':
        this._layout = newValue === 'list' ? 'list' : 'grid';
        if (this._initialized) this.render();
        break;
      case 'posts-per-page':
        this._postsPerPage = Number(newValue) || 10;
        if (this._initialized) this.render();
        break;
      case 'show-search':
        this._showSearch = newValue !== 'false';
        if (this._initialized) this.render();
        break;
      case 'show-tags':
        this._showTags = newValue !== 'false';
        if (this._initialized) this.render();
        break;
      case 'show-reading-time':
        this._showReadingTime = newValue !== 'false';
        if (this._initialized) this.render();
        break;
      case 'show-share':
        this._showShare = newValue !== 'false';
        if (this._initialized) this.render();
        break;
      case 'allow-html':
        this.core.allowHtml = newValue === 'true';
        break;
    }
  }

  _readAttributes() {
    if (this.hasAttribute('wpm')) this.core.wpm = Number(this.getAttribute('wpm')) || 200;
    if (this.hasAttribute('debounce')) this._debounceMs = Number(this.getAttribute('debounce')) || 250;
    if (this.hasAttribute('active-tag')) this.core.activeTag = this.getAttribute('active-tag') || 'all';
    if (this.hasAttribute('search-query')) this.core.searchQuery = this.getAttribute('search-query') || '';
    if (this.hasAttribute('active-post-id')) this.core.activePostId = this.getAttribute('active-post-id');
    if (this.hasAttribute('layout')) this._layout = this.getAttribute('layout') === 'list' ? 'list' : 'grid';
    if (this.hasAttribute('posts-per-page')) this._postsPerPage = Number(this.getAttribute('posts-per-page')) || 10;
    if (this.hasAttribute('show-search')) this._showSearch = this.getAttribute('show-search') !== 'false';
    if (this.hasAttribute('show-tags')) this._showTags = this.getAttribute('show-tags') !== 'false';
    if (this.hasAttribute('show-reading-time')) this._showReadingTime = this.getAttribute('show-reading-time') !== 'false';
    if (this.hasAttribute('show-share')) this._showShare = this.getAttribute('show-share') !== 'false';
    if (this.hasAttribute('allow-html')) this.core.allowHtml = this.getAttribute('allow-html') === 'true';

    if (this.hasAttribute('posts') && this.core.posts.length === 0) {
      this.core.loadManifest(this.getAttribute('posts'));
    }
  }

  _ingestInlineScripts() {
    // 1. Look for <script type="text/markdown">
    const mdScripts = this.querySelectorAll('script[type="text/markdown"]');
    for (const s of mdScripts) {
      if (s.textContent && s.textContent.trim()) {
        this.core.loadMarkdown(s.textContent.trim());
      }
    }

    // 2. Look for <script type="application/json">
    const jsonScripts = this.querySelectorAll('script[type="application/json"]');
    for (const s of jsonScripts) {
      if (s.textContent && s.textContent.trim()) {
        this.core.loadManifest(s.textContent.trim());
      }
    }
  }

  /* ==========================================================================
     Public Getters & Setters
     ========================================================================== */

  get posts() {
    return this.core.posts;
  }

  set posts(val) {
    this.setPosts(val);
  }

  get activeTag() {
    return this.core.activeTag;
  }

  set activeTag(val) {
    this.filterByTag(val);
  }

  get searchQuery() {
    return this.core.searchQuery;
  }

  set searchQuery(val) {
    this.search(val);
  }

  get activePost() {
    return this.core.getActivePost();
  }

  get view() {
    return this.core.activePostId ? 'article' : 'feed';
  }

  set view(v) {
    if (v === 'feed') {
      this.backToFeed();
    }
  }

  get filteredPosts() {
    return this.core.filterPosts({
      tag: this.core.activeTag,
      query: this.core.searchQuery,
      perPage: 0,
    }).posts;
  }

  get tags() {
    return this.core.getTags();
  }

  get wpm() {
    return this.core.wpm;
  }

  set wpm(val) {
    this.core.wpm = Number(val) || 200;
  }

  get debounce() {
    return this._debounceMs;
  }

  set debounce(val) {
    this._debounceMs = Number(val) || 250;
  }

  get theme() {
    return this.getAttribute('theme') || 'obsidian';
  }

  set theme(val) {
    this.setAttribute('theme', val);
  }

  get layout() {
    return this._layout;
  }

  set layout(val) {
    this._layout = val === 'list' ? 'list' : 'grid';
    this.render();
  }

  /* ==========================================================================
     Public Methods
     ========================================================================== */

  /**
   * Sets posts collection and updates feed view.
   * @param {Array<Object|string>} posts
   */
  setPosts(posts) {
    this.core.setPosts(posts);
    this.render();
  }

  /**
   * Filters feed by selected tag name and dispatches tag-change event.
   * @param {string} tag
   */
  filterByTag(tag) {
    const targetTag = (tag || 'all').toLowerCase();
    this.core.activeTag = targetTag;
    this.core.activePostId = null;

    const count = this.filteredPosts.length;
    this._dispatchEvent('open-blog:tag-change', { tag: targetTag, resultsCount: count });
    this._dispatchEvent('tag-change', { tag: targetTag, resultsCount: count });

    this.render();
  }

  /**
   * Performs search query with 250ms debouncing (or immediate execution).
   * @param {string} query
   * @param {boolean} [immediate=false]
   */
  search(query, immediate = false) {
    const q = query || '';

    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = null;
    }

    const execute = () => {
      this.core.searchQuery = q;
      this.core.activePostId = null;
      const count = this.filteredPosts.length;
      this._dispatchEvent('open-blog:search-change', { query: q, resultsCount: count });
      this._dispatchEvent('search-change', { query: q, resultsCount: count });
      this.render();
    };

    if (immediate || this._debounceMs <= 0) {
      execute();
    } else {
      this._debounceTimer = setTimeout(execute, this._debounceMs);
    }
  }

  /**
   * Opens the full article reader view for a post.
   * @param {string} idOrSlug
   * @returns {boolean}
   */
  openPost(idOrSlug) {
    const success = this.core.openPost(idOrSlug);
    if (success) {
      const post = this.core.getActivePost();
      this._dispatchEvent('open-blog:post-select', { post });
      this._dispatchEvent('post-select', { post });
      this.render();
    }
    return success;
  }

  /**
   * Closes article view and returns to post feed.
   */
  backToFeed() {
    const prevPost = this.core.getActivePost();
    this.core.backToFeed();

    if (prevPost) {
      this._dispatchEvent('open-blog:post-close', { previousPost: prevPost });
      this._dispatchEvent('post-close', { previousPost: prevPost });
    }

    this.render();
  }

  /**
   * Parses markdown string into sanitized HTML.
   * @param {string} markdown
   * @returns {string}
   */
  parseMarkdown(markdown) {
    return parseMarkdown(markdown, { allowHtml: this.core.allowHtml });
  }

  /**
   * Calculates reading time for text.
   * @param {string} text
   * @param {number} [wpm]
   * @returns {{ words: number, minutes: number, text: string }}
   */
  calculateReadingTime(text, wpm) {
    return calculateReadingTime(text, wpm || this.core.wpm);
  }

  /**
   * Triggers native Web Share or opens social share fallback.
   * @param {string} [postId]
   * @param {string} [platform='native']
   * @returns {Promise<boolean>}
   */
  sharePost(postId, platform = 'native') {
    const post = postId ? this.core.getPost(postId) : this.core.getActivePost();
    if (!post) {
      return Promise.resolve(false);
    }

    return this.core.sharePost(post, platform, { element: this }).then(res => {
      this._dispatchEvent('open-blog:share', { post, platform: res.platform, success: res.success });
      this._dispatchEvent('share', { post, platform: res.platform, success: res.success });
      return res.success;
    });
  }

  _dispatchEvent(name, detail) {
    try {
      this.dispatchEvent(
        new CustomEvent(name, {
          bubbles: true,
          composed: true,
          detail,
        })
      );
    } catch (_e) {
      // Catch in test / SSR environments
    }
  }

  /* ==========================================================================
     DOM Rendering Pipeline
     ========================================================================== */

  render() {
    if (!this._renderRoot) return;

    const activePost = this.core.getActivePost();
    const isArticleView = Boolean(activePost);

    let html = '';

    if (isArticleView) {
      html = this._renderArticleView(activePost);
    } else {
      html = this._renderFeedView();
    }

    const isLightDom = this._renderRoot === this;
    if (isLightDom) {
      this._renderRoot.innerHTML = html;
    } else {
      this._renderRoot.innerHTML = `<style>${STYLES}</style><div class="open-blog-container">${html}</div>`;
    }

    this._bindEvents();
  }

  _renderFeedView() {
    const tags = this.core.getTags();
    const activeTag = this.core.activeTag || 'all';
    const query = this.core.searchQuery || '';

    const filterResult = this.core.filterPosts({
      tag: activeTag,
      query: query,
      perPage: this._postsPerPage,
    });

    const posts = filterResult.posts;

    // 1. Header & Search
    let headerHtml = '';
    if (this._showSearch) {
      headerHtml = `
        <div class="open-blog-top-bar">
          <h2 class="open-blog-title">
            <span>Articles & Insights</span>
          </h2>
          <div class="open-blog-search-box">
            <svg class="open-blog-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="text" class="open-blog-search-input" placeholder="Search title, tags, or content..." value="${escapeHtml(query)}" aria-label="Search articles" />
            ${query ? `<button class="open-blog-search-clear" type="button" title="Clear search">✕</button>` : ''}
          </div>
        </div>
      `;
    }

    // 2. Tag Filter Pills Bar
    let tagsHtml = '';
    if (this._showTags && tags.length > 1) {
      tagsHtml = `
        <div class="open-blog-tags-bar" role="tablist" aria-label="Article categories">
          ${tags.map(t => {
            const isActive = t.name.toLowerCase() === activeTag.toLowerCase();
            return `
              <button class="open-blog-tag-pill ${isActive ? 'active' : ''}" type="button" data-tag="${escapeHtml(t.name)}" aria-pressed="${isActive}">
                <span>${escapeHtml(t.label)}</span>
                <span class="open-blog-tag-count">${t.count}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    // 3. Post Feed Cards
    let cardsHtml = '';
    if (posts.length === 0) {
      cardsHtml = `
        <div class="open-blog-empty">
          <h3>No articles found</h3>
          <p>No articles match your current search query or tag filter.</p>
          <button class="open-blog-clear-btn" type="button">Reset Filters</button>
        </div>
      `;
    } else {
      const layoutClass = this._layout === 'list' ? 'list-layout' : '';
      cardsHtml = `
        <div class="open-blog-feed ${layoutClass}">
          ${posts.map(p => this._renderCard(p)).join('')}
        </div>
      `;
    }

    return `
      <div class="open-blog-header">
        ${headerHtml}
        ${tagsHtml}
      </div>
      ${cardsHtml}
    `;
  }

  _renderCard(post) {
    const titleHtml = post._titleHighlight || escapeHtml(post.title);
    const summaryHtml = post._summaryHighlight || escapeHtml(post.summary);
    const readingTimeHtml = this._showReadingTime
      ? `<span class="open-blog-reading-badge">${escapeHtml(post.readingTimeFormatted || post.readingTime?.text || '1 min read')}</span>`
      : '';

    const coverHtml = post.image
      ? `<img class="open-blog-card-cover" src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy" />`
      : '';

    const metaParts = [];
    if (post.date) metaParts.push(`<span>${escapeHtml(post.date)}</span>`);
    if (post.author) metaParts.push(`<span>by ${escapeHtml(post.author)}</span>`);

    return `
      <article class="open-blog-card" data-post-id="${escapeHtml(post.slug || post.id)}" tabindex="0" role="button" aria-label="${escapeHtml(post.title)}">
        ${coverHtml}
        <div class="open-blog-card-body">
          <div class="open-blog-card-meta">
            ${readingTimeHtml}
            ${metaParts.join(' • ')}
          </div>
          <h3 class="open-blog-card-title">${titleHtml}</h3>
          <p class="open-blog-card-summary">${summaryHtml}</p>
          <div class="open-blog-card-footer">
            <div class="open-blog-card-tags">
              ${(post.tags || []).slice(0, 3).map(t => `<span class="open-blog-card-tag">#${escapeHtml(t)}</span>`).join('')}
            </div>
            <span class="open-blog-card-read-link">Read article →</span>
          </div>
        </div>
      </article>
    `;
  }

  _renderArticleView(post) {
    const readingBadge = this._showReadingTime
      ? `<span class="open-blog-reading-badge">${escapeHtml(post.readingTimeFormatted || post.readingTime?.text || '1 min read')}</span>`
      : '';

    const metaParts = [];
    if (post.author) metaParts.push(`<span>By ${escapeHtml(post.author)}</span>`);
    if (post.date) metaParts.push(`<span>Published ${escapeHtml(post.date)}</span>`);

    const coverHtml = post.image
      ? `<img class="open-blog-article-cover" src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" />`
      : '';

    // Share Triggers Bar
    let shareHtml = '';
    if (this._showShare) {
      shareHtml = `
        <div class="open-blog-share-bar" aria-label="Share article">
          <span class="open-blog-share-label">Share:</span>
          <button class="open-blog-share-btn" type="button" data-share="twitter" title="Share on Twitter / X">
            <span>Twitter/X</span>
          </button>
          <button class="open-blog-share-btn" type="button" data-share="linkedin" title="Share on LinkedIn">
            <span>LinkedIn</span>
          </button>
          <button class="open-blog-share-btn" type="button" data-share="facebook" title="Share on Facebook">
            <span>Facebook</span>
          </button>
          <button class="open-blog-share-btn" type="button" data-share="whatsapp" title="Share via WhatsApp">
            <span>WhatsApp</span>
          </button>
          <button class="open-blog-share-btn copy-link-btn" type="button" data-share="copy" title="Copy share link">
            <span>Copy Link</span>
            <span class="open-blog-copy-tooltip">Copied! ✓</span>
          </button>
        </div>
      `;
    }

    return `
      <div class="open-blog-article-view">
        <button class="open-blog-back-btn" type="button" aria-label="Back to article feed">
          <span>← Back to all posts</span>
        </button>
        <header class="open-blog-article-header">
          <h1 class="open-blog-article-title">${escapeHtml(post.title)}</h1>
          <div class="open-blog-article-meta">
            ${readingBadge}
            ${metaParts.join(' • ')}
          </div>
          ${shareHtml}
        </header>
        ${coverHtml}
        <div class="open-blog-content">
          ${post.html || ''}
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     Event Binding
     ========================================================================== */

  _bindEvents() {
    if (!this._renderRoot) return;

    // 1. Search Input Binding
    const searchInput = this._renderRoot.querySelector('.open-blog-search-input');
    if (searchInput) {
      searchInput.oninput = (e) => {
        this.search(e.target.value, false);
      };
      searchInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          this.search(e.target.value, true);
        }
      };
    }

    // 2. Search Clear Button
    const searchClear = this._renderRoot.querySelector('.open-blog-search-clear');
    if (searchClear) {
      searchClear.onclick = () => {
        this.search('', true);
      };
    }

    // 3. Reset Filters Button
    const resetBtn = this._renderRoot.querySelector('.open-blog-clear-btn');
    if (resetBtn) {
      resetBtn.onclick = () => {
        this.core.activeTag = 'all';
        this.search('', true);
      };
    }

    // 4. Tag Filter Pills
    const tagPills = this._renderRoot.querySelectorAll('.open-blog-tag-pill');
    for (const pill of tagPills) {
      pill.onclick = (e) => {
        e.preventDefault();
        const tag = pill.getAttribute('data-tag');
        this.filterByTag(tag);
      };
    }

    // 5. Article Cards Click & Keyboard
    const cards = this._renderRoot.querySelectorAll('.open-blog-card');
    for (const card of cards) {
      const postId = card.getAttribute('data-post-id');
      card.onclick = () => {
        this.openPost(postId);
      };
      card.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.openPost(postId);
        }
      };
    }

    // 6. Back Button
    const backBtn = this._renderRoot.querySelector('.open-blog-back-btn');
    if (backBtn) {
      backBtn.onclick = () => {
        this.backToFeed();
      };
    }

    // 7. Share Triggers
    const shareBtns = this._renderRoot.querySelectorAll('.open-blog-share-btn');
    for (const btn of shareBtns) {
      btn.onclick = (e) => {
        e.stopPropagation();
        const platform = btn.getAttribute('data-share');
        if (platform === 'copy') {
          this.sharePost(undefined, 'copy').then(() => {
            const tooltip = btn.querySelector('.open-blog-copy-tooltip');
            if (tooltip) {
              tooltip.classList.add('show');
              setTimeout(() => tooltip.classList.remove('show'), 2000);
            }
          });
        } else {
          this.sharePost(undefined, platform);
        }
      };
    }

    // 8. Fenced Code Block Copy Buttons
    const codeCopyBtns = this._renderRoot.querySelectorAll('.copy-code-btn');
    for (const btn of codeCopyBtns) {
      btn.onclick = (e) => {
        e.stopPropagation();
        const code = btn.getAttribute('data-code') || '';
        copyToClipboard(code).then(() => {
          const originalText = btn.textContent;
          btn.textContent = 'Copied! ✓';
          setTimeout(() => {
            btn.textContent = originalText;
          }, 2000);
        });
      };
    }
  }
}

// Auto-register custom element if in browser environment
if (typeof window !== 'undefined' && typeof customElements !== 'undefined' && !customElements.get('open-blog')) {
  customElements.define('open-blog', OpenBlogElement);
}

export { OpenBlogElement as OpenBlog };
