/**
 * OpenBook Timezone Engine
 * Zero-dependency timezone math and formatting using native Intl.DateTimeFormat & UTC arithmetic.
 */

/**
 * Returns the host system's default timezone or 'UTC'.
 * @returns {string}
 */
export function getUserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch (_) {
    return 'UTC';
  }
}

/**
 * Validates whether a timezone identifier is recognized by the runtime.
 * @param {string} tz - IANA timezone identifier (e.g., 'America/New_York', 'UTC')
 * @returns {boolean}
 */
export function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Extracts date/time parts from a Date or millisecond timestamp in a specific timezone.
 * @param {Date|number} date - Date object or timestamp
 * @param {string} [timeZone='UTC'] - IANA timezone identifier
 * @returns {{ year: number, month: number, day: number, hour: number, minute: number, second: number }}
 */
export function getTimezoneParts(date, timeZone = 'UTC') {
  const d = typeof date === 'number' ? new Date(date) : date;
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false
  });

  const parts = dtf.formatToParts(d);
  let year = 1970, month = 1, day = 1, hour = 0, minute = 0, second = 0;

  for (const part of parts) {
    if (part.type === 'year') year = parseInt(part.value, 10);
    else if (part.type === 'month') month = parseInt(part.value, 10);
    else if (part.type === 'day') day = parseInt(part.value, 10);
    else if (part.type === 'hour') hour = parseInt(part.value, 10);
    else if (part.type === 'minute') minute = parseInt(part.value, 10);
    else if (part.type === 'second') second = parseInt(part.value, 10);
  }

  // Handle midnight 24h edge cases where Intl might return hour=24
  if (hour === 24) hour = 0;

  return { year, month, day, hour, minute, second };
}

/**
 * Converts a local date string (YYYY-MM-DD) and local time string (HH:mm[:ss]) in a given
 * timezone into a precise UTC Date object using convergent iteration.
 * @param {string} dateStr - 'YYYY-MM-DD'
 * @param {string} timeStr - 'HH:mm' or 'HH:mm:ss'
 * @param {string} [timeZone='UTC'] - IANA timezone identifier
 * @returns {Date}
 */
export function parseLocalToUtc(dateStr, timeStr, timeZone = 'UTC') {
  if (!dateStr || !timeStr) {
    throw new Error('Both dateStr and timeStr are required');
  }

  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const y = parseInt(yearStr, 10);
  const m = parseInt(monthStr, 10);
  const d = parseInt(dayStr, 10);

  const timeParts = timeStr.split(':');
  const h = parseInt(timeParts[0], 10);
  const min = parseInt(timeParts[1], 10);
  const s = timeParts[2] ? parseInt(timeParts[2], 10) : 0;

  if (timeZone === 'UTC' || timeZone === 'Etc/UTC' || !isValidTimezone(timeZone)) {
    return new Date(Date.UTC(y, m - 1, d, h, min, s));
  }

  const targetUtcMs = Date.UTC(y, m - 1, d, h, min, s);
  let guessUtcMs = targetUtcMs;

  // Refine guess with up to 3 convergence steps
  for (let iter = 0; iter < 3; iter++) {
    const parts = getTimezoneParts(guessUtcMs, timeZone);
    const renderedMs = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );
    const diff = renderedMs - targetUtcMs;
    if (diff === 0) break;
    guessUtcMs -= diff;
  }

  return new Date(guessUtcMs);
}

/**
 * Returns the offset in minutes (local - UTC) for a given date in a timezone.
 * E.g., New York in EST returns -300 (-5h).
 * @param {Date|number} [date=new Date()]
 * @param {string} [timeZone='UTC']
 * @returns {number}
 */
export function getTimezoneOffsetMinutes(date = new Date(), timeZone = 'UTC') {
  const d = typeof date === 'number' ? new Date(date) : date;
  const parts = getTimezoneParts(d, timeZone);
  const renderedUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return Math.round((renderedUtcMs - d.getTime()) / 60000);
}

/**
 * Formats timezone abbreviation (e.g., 'EST', 'PDT', 'IST', 'GMT+5:30').
 * @param {Date|number} [date=new Date()]
 * @param {string} [timeZone='UTC']
 * @returns {string}
 */
export function getTimezoneAbbr(date = new Date(), timeZone = 'UTC') {
  const d = typeof date === 'number' ? new Date(date) : date;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short'
    }).formatToParts(d);
    const tzPart = parts.find(p => p.type === 'timeZoneName');
    return tzPart ? tzPart.value : timeZone;
  } catch (_) {
    return timeZone;
  }
}

/**
 * Formats a Date or timestamp into a localized time string.
 * @param {Date|number} date
 * @param {string} [timeZone='UTC']
 * @param {{ hour12?: boolean, showSeconds?: boolean }} [options={}]
 * @returns {string}
 */
export function formatTime(date, timeZone = 'UTC', options = {}) {
  const { hour12 = false, showSeconds = false } = options;
  const d = typeof date === 'number' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    second: showSeconds ? '2-digit' : undefined,
    hour12
  }).format(d);
}

/**
 * Formats a Date or timestamp into a localized readable date string.
 * @param {Date|number} date
 * @param {string} [timeZone='UTC']
 * @param {Intl.DateTimeFormatOptions} [options]
 * @returns {string}
 */
export function formatDate(date, timeZone = 'UTC', options = {}) {
  const d = typeof date === 'number' ? new Date(date) : date;
  const defaultOptions = {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  };
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    ...defaultOptions,
    ...options
  }).format(d);
}

/**
 * Converts a Date to an ISO 8601 UTC compact timestamp string: YYYYMMDDTHHmmssZ
 * @param {Date|number} date
 * @returns {string}
 */
export function getCompactUtcIso(date) {
  const d = typeof date === 'number' ? new Date(date) : date;
  const pad = (n) => String(n).padStart(2, '0');
  const y = d.getUTCFullYear();
  const m = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  const h = pad(d.getUTCHours());
  const min = pad(d.getUTCMinutes());
  const s = pad(d.getUTCSeconds());
  return `${y}${m}${day}T${h}${min}${s}Z`;
}

/**
 * Formats a slot label e.g., "09:00 - 09:45" or "9:00 AM - 9:45 AM"
 * @param {string} startTimeStr - 'HH:mm'
 * @param {number} durationMinutes
 * @param {{ hour12?: boolean }} [options={}]
 * @returns {string}
 */
export function formatSlotLabel(startTimeStr, durationMinutes, options = {}) {
  const { hour12 = false } = options;
  const [h, m] = startTimeStr.split(':').map(Number);
  const startTotalMinutes = h * 60 + m;
  const endTotalMinutes = startTotalMinutes + durationMinutes;

  const formatMin = (totalMin) => {
    let curH = Math.floor(totalMin / 60) % 24;
    const curM = totalMin % 60;
    const mPad = String(curM).padStart(2, '0');
    if (!hour12) {
      return `${String(curH).padStart(2, '0')}:${mPad}`;
    }
    const ampm = curH >= 12 ? 'PM' : 'AM';
    curH = curH % 12;
    if (curH === 0) curH = 12;
    return `${curH}:${mPad} ${ampm}`;
  };

  return `${formatMin(startTotalMinutes)} - ${formatMin(endTotalMinutes)}`;
}
