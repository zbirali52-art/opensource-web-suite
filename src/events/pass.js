/**
 * OpenEvents Attendee Confirmation Pass & SVG Barcode Engine
 * Pure zero-dependency vector barcode generator, attendee badge layout,
 * and @media print printable pass styling.
 */

import { formatCurrency } from '../store/coupon.js';

export function generatePassId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `OPN-EVT-${ts}-${rand}`;
}

/**
 * Pure SVG 1D Barcode Generator (Code 39 standard pattern)
 * Deterministic, crisp vector rendering with zero external libraries.
 */
export function generateSvgBarcode(code = 'OPN-1234', options = {}) {
  const {
    width = 280,
    height = 64,
    barColor = '#0f172a',
    showText = true,
    fontSize = 12,
  } = options;

  // Code 39 character patterns (9 elements: 5 bars, 4 spaces; 3 wide, 6 narrow)
  // '1' = wide (3 units), '0' = narrow (1 unit)
  const CODE39_MAP = {
    '0': '000110100', '1': '100100001', '2': '001100001', '3': '101100000',
    '4': '000110001', '5': '100110000', '6': '001110000', '7': '000100101',
    '8': '100100100', '9': '001100100', 'A': '100001001', 'B': '001001001',
    'C': '101001000', 'D': '000011001', 'E': '100011000', 'F': '001011000',
    'G': '000001101', 'H': '100001100', 'I': '001001100', 'J': '000011100',
    'K': '100000011', 'L': '001000011', 'M': '101000010', 'N': '000010011',
    'O': '100010010', 'P': '001010010', 'Q': '000000111', 'R': '100000110',
    'S': '001000110', 'T': '000010110', 'U': '110000001', 'V': '011000001',
    'W': '111000000', 'X': '010010001', 'Y': '110010000', 'Z': '011010000',
    '-': '010000101', '.': '110000100', ' ': '011000100', '$': '010101000',
    '/': '010100010', '+': '010001010', '%': '000101010', '*': '010010100',
  };

  const sanitized = '*' + String(code).toUpperCase().replace(/[^0-9A-Z\-. $\\/+%]/g, '-') + '*';
  const barHeight = showText ? height - 16 : height;

  let modules = [];
  for (let i = 0; i < sanitized.length; i++) {
    const char = sanitized[i];
    const pattern = CODE39_MAP[char] || CODE39_MAP['-'];
    for (let p = 0; p < pattern.length; p++) {
      const isBar = p % 2 === 0;
      const isWide = pattern[p] === '1';
      const widthUnits = isWide ? 3 : 1;
      modules.push({ isBar, width: widthUnits });
    }
    // Inter-character space (narrow space)
    modules.push({ isBar: false, width: 1 });
  }

  // Calculate total units
  const totalUnits = modules.reduce((sum, m) => sum + m.width, 0);
  const unitPx = width / totalUnits;

  let currentX = 0;
  const rects = [];
  for (const m of modules) {
    const barW = m.width * unitPx;
    if (m.isBar) {
      rects.push(`<rect x="${currentX.toFixed(2)}" y="0" width="${barW.toFixed(2)}" height="${barHeight}" fill="${barColor}" />`);
    }
    currentX += barW;
  }

  const textElement = showText
    ? `<text x="${(width / 2).toFixed(2)}" y="${height}" text-anchor="middle" font-family="monospace" font-size="${fontSize}" fill="${barColor}" letter-spacing="2">${escapeXml(sanitized.replace(/\*/g, ''))}</text>`
    : '';

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Ticket Barcode ${escapeXml(code)}">
      ${rects.join('\n')}
      ${textElement}
    </svg>
  `;
}

/**
 * Generates structured pass data object
 */
export function createAttendeePass(eventData, attendeeData, selectedTiers = []) {
  const passId = generatePassId();
  const issuedAt = new Date().toISOString();

  let totalCents = 0;
  const tiersBreakdown = selectedTiers.map(t => {
    const qty = t.quantity || 1;
    const priceCents = t.priceCents || 0;
    const lineCents = priceCents * qty;
    totalCents += lineCents;
    return {
      tierId: t.id,
      name: t.name || 'Admission',
      quantity: qty,
      priceCents,
      totalCents: lineCents,
    };
  });

  return {
    passId,
    issuedAt,
    event: {
      title: eventData.title || 'Live Event',
      startDateTime: eventData.startDateTime,
      endDateTime: eventData.endDateTime,
      location: eventData.location || 'Venue TBA',
      timezone: eventData.timezone || 'UTC',
    },
    attendee: {
      name: attendeeData.name || 'Attendee',
      email: attendeeData.email || '',
      phone: attendeeData.phone || '',
      company: attendeeData.company || '',
      customFields: attendeeData.customFields || {},
    },
    tiers: tiersBreakdown,
    totalCents,
    barcodeSvg: generateSvgBarcode(passId),
  };
}

/**
 * Generates client-side printable confirmation pass HTML
 */
export function generatePassHtml(passData, currency = 'USD') {
  const {
    passId,
    event,
    attendee,
    tiers = [],
    totalCents = 0,
    barcodeSvg,
    issuedAt,
  } = passData;

  const formattedDate = event.startDateTime
    ? new Date(event.startDateTime).toLocaleString(undefined, {
        dateStyle: 'full',
        timeStyle: 'short',
      })
    : 'Date TBA';

  const tiersHtml = tiers.map(t => `
    <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px;">
      <span><strong>${t.quantity}x</strong> ${escapeXml(t.name)}</span>
      <span style="font-weight: 600;">${t.totalCents > 0 ? formatCurrency(t.totalCents, currency) : 'Free'}</span>
    </div>
  `).join('');

  return `
    <div class="open-events-pass-card" style="max-width: 480px; margin: 0 auto; background: #ffffff; color: #0f172a; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.2); border: 2px solid #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <!-- Pass Header -->
      <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; padding: 24px 20px; text-align: center; position: relative;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.9; margin-bottom: 4px;">Verified Event Admission Pass</div>
        <h2 style="margin: 0 0 6px 0; font-size: 22px; font-weight: 800; line-height: 1.2;">${escapeXml(event.title)}</h2>
        <div style="font-size: 13px; opacity: 0.95;">📍 ${escapeXml(event.location)}</div>
      </div>

      <!-- Pass Body -->
      <div style="padding: 24px 20px;">
        <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed #cbd5e1; padding-bottom: 14px; margin-bottom: 14px;">
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Attendee</div>
            <div style="font-size: 16px; font-weight: 700; color: #0f172a;">${escapeXml(attendee.name)}</div>
            <div style="font-size: 12px; color: #64748b;">${escapeXml(attendee.email)}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Pass ID</div>
            <div style="font-family: monospace; font-size: 13px; font-weight: 700; color: #059669;">${escapeXml(passId)}</div>
            <div style="font-size: 11px; color: #94a3b8;">${new Date(issuedAt).toLocaleDateString()}</div>
          </div>
        </div>

        <div style="margin-bottom: 16px;">
          <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600; margin-bottom: 4px;">Event Schedule</div>
          <div style="font-size: 14px; font-weight: 600; color: #0f172a;">🗓️ ${escapeXml(formattedDate)}</div>
        </div>

        <div style="background: #f8fafc; border-radius: 10px; padding: 12px; margin-bottom: 20px; border: 1px solid #e2e8f0;">
          <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600; margin-bottom: 6px;">Ticket Details</div>
          ${tiersHtml}
          <div style="display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 6px; margin-top: 6px; font-size: 14px; font-weight: 700;">
            <span>Total</span>
            <span>${totalCents > 0 ? formatCurrency(totalCents, currency) : 'Free ($0.00)'}</span>
          </div>
        </div>

        <!-- Barcode Section -->
        <div style="text-align: center; border-top: 2px dashed #cbd5e1; padding-top: 18px; margin-top: 10px;">
          <div style="margin-bottom: 10px; display: flex; justify-content: center;">
            ${barcodeSvg}
          </div>
          <div style="font-size: 11px; color: #64748b;">Present this barcode at the venue check-in desk</div>
        </div>
      </div>

      <!-- Action Footer -->
      <div class="open-events-pass-actions" style="padding: 16px 20px; background: #f1f5f9; border-top: 1px solid #e2e8f0; display: flex; gap: 10px; justify-content: center;">
        <button onclick="window.print()" style="background: #0f172a; color: #ffffff; border: none; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 6px;">
          🖨️ Print Ticket
        </button>
      </div>
    </div>
  `;
}

function escapeXml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
