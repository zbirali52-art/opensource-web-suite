/**
 * OpenSource Web Suite (OpenSuite)
 * Zero-dependency developer micro-libraries & web components.
 * Drop-in, zero-subscription alternatives to proprietary platforms.
 */

// OpenBook module
import { OpenBookElement, OpenBookElement as OpenBook } from './book/element.js';
import { OpenBookCore, formatPrice, sanitizePhone } from './book/core.js';
import {
  getUserTimezone,
  isValidTimezone,
  getTimezoneParts,
  parseLocalToUtc,
  getTimezoneOffsetMinutes,
  getCompactUtcIso,
  formatSlotLabel,
  formatDate,
} from './book/timezone.js';
import {
  generateIcs as createBookIcs,
  escapeIcsText as escapeBookIcsText,
  foldIcsLine as foldBookIcsLine,
  getUtf8ByteLength as getBookUtf8ByteLength,
  generateUid as generateBookUid,
  downloadIcsFile,
} from './book/ics.js';

// OpenForms module
import { OpenFormsElement, OpenFormsElement as OpenForms } from './forms/element.js';
import {
  OpenFormsCore,
  evaluateCondition,
  validateFile,
  simulateFileUpload,
} from './forms/core.js';
import {
  validateValue,
  validateForm,
  EMAIL_REGEX,
  PHONE_REGEX,
  URL_REGEX,
} from './forms/validation.js';
import {
  serializeNetlify,
  serializeWebhook,
  serializeWhatsApp,
} from './forms/submission.js';

// OpenStore module
import { OpenStoreElement, OpenStoreElement as OpenStore } from './store/element.js';
import { OpenStoreCore } from './store/core.js';
import {
  CouponEngine,
  formatCurrency,
  dollarsToCents,
  toCents,
} from './store/coupon.js';
import {
  generateOrderReference,
  generateWhatsAppOrderText,
  generateWhatsAppCheckoutUrl,
  generateStripePayload,
  generateReceiptHtml,
} from './store/receipt.js';

// OpenBlog module
import { OpenBlogElement, OpenBlogElement as OpenBlog } from './blog/element.js';
import {
  OpenBlogCore,
  calculateReadingTime,
  highlightTokens,
  formatTagLabel,
} from './blog/core.js';
import {
  parseMarkdown,
  extractFrontmatter,
  stripMarkdown,
  slugify,
  escapeHtml,
  sanitizeUrl,
  sanitizeHtml,
} from './blog/parser.js';
import {
  getShareUrl,
  getSocialShareLinks,
  copyToClipboard,
  sharePost,
} from './blog/share.js';

// OpenEvents module
import { OpenEventsElement, OpenEventsElement as OpenEvents } from './events/element.js';
import { OpenEventsCore } from './events/core.js';
import {
  formatUtcIsoDate,
  escapeIcsText as escapeEventIcsText,
  foldIcsLine as foldEventIcsLine,
  generateEventUid,
  generateGoogleCalendarUrl,
  generateIcsContent,
  downloadIcsFile as downloadEventIcsFile,
} from './events/calendar.js';
import {
  generatePassId,
  generateSvgBarcode,
  createAttendeePass,
  generatePassHtml,
} from './events/pass.js';

// Export named entities as specified in interface contract
export {
  // Primary 10 core classes and web components
  OpenBook,
  OpenBookCore,
  OpenForms,
  OpenFormsCore,
  OpenStore,
  OpenStoreCore,
  OpenBlog,
  OpenBlogCore,
  OpenEvents,
  OpenEventsCore,

  // Explicit Element classes
  OpenBookElement,
  OpenFormsElement,
  OpenStoreElement,
  OpenBlogElement,
  OpenEventsElement,

  // OpenBook utilities
  formatPrice,
  sanitizePhone,
  getUserTimezone,
  isValidTimezone,
  getTimezoneParts,
  parseLocalToUtc,
  getTimezoneOffsetMinutes,
  getCompactUtcIso,
  formatSlotLabel,
  formatDate,
  createBookIcs,
  escapeBookIcsText,
  foldBookIcsLine,
  getBookUtf8ByteLength,
  generateBookUid,
  downloadIcsFile,

  // OpenForms utilities
  evaluateCondition,
  validateFile,
  simulateFileUpload,
  validateValue,
  validateForm,
  EMAIL_REGEX,
  PHONE_REGEX,
  URL_REGEX,
  serializeNetlify,
  serializeWebhook,
  serializeWhatsApp,

  // OpenStore utilities
  CouponEngine,
  formatCurrency,
  dollarsToCents,
  toCents,
  generateOrderReference,
  generateWhatsAppOrderText,
  generateWhatsAppCheckoutUrl,
  generateStripePayload,
  generateReceiptHtml,

  // OpenBlog utilities
  calculateReadingTime,
  highlightTokens,
  formatTagLabel,
  parseMarkdown,
  extractFrontmatter,
  stripMarkdown,
  slugify,
  escapeHtml,
  sanitizeUrl,
  sanitizeHtml,
  getShareUrl,
  getSocialShareLinks,
  copyToClipboard,
  sharePost,

  // OpenEvents utilities
  formatUtcIsoDate,
  escapeEventIcsText,
  foldEventIcsLine,
  generateEventUid,
  generateGoogleCalendarUrl,
  generateIcsContent,
  downloadEventIcsFile,
  generatePassId,
  generateSvgBarcode,
  createAttendeePass,
  generatePassHtml,
};

// Default export aggregating the full suite
const OpenSuite = {
  OpenBook,
  OpenBookCore,
  OpenForms,
  OpenFormsCore,
  OpenStore,
  OpenStoreCore,
  OpenBlog,
  OpenBlogCore,
  OpenEvents,
  OpenEventsCore,
  OpenBookElement,
  OpenFormsElement,
  OpenStoreElement,
  OpenBlogElement,
  OpenEventsElement,
};

export default OpenSuite;
