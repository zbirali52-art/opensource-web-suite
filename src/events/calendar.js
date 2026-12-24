/**
 * OpenEvents Calendar Integration
 * One-click Google Calendar URL generator and strict RFC 5545 .ics iCalendar generator.
 * Implements strict CRLF line endings, 75-octet line folding, and character escaping.
 */

/**
 * Formats a JavaScript Date or timestamp into UTC iCalendar format: YYYYMMDDTHHmmssZ
 */
export function formatUtcIsoDate(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    return '19700101T000000Z';
  }

  const pad = (n) => String(n).padStart(2, '0');
  const year = d.getUTCFullYear();
  const month = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  const hours = pad(d.getUTCHours());
  const minutes = pad(d.getUTCMinutes());
  const seconds = pad(d.getUTCSeconds());

  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

/**
 * Escapes characters per RFC 5545 Section 3.3.11:
 * - Backslash (\) -> \\
 * - Semicolon (;) -> \;
 * - Comma (,) -> \,
 * - Newline (\n) -> \n
 */
export function escapeIcsText(text) {
  if (text == null) return '';
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Folds lines longer than 75 octets per RFC 5545 Section 3.1:
 * "Lines of text SHOULD NOT be longer than 75 octets, excluding the line
 *  break. Long content lines SHOULD be split into a multiple line
 *  representations using a line "folding" technique... inserting a CRLF
 *  immediately followed by a single linear white-space character"
 */
export function foldIcsLine(line) {
  // RFC 5545 limit is 75 octets (bytes)
  const MAX_OCTETS = 75;

  // Measure UTF-8 byte length
  const getByteLength = (str) => {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    // Fallback for Node/browser environments
    return unescape(encodeURIComponent(str)).length;
  };

  if (getByteLength(line) <= MAX_OCTETS) {
    return line;
  }

  const result = [];
  let currentChunk = '';
  let isFirstLine = true;

  for (const char of line) {
    const candidate = currentChunk + char;
    const maxAllowed = isFirstLine ? MAX_OCTETS : MAX_OCTETS - 1; // 1 space for indent

    if (getByteLength(candidate) > maxAllowed) {
      result.push(isFirstLine ? currentChunk : ' ' + currentChunk);
      currentChunk = char;
      isFirstLine = false;
    } else {
      currentChunk = candidate;
    }
  }

  if (currentChunk) {
    result.push(isFirstLine ? currentChunk : ' ' + currentChunk);
  }

  return result.join('\r\n');
}

/**
 * Generates unique UID for calendar events
 */
export function generateEventUid(eventTitle = 'event') {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).substring(2, 8);
  const slug = String(eventTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20);
  return `${ts}-${rand}-${slug}@openevents.suite`;
}

/**
 * Generates one-click Google Calendar render URL
 */
export function generateGoogleCalendarUrl(eventData = {}) {
  const {
    title = 'Event',
    description = '',
    location = '',
    startDateTime = new Date(),
    endDateTime = null,
  } = eventData;

  const startDate = new Date(startDateTime);
  const endDate = endDateTime
    ? new Date(endDateTime)
    : new Date(startDate.getTime() + 2 * 60 * 60 * 1000); // default 2 hours duration

  const startUtc = formatUtcIsoDate(startDate);
  const endUtc = formatUtcIsoDate(endDate);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startUtc}/${endUtc}`,
    details: description,
    location: location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generates RFC 5545 compliant .ics file content
 */
export function generateIcsContent(eventData = {}) {
  const {
    title = 'Event',
    description = '',
    location = '',
    startDateTime = new Date(),
    endDateTime = null,
    uid = null,
    organizer = null,
    url = null,
    status = 'CONFIRMED',
  } = eventData;

  const startDate = new Date(startDateTime);
  const endDate = endDateTime
    ? new Date(endDateTime)
    : new Date(startDate.getTime() + 2 * 60 * 60 * 1000);

  const eventUid = uid || generateEventUid(title);
  const stamp = formatUtcIsoDate(new Date());
  const dtStart = formatUtcIsoDate(startDate);
  const dtEnd = formatUtcIsoDate(endDate);

  const rawLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OpenSuite//OpenEvents 1.0//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${eventUid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `STATUS:${status}`,
    'TRANSP:OPAQUE',
  ];

  if (url) {
    rawLines.push(`URL:${url}`);
  }

  if (organizer) {
    if (typeof organizer === 'object') {
      const cn = organizer.name ? `;CN=${escapeIcsText(organizer.name)}` : '';
      const email = organizer.email || 'organizer@openevents.suite';
      rawLines.push(`ORGANIZER${cn}:mailto:${email}`);
    } else {
      rawLines.push(`ORGANIZER;CN=${escapeIcsText(organizer)}:mailto:organizer@openevents.suite`);
    }
  }

  rawLines.push('END:VEVENT');
  rawLines.push('END:VCALENDAR');

  // Apply 75-octet line folding and strict CRLF (\r\n) joins
  const foldedLines = rawLines.map(line => foldIcsLine(line));
  return foldedLines.join('\r\n') + '\r\n';
}

/**
 * Client-side file download trigger for .ics file
 */
export function downloadIcsFile(filename = 'event.ics', icsContent) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  try {
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
