/**
 * OpenBlog Share Triggers & Social Fallbacks
 * Zero-dependency Web Share API coordinator with fallbacks for:
 * - Twitter / X
 * - LinkedIn
 * - Facebook
 * - WhatsApp
 * - Clipboard Copy with fallback for non-secure contexts
 */

/**
 * Builds a canonical or fallback share URL for a blog post.
 * @param {Object} post
 * @param {string} [baseUrl]
 * @returns {string}
 */
export function getShareUrl(post, baseUrl) {
  if (!post) return '';
  if (post.url) return post.url;

  if (baseUrl) {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const param = encodeURIComponent(post.slug || post.id || '');
    return `${cleanBase}?post=${param}`;
  }

  if (typeof window !== 'undefined' && window.location) {
    const origin = window.location.origin || '';
    const pathname = window.location.pathname || '';
    const param = encodeURIComponent(post.slug || post.id || '');
    return `${origin}${pathname}?post=${param}`;
  }

  return `https://convertix.studio/blog?post=${encodeURIComponent(post.slug || post.id || '')}`;
}

/**
 * Generates direct share URLs for popular social networks.
 * @param {Object} post
 * @param {string} shareUrl
 * @returns {Object}
 */
export function getSocialShareLinks(post, shareUrl) {
  const title = (post && post.title) ? post.title : '';
  const summary = (post && post.summary) ? post.summary : '';
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);
  const encodedSummary = encodeURIComponent(summary);
  const encodedText = encodeURIComponent(`${title} - ${shareUrl}`);

  return {
    twitter: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    whatsapp: `https://api.whatsapp.com/send?text=${encodedText}`,
    email: `mailto:?subject=${encodedTitle}&body=${encodedSummary}%0A%0A${encodedUrl}`,
  };
}

/**
 * Internal fallback using hidden textarea & document.execCommand('copy')
 * for non-secure contexts (e.g. plain HTTP or IP address hosting).
 * @param {string} text
 * @returns {boolean}
 */
function fallbackCopy(text) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return true;
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();

    const successful = document.execCommand('copy');
    document.body.removeChild(textarea);
    return Boolean(successful);
  } catch (e) {
    return false;
  }
}

/**
 * Robust copy-to-clipboard function supporting both modern navigator.clipboard
 * and legacy execCommand fallback for non-secure contexts (HTTP/IP).
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export function copyToClipboard(text) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(true); // Headless environment no-op
  }

  // Modern asynchronous Clipboard API (available in secure contexts: HTTPS/localhost)
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => fallbackCopy(text)
    );
  }

  return Promise.resolve(fallbackCopy(text));
}

/**
 * Triggers native Web Share API or opens appropriate social fallback modal.
 * @param {Object} post
 * @param {string} [platform='native']
 * @param {Object} [options={}]
 * @param {HTMLElement} [options.element]
 * @param {string} [options.baseUrl]
 * @returns {Promise<{ success: boolean, platform: string, error?: string }>}
 */
export function sharePost(post, platform = 'native', options = {}) {
  if (!post) {
    return Promise.resolve({ success: false, platform, error: 'No post provided' });
  }

  const shareUrl = getShareUrl(post, options.baseUrl);
  const normPlatform = String(platform).toLowerCase();

  const dispatchEvents = (success, activePlatform, errorMsg) => {
    if (options.element && typeof options.element.dispatchEvent === 'function') {
      const payload = {
        bubbles: true,
        composed: true,
        detail: { post, platform: activePlatform, shareUrl, success },
      };
      try {
        options.element.dispatchEvent(new CustomEvent('open-blog:share', payload));
        options.element.dispatchEvent(new CustomEvent('share', payload));
      } catch (_e) {
        // Ignore event dispatch errors in mocked test environments
      }
    }
    return { success, platform: activePlatform, error: errorMsg };
  };

  // 1. Native Web Share API
  if (normPlatform === 'native' || normPlatform === 'auto') {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      return navigator.share({
        title: post.title,
        text: post.summary || post.title,
        url: shareUrl,
      }).then(
        () => dispatchEvents(true, 'native', null),
        (err) => {
          if (err && err.name === 'AbortError') {
            return { success: false, platform: 'native', error: 'Share cancelled by user' };
          }
          return copyToClipboard(shareUrl).then(ok => dispatchEvents(ok, 'copy', null));
        }
      );
    }
    // Fallback to copy link if Web Share API is not supported on this device
    return copyToClipboard(shareUrl).then(ok => dispatchEvents(ok, 'copy', null));
  }

  // 2. Clipboard Copy
  if (normPlatform === 'copy' || normPlatform === 'clipboard') {
    return copyToClipboard(shareUrl).then(ok => dispatchEvents(ok, 'copy', null));
  }

  // 3. Social Media Links
  const links = getSocialShareLinks(post, shareUrl);
  const targetUrl = links[normPlatform];

  if (targetUrl) {
    let success = false;
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      const popup = window.open(targetUrl, '_blank', 'noopener,noreferrer,width=640,height=520');
      success = Boolean(popup);
    } else {
      success = true;
    }
    return Promise.resolve(dispatchEvents(success, normPlatform, null));
  }

  return Promise.resolve(dispatchEvents(false, normPlatform, `Unsupported share platform: ${platform}`));
}
