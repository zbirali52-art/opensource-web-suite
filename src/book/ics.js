/**
 * OpenBook RFC 5545 iCalendar (.ics) Generator
 * Strictly adheres to RFC 5545 specification:
 * - CRLF line breaks (\r\n)
 * - 75-octet line folding with single whitespace continuation
 * - Character escaping (\, ;, ,, \n)
 * - ISO 8601 UTC timestamps (YYYYMMDDTHHmmssZ)
 */

import { getCompactUtcIso } from './timezone.js';

/**
 * Escapes text according to RFC 5545 Section 3.3.11.
 * Characters to escape: backslash (\), semicolon (;), comma (,), and newline.
 * @param {string} text
 * @returns {string}
 */
export function escapeIcsText(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Computes UTF-8 byte length for a string in both browser and Node.js environments.
 * @param {string} str
 * @returns {number}
 */
export function getUtf8ByteLength(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(str, 'utf8');
  }
  // Fallback UTF-8 byte counter
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4; // surrogate pair
      i++;
    } else bytes += 3;
  }
  return bytes;
}

/**
 * Folds a single content line according to RFC 5545 Section 3.1:
 * Lines of text SHOULD NOT be longer than 75 octets, excluding the line break.
 * Splitting is done by inserting CRLF followed by a single whitespace character.
 * @param {string} line
 * @param {number} [maxOctets=75]
 * @returns {string}
 */
export function foldIcsLine(line, maxOctets = 75) {
  if (getUtf8ByteLength(line) <= maxOctets) {
    return line;
  }

  // Iterate by Unicode codepoints using Array.from to prevent breaking surrogate pairs
  const chars = Array.from(line);
  const chunks = [];
  let currentChunk = '';
  let isContinuation = false;

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const testChunk = currentChunk + char;
    // Continuation lines start with a single space (1 byte), so content budget is maxOctets - 1
    const allowedLimit = isContinuation ? maxOctets - 1 : maxOctets;

    if (getUtf8ByteLength(testChunk) > allowedLimit && currentChunk.length > 0) {
      chunks.push(isContinuation ? ' ' + currentChunk : currentChunk);
      currentChunk = char;
      isContinuation = true;
    } else {
      currentChunk = testChunk;
    }
  }

  if (currentChunk.length > 0) {
    chunks.push(isContinuation ? ' ' + currentChunk : currentChunk);
  }

  return chunks.join('\r\n');
}

/**
 * Generates a unique event identifier (UID) complying with RFC 5545.
 * @param {string} [prefix='book']
 * @returns {string}
 */
export function generateUid(prefix = 'book') {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).substring(2, 10);
  return `${prefix}-${ts}-${rand}@open-suite.org`;
}

/**
 * Generates an RFC 5545 compliant .ics string for an appointment or event.
 * @param {Object} options
 * @param {string} options.summary - Event title / service name
 * @param {string} [options.description] - Description / client notes
 * @param {string} [options.location] - Location or virtual link
 * @param {Date|number} options.startDate - Start time (UTC Date or ms)
 * @param {Date|number} options.endDate - End time (UTC Date or ms)
 * @param {string} [options.uid] - Event UID
 * @param {Date|number} [options.createdDate] - Event creation timestamp
 * @param {string} [options.prodId='-//OpenSource Web Suite//OpenBook v1.0//EN']
 * @returns {string} CRLF-delimited, folded RFC 5545 VCALENDAR payload
 */
export function generateIcs(options) {
  const {
    summary,
    description = '',
    location = '',
    startDate,
    endDate,
    uid = generateUid(),
    createdDate = new Date(),
    prodId = '-//OpenSource Web Suite//OpenBook v1.0//EN'
  } = options;

  if (!summary) throw new Error('Event summary is required');
  if (!startDate || !endDate) throw new Error('Both startDate and endDate are required');

  const dtStamp = getCompactUtcIso(createdDate);
  const dtStart = getCompactUtcIso(startDate);
  const dtEnd = getCompactUtcIso(endDate);

  const rawLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${prodId}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    description ? `DESCRIPTION:${escapeIcsText(description)}` : null,
    location ? `LOCATION:${escapeIcsText(location)}` : null,
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean);

  const foldedLines = rawLines.map(line => foldIcsLine(line, 75));
  return foldedLines.join('\r\n') + '\r\n';
}

/**
 * Creates a browser-compatible Blob for the .ics content.
 * @param {string} icsContent
 * @returns {Blob|null}
 */
export function createIcsBlob(icsContent) {
  if (typeof Blob === 'undefined') return null;
  return new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
}

/**
 * Initiates an automatic client-side download of the .ics file.
 * Safely degrades to no-op and returns false in non-browser runtimes.
 * @param {string} filename - e.g., 'appointment.ics'
 * @param {string} icsContent
 * @returns {boolean}
 */
export function downloadIcsFile(filename = 'appointment.ics', icsContent) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const blob = createIcsBlob(icsContent);
  if (!blob) return false;

  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();

  setTimeout(() => {
    document.body.removeChild(anchor);
    window.URL.revokeObjectURL(url);
  }, 100);

  return true;
}
