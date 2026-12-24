/**
 * OpenBlog Core (Headless)
 * Pure JavaScript zero-database static markdown publishing engine,
 * live multi-token client-side search engine, tag filtering frequency map,
 * reading time calculation, and post lifecycle manager.
 * Zero external dependencies, 100% Node.js programmatic testability.
 */

import {
  parseMarkdown,
  extractFrontmatter,
  stripMarkdown,
  slugify,
  escapeHtml,
} from './parser.js';
import { getShareUrl, getSocialShareLinks, copyToClipboard, sharePost } from './share.js';

/**
 * Calculates deterministic reading time based on ~200 words per minute.
 * Strips code blocks, inline code, markdown syntax, and HTML tags before tallying words.
 *
 * @param {string} text - Raw markdown or plain text
 * @param {number} [wpm=200] - Words per minute silent reading speed
 * @returns {{ words: number, minutes: number, text: string }}
 */
export function calculateReadingTime(text, wpm = 200) {
  if (!text || typeof text !== 'string') {
    return { words: 0, minutes: 1, text: '1 min read' };
  }

  const speed = Math.max(1, Number(wpm) || 200);
  const plainText = stripMarkdown(text);

  if (!plainText) {
    return { words: 0, minutes: 1, text: '1 min read' };
  }

  const words = plainText.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / speed));

  return {
    words,
    minutes,
    text: `${minutes} min read`,
  };
}

/**
 * Highlights search query tokens in text by wrapping matches with <mark> tags.
 * @param {string} text
 * @param {string[]} tokens
 * @param {string} [className='open-blog-highlight']
 * @returns {string}
 */
export function highlightTokens(text, tokens, className = 'open-blog-highlight') {
  if (!text) return '';
  if (!tokens || !tokens.length) return escapeHtml(text);

  let escaped = escapeHtml(text);
  for (const token of tokens) {
    if (!token) continue;
    const escapedToken = escapeHtml(token).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedToken})`, 'gi');
    escaped = escaped.replace(regex, `<mark class="${className}">$1</mark>`);
  }
  return escaped;
}

/**
 * Formats a raw tag slug into a displayable capitalized label.
 * @param {string} tag
 * @returns {string}
 */
export function formatTagLabel(tag) {
  if (!tag) return '';
  if (tag.toLowerCase() === 'all') return 'All Posts';
  if (tag.toLowerCase() === 'seo') return 'SEO';
  if (tag.toLowerCase() === 'ai') return 'AI';
  if (tag.toLowerCase() === 'api') return 'API';
  if (tag.toLowerCase() === 'ui') return 'UI';

  return tag
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
}

/**
 * OpenBlogCore Class
 * Headless blog engine managing post manifests, search index, tag frequency map,
 * and article state.
 */
export class OpenBlogCore {
  /**
   * @param {Object} [options={}]
   * @param {Array<Object|string>} [options.posts]
   * @param {number} [options.wpm=200]
   * @param {string} [options.activeTag='all']
   * @param {string} [options.searchQuery='']
   * @param {string} [options.activePostId=null]
   * @param {boolean} [options.allowHtml=false]
   * @param {string} [options.baseUrl='']
   */
  constructor(options = {}) {
    this.wpm = Number(options.wpm) || 200;
    this.activeTag = options.activeTag || 'all';
    this.searchQuery = options.searchQuery || '';
    this.activePostId = options.activePostId || null;
    this.allowHtml = Boolean(options.allowHtml);
    this.baseUrl = options.baseUrl || '';
    this.posts = [];

    if (Array.isArray(options.posts)) {
      this.setPosts(options.posts);
    }
  }

  /* ==========================================================================
     Post Ingestion & Normalization
     ========================================================================== */

  /**
   * Ingests an array of raw post objects or markdown strings.
   * @param {Array<Object|string>} rawPosts
   */
  setPosts(rawPosts) {
    if (!Array.isArray(rawPosts)) {
      this.posts = [];
      return;
    }

    this.posts = rawPosts
      .map((p, idx) => this.normalizePost(p, idx))
      .filter(Boolean);
  }

  /**
   * Alias for setPosts
   * @param {Array<Object|string>} rawPosts
   */
  loadPosts(rawPosts) {
    this.setPosts(rawPosts);
  }

  /**
   * Normalizes a single post input (object or markdown string) into standard BlogPost model.
   * @param {Object|string} raw
   * @param {number} [fallbackIndex=0]
   * @returns {Object}
   */
  normalizePost(raw, fallbackIndex = 0) {
    if (!raw) return null;

    let title = '';
    let content = '';
    let summary = '';
    let tags = [];
    let date = '';
    let author = '';
    let image = '';
    let id = '';
    let slug = '';
    let customUrl = '';
    let rawFrontmatter = {};

    // 1. If raw is markdown string
    if (typeof raw === 'string') {
      const extracted = extractFrontmatter(raw);
      rawFrontmatter = extracted.frontmatter;
      content = extracted.body;

      title = rawFrontmatter.title || `Post ${fallbackIndex + 1}`;
      summary = rawFrontmatter.summary || rawFrontmatter.description || rawFrontmatter.excerpt || '';
      tags = rawFrontmatter.tags || [];
      date = rawFrontmatter.date || '';
      author = rawFrontmatter.author || '';
      image = rawFrontmatter.image || rawFrontmatter.coverImage || rawFrontmatter.thumbnail || '';
      id = String(rawFrontmatter.id || `post-${fallbackIndex + 1}`);
      slug = rawFrontmatter.slug || slugify(title) || id;
      customUrl = rawFrontmatter.url || '';
    }
    // 2. If raw is post object
    else if (typeof raw === 'object') {
      let rawContent = raw.content || raw.markdown || raw.body || '';
      const extracted = extractFrontmatter(rawContent);
      rawFrontmatter = Object.assign({}, extracted.frontmatter, raw);
      content = extracted.body;

      title = String(raw.title || rawFrontmatter.title || `Post ${fallbackIndex + 1}`);
      summary = String(raw.summary || raw.description || raw.excerpt || rawFrontmatter.summary || '');
      date = String(raw.date || rawFrontmatter.date || '');
      author = String(raw.author || rawFrontmatter.author || '');
      image = String(raw.image || raw.coverImage || raw.thumbnail || rawFrontmatter.image || '');
      customUrl = String(raw.url || rawFrontmatter.url || '');

      id = String(raw.id != null ? raw.id : (rawFrontmatter.id != null ? rawFrontmatter.id : `post-${fallbackIndex + 1}`));
      slug = String(raw.slug || rawFrontmatter.slug || slugify(title) || id);

      if (raw.tags) {
        tags = Array.isArray(raw.tags) ? raw.tags : String(raw.tags).split(',').map(t => t.trim());
      } else if (rawFrontmatter.tags) {
        tags = Array.isArray(rawFrontmatter.tags) ? rawFrontmatter.tags : String(rawFrontmatter.tags).split(',').map(t => t.trim());
      }
    }

    // Auto-generate summary from content if missing
    if (!summary && content) {
      const plain = stripMarkdown(content);
      summary = plain.length > 160 ? plain.slice(0, 157).trim() + '...' : plain;
    }

    // Parse Markdown to sanitized HTML
    const html = parseMarkdown(content, { allowHtml: this.allowHtml });

    // Calculate reading time
    const readingTime = calculateReadingTime(content, this.wpm);

    // Normalize tags: lowercased, trimmed, unique
    const normalizedTags = Array.from(
      new Set(
        tags
          .map(t => String(t).trim().toLowerCase())
          .filter(Boolean)
      )
    );

    return {
      id,
      slug,
      title,
      summary,
      content,
      html,
      tags: normalizedTags,
      date,
      author,
      image,
      readingTime,
      readingTimeFormatted: readingTime.text,
      url: customUrl,
      rawFrontmatter,
    };
  }

  /**
   * Ingests single markdown document and appends or updates post.
   * @param {string} markdown
   * @param {Object} [defaults={}]
   * @returns {Object}
   */
  loadMarkdown(markdown, defaults = {}) {
    const post = this.normalizePost(markdown, this.posts.length);
    if (!post) return null;

    if (defaults.id) post.id = String(defaults.id);
    if (defaults.slug) post.slug = String(defaults.slug);

    const existingIdx = this.posts.findIndex(p => p.id === post.id || p.slug === post.slug);
    if (existingIdx >= 0) {
      this.posts[existingIdx] = post;
    } else {
      this.posts.unshift(post);
    }

    return post;
  }

  /**
   * Ingests JSON manifest string or array of posts.
   * @param {string|Array} manifest
   */
  loadManifest(manifest) {
    if (typeof manifest === 'string') {
      try {
        const parsed = JSON.parse(manifest);
        this.setPosts(Array.isArray(parsed) ? parsed : (parsed.posts || []));
      } catch (err) {
        console.error('OpenBlogCore: Failed to parse manifest JSON:', err);
      }
    } else if (Array.isArray(manifest)) {
      this.setPosts(manifest);
    } else if (manifest && Array.isArray(manifest.posts)) {
      this.setPosts(manifest.posts);
    }
  }

  /**
   * Asynchronously fetches a remote manifest (.json) or markdown (.md) document.
   * @param {string} url
   * @returns {Promise<Array<Object>>}
   */
  fetchUrl(url) {
    if (!url || typeof fetch !== 'function') {
      return Promise.resolve(this.posts);
    }

    return fetch(url)
      .then(response => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }
        const contentType = (response.headers && response.headers.get('content-type')) || '';
        return response.text().then(text => ({ text, contentType }));
      })
      .then(({ text, contentType }) => {
        if (url.endsWith('.json') || contentType.includes('application/json')) {
          this.loadManifest(text);
        } else {
          // Treat as single markdown article
          const fallbackSlug = url.split('/').pop().replace(/\.[^/.]+$/, '');
          this.loadMarkdown(text, { id: fallbackSlug, slug: fallbackSlug });
        }
        return this.posts;
      })
      .catch(err => {
        console.error(`OpenBlogCore: Error fetching remote blog source from ${url}:`, err);
        return this.posts;
      });
  }

  /* ==========================================================================
     Tag Frequency Mapping
     ========================================================================== */

  /**
   * Compiles dynamic tag frequency map across all loaded posts.
   * Always includes 'all' as the first element with total posts count.
   * Remaining tags are sorted by count descending, then alphabetically.
   *
   * @returns {Array<{ name: string, label: string, count: number }>}
   */
  getTags() {
    const counts = new Map();

    for (const post of this.posts) {
      if (Array.isArray(post.tags)) {
        for (const tag of post.tags) {
          const lower = tag.toLowerCase();
          counts.set(lower, (counts.get(lower) || 0) + 1);
        }
      }
    }

    const tagList = [
      { name: 'all', label: 'All Posts', count: this.posts.length },
    ];

    const sortedTags = Array.from(counts.entries()).sort((a, b) => {
      // Sort by count descending
      if (b[1] !== a[1]) return b[1] - a[1];
      // Alphabetical secondary sort
      return a[0].localeCompare(b[0]);
    });

    for (const [name, count] of sortedTags) {
      tagList.push({
        name,
        label: formatTagLabel(name),
        count,
      });
    }

    return tagList;
  }

  /* ==========================================================================
     Multi-Token Live Search Engine with Scoring & Highlighting
     ========================================================================== */

  /**
   * Executes multi-token search across title, tags, summary, and content.
   * Uses weighted scoring: title (3x), tags (2x), summary (2x), content (1x).
   * Enforces AND semantics: all query tokens must match.
   * Generates _titleHighlight and _summaryHighlight containing <mark> elements.
   *
   * @param {string} query
   * @param {Array<Object>} [postsToSearch]
   * @returns {Array<Object>}
   */
  search(query, postsToSearch = this.posts) {
    if (!query || !query.trim()) {
      return postsToSearch.map(p => Object.assign({}, p, {
        _score: 0,
        _titleHighlight: escapeHtml(p.title),
        _summaryHighlight: escapeHtml(p.summary),
      }));
    }

    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const scored = [];

    for (const post of postsToSearch) {
      const titleLower = post.title.toLowerCase();
      const summaryLower = post.summary.toLowerCase();
      const tagsLower = post.tags.map(t => t.toLowerCase()).join(' ');
      const contentLower = (post.content || '').toLowerCase();

      // Check AND condition: all tokens must be present in at least one field
      const matchesAllTokens = tokens.every(token => {
        return (
          titleLower.includes(token) ||
          summaryLower.includes(token) ||
          tagsLower.includes(token) ||
          contentLower.includes(token)
        );
      });

      if (!matchesAllTokens) continue;

      // Compute relevance score
      let score = 0;
      for (const token of tokens) {
        if (titleLower.includes(token)) score += 3;
        if (summaryLower.includes(token)) score += 2;
        if (tagsLower.includes(token)) score += 2;
        if (contentLower.includes(token)) score += 1;
      }

      // Exact title substring bonus
      if (titleLower.includes(query.trim().toLowerCase())) {
        score += 5;
      }

      scored.push(Object.assign({}, post, {
        _score: score,
        _titleHighlight: highlightTokens(post.title, tokens),
        _summaryHighlight: highlightTokens(post.summary, tokens),
      }));
    }

    // Sort by score descending
    scored.sort((a, b) => b._score - a._score);
    return scored;
  }

  /* ==========================================================================
     Filtering, Sorting & Pagination
     ========================================================================== */

  /**
   * Filters, sorts, and optionally paginates blog posts.
   * @param {Object} [options={}]
   * @param {string} [options.tag]
   * @param {string} [options.query]
   * @param {string} [options.sort='date-desc']
   * @param {number} [options.page=1]
   * @param {number} [options.perPage=10]
   * @returns {{ posts: Array<Object>, total: number, page: number, perPage: number, totalPages: number, tag: string, query: string }}
   */
  filterPosts(options = {}) {
    const tag = (options.tag != null ? options.tag : this.activeTag).toLowerCase();
    const query = options.query != null ? options.query : this.searchQuery;
    const sort = options.sort || 'date-desc';
    const page = Math.max(1, Number(options.page) || 1);
    const perPage = Number(options.perPage) != null ? Number(options.perPage) : 10;

    let pool = [...this.posts];

    // 1. Tag filter
    if (tag && tag !== 'all') {
      pool = pool.filter(p => Array.isArray(p.tags) && p.tags.includes(tag));
    }

    // 2. Search query filter & scoring
    let results = [];
    if (query && query.trim()) {
      results = this.search(query, pool);
    } else {
      results = pool.map(p => Object.assign({}, p, {
        _score: 0,
        _titleHighlight: escapeHtml(p.title),
        _summaryHighlight: escapeHtml(p.summary),
      }));

      // 3. Sorting (only when search query is empty; search uses relevance score)
      switch (sort) {
        case 'date-asc':
          results.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
          break;
        case 'title-asc':
          results.sort((a, b) => a.title.localeCompare(b.title));
          break;
        case 'title-desc':
          results.sort((a, b) => b.title.localeCompare(a.title));
          break;
        case 'reading-time-asc':
          results.sort((a, b) => a.readingTime.minutes - b.readingTime.minutes);
          break;
        case 'reading-time-desc':
          results.sort((a, b) => b.readingTime.minutes - a.readingTime.minutes);
          break;
        case 'date-desc':
        default:
          results.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          break;
      }
    }

    const total = results.length;
    let paginated = results;

    // 4. Pagination
    if (perPage > 0) {
      const startIndex = (page - 1) * perPage;
      paginated = results.slice(startIndex, startIndex + perPage);
    }

    const totalPages = perPage > 0 ? Math.max(1, Math.ceil(total / perPage)) : 1;

    return {
      posts: paginated,
      total,
      page,
      perPage,
      totalPages,
      tag,
      query,
    };
  }

  /* ==========================================================================
     Article View State Management
     ========================================================================== */

  /**
   * Finds a post by its ID or slug.
   * @param {string} idOrSlug
   * @returns {Object|null}
   */
  getPost(idOrSlug) {
    if (!idOrSlug) return null;
    const target = String(idOrSlug).toLowerCase();
    return (
      this.posts.find(p => p.id === target || p.slug.toLowerCase() === target) ||
      null
    );
  }

  /**
   * Selects an active article to view.
   * @param {string} idOrSlug
   * @returns {boolean} True if post found and selected, false otherwise.
   */
  openPost(idOrSlug) {
    const post = this.getPost(idOrSlug);
    if (post) {
      this.activePostId = post.id;
      return true;
    }
    return false;
  }

  /**
   * Closes active article and returns to feed view.
   */
  backToFeed() {
    this.activePostId = null;
  }

  /**
   * Gets the currently active article or null.
   * @returns {Object|null}
   */
  getActivePost() {
    return this.getPost(this.activePostId);
  }

  /* ==========================================================================
     Share Triggers Integration
     ========================================================================== */

  /**
   * Gets the share URL for a post.
   * @param {Object|string} postOrId
   * @returns {string}
   */
  getShareUrl(postOrId) {
    const post = typeof postOrId === 'string' ? this.getPost(postOrId) : postOrId;
    return getShareUrl(post, this.baseUrl);
  }

  /**
   * Triggers sharing for a post.
   * @param {Object|string} postOrId
   * @param {string} [platform='native']
   * @param {Object} [options={}]
   * @returns {Promise<{ success: boolean, platform: string, error?: string }>}
   */
  sharePost(postOrId, platform = 'native', options = {}) {
    const post = typeof postOrId === 'string' ? this.getPost(postOrId) : postOrId;
    return sharePost(post, platform, Object.assign({}, options, { baseUrl: this.baseUrl }));
  }

  /**
   * Copies share link to clipboard.
   * @param {Object|string} postOrId
   * @returns {Promise<boolean>}
   */
  copyShareLink(postOrId) {
    const url = this.getShareUrl(postOrId);
    return copyToClipboard(url);
  }
}
