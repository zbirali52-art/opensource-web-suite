/**
 * OpenStore Receipt & Checkout Formatting Engine
 * Zero-commission WhatsApp deep links, Stripe line-items payloads,
 * and client-side printable digital receipt generator.
 */

import { formatCurrency } from './coupon.js';

export function sanitizePhoneNumber(phone) {
  if (!phone) return '';
  // Remove all non-numeric characters except leading plus if any
  const digitsOnly = String(phone).replace(/[^0-9]/g, '');
  return digitsOnly;
}

export function generateOrderReference() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ORD-${ts}-${rand}`;
}

/**
 * Generates structured itemized order text for WhatsApp or plain receipts
 */
export function generateWhatsAppOrderText(orderData) {
  const {
    orderId = generateOrderReference(),
    items = [],
    subtotalCents = 0,
    discountCents = 0,
    shippingCents = 0,
    taxCents = 0,
    totalCents = 0,
    currency = 'USD',
    coupon = null,
    customer = {},
    notes = '',
    createdAt = new Date().toISOString(),
  } = orderData;

  const lines = [];
  lines.push(`🛍️ *NEW ORDER — ${orderId}*`);
  lines.push(`📅 ${new Date(createdAt).toLocaleString()}`);
  lines.push('──────────────────────────');

  if (items.length === 0) {
    lines.push('(No items in order)');
  } else {
    for (const item of items) {
      const name = item.name || item.product?.name || 'Item';
      const qty = item.quantity || 1;
      const unitCents = item.unitPriceCents != null ? item.unitPriceCents : (item.priceCents || 0);
      const lineCents = item.totalCents != null ? item.totalCents : unitCents * qty;
      const formattedLine = formatCurrency(lineCents, currency);
      const optionsText = item.selectedOptions && Object.keys(item.selectedOptions).length > 0
        ? ` (${Object.entries(item.selectedOptions).map(([k, v]) => `${k}: ${v}`).join(', ')})`
        : '';
      lines.push(`• *${qty}x* ${name}${optionsText} — ${formattedLine}`);
    }
  }

  lines.push('──────────────────────────');
  lines.push(`Subtotal: ${formatCurrency(subtotalCents, currency)}`);

  if (discountCents > 0) {
    const couponTag = coupon?.code ? ` (${coupon.code})` : '';
    lines.push(`Discount${couponTag}: -${formatCurrency(discountCents, currency)}`);
  }

  if (shippingCents > 0) {
    lines.push(`Shipping: ${formatCurrency(shippingCents, currency)}`);
  } else if (shippingCents === 0 && subtotalCents > 0) {
    lines.push(`Shipping: Free`);
  }

  if (taxCents > 0) {
    lines.push(`Tax: ${formatCurrency(taxCents, currency)}`);
  }

  lines.push(`*Total: ${formatCurrency(totalCents, currency)}*`);
  lines.push('──────────────────────────');

  const customerLines = [];
  if (customer.name) customerLines.push(`Name: ${customer.name}`);
  if (customer.phone) customerLines.push(`Phone: ${customer.phone}`);
  if (customer.email) customerLines.push(`Email: ${customer.email}`);
  if (customer.address) customerLines.push(`Address: ${customer.address}`);

  if (customerLines.length > 0) {
    lines.push('*Customer Information:*');
    lines.push(...customerLines);
  }

  if (notes) {
    lines.push(`*Notes:* ${notes}`);
  }

  lines.push('──────────────────────────');
  lines.push('Thank you for your order! 🙏');

  return lines.join('\n');
}

/**
 * Generates WhatsApp checkout deep link URL
 */
export function generateWhatsAppCheckoutUrl(orderData, targetPhone) {
  const phone = sanitizePhoneNumber(targetPhone || orderData.targetPhone || orderData.whatsapp);
  const text = generateWhatsAppOrderText(orderData);
  const encodedText = encodeURIComponent(text);
  if (phone) {
    return `https://wa.me/${phone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

/**
 * Generates Stripe Checkout Session line_items payload
 */
export function generateStripeLineItems(items = [], currency = 'USD') {
  const stripeCurrency = String(currency || 'USD').toLowerCase();

  return items.map((item) => {
    const name = item.name || item.product?.name || 'Item';
    const description = item.description || item.product?.description || undefined;
    const image = item.image || item.product?.image;
    const unitAmount = item.unitPriceCents != null ? item.unitPriceCents : (item.priceCents || 0);

    const productData = { name };
    if (description) productData.description = description;
    if (image) productData.images = [image];

    return {
      price_data: {
        currency: stripeCurrency,
        unit_amount: Math.max(0, Math.round(unitAmount)),
        product_data: productData,
      },
      quantity: Math.max(1, Math.round(item.quantity || 1)),
    };
  });
}

/**
 * Generates complete Stripe Checkout Session payload
 */
export function generateStripePayload(orderData, options = {}) {
  const {
    orderId = generateOrderReference(),
    items = [],
    currency = 'USD',
    coupon = null,
    discountCents = 0,
    subtotalCents = 0,
    totalCents = 0,
    customer = {},
  } = orderData;

  const stripeCurrency = String(currency || 'USD').toLowerCase();
  const lineItems = generateStripeLineItems(items, stripeCurrency);

  // If there is a discount and no native Stripe coupon ID, add discount metadata
  const payload = {
    payment_method_types: ['card'],
    mode: 'payment',
    line_items: lineItems,
    client_reference_id: orderId,
    metadata: {
      orderId,
      subtotalCents: String(subtotalCents),
      discountCents: String(discountCents),
      totalCents: String(totalCents),
      couponCode: coupon?.code || '',
    },
  };

  if (customer.email) {
    payload.customer_email = customer.email;
  }

  if (options.successUrl) {
    payload.success_url = options.successUrl;
  }
  if (options.cancelUrl) {
    payload.cancel_url = options.cancelUrl;
  }

  return payload;
}

/**
 * Generates HTML string for client-side printable digital receipt
 */
export function generateReceiptHtml(orderData) {
  const {
    orderId = generateOrderReference(),
    items = [],
    subtotalCents = 0,
    discountCents = 0,
    shippingCents = 0,
    taxCents = 0,
    totalCents = 0,
    currency = 'USD',
    coupon = null,
    customer = {},
    notes = '',
    createdAt = new Date().toISOString(),
    storeName = 'OpenStore',
  } = orderData;

  const formattedDate = new Date(createdAt).toLocaleString();

  const itemRows = items.map((item) => {
    const name = item.name || item.product?.name || 'Item';
    const qty = item.quantity || 1;
    const unitCents = item.unitPriceCents != null ? item.unitPriceCents : (item.priceCents || 0);
    const lineCents = item.totalCents != null ? item.totalCents : unitCents * qty;
    return `
      <tr>
        <td style="padding: 8px 0; border-bottom: 1px solid #e2e8f0; text-align: left;">
          <strong>${escapeHtml(name)}</strong>
          ${item.selectedOptions ? `<br><small style="color: #64748b;">${escapeHtml(JSON.stringify(item.selectedOptions))}</small>` : ''}
        </td>
        <td style="padding: 8px 0; border-bottom: 1px solid #e2e8f0; text-align: center;">${qty}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #e2e8f0; text-align: right;">${formatCurrency(unitCents, currency)}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600;">${formatCurrency(lineCents, currency)}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="open-store-receipt" style="max-width: 480px; margin: 0 auto; background: #ffffff; color: #0f172a; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.5; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); border: 1px solid #e2e8f0;">
      <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px dashed #cbd5e1; padding-bottom: 16px;">
        <h2 style="margin: 0 0 4px 0; font-size: 20px; color: #0f172a; font-weight: 700;">${escapeHtml(storeName)}</h2>
        <p style="margin: 0; color: #64748b; font-size: 12px;">Official Purchase Receipt</p>
        <p style="margin: 4px 0 0 0; font-size: 13px; font-weight: 600; letter-spacing: 0.05em; color: #475569;">${escapeHtml(orderId)}</p>
        <p style="margin: 2px 0 0 0; color: #94a3b8; font-size: 11px;">${escapeHtml(formattedDate)}</p>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        <thead>
          <tr style="border-bottom: 2px solid #e2e8f0; font-size: 11px; text-transform: uppercase; color: #64748b;">
            <th style="padding: 6px 0; text-align: left;">Item</th>
            <th style="padding: 6px 0; text-align: center;">Qty</th>
            <th style="padding: 6px 0; text-align: right;">Unit</th>
            <th style="padding: 6px 0; text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #475569;">
          <span>Subtotal</span>
          <span>${formatCurrency(subtotalCents, currency)}</span>
        </div>
        ${discountCents > 0 ? `
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #16a34a; font-weight: 500;">
            <span>Discount ${coupon?.code ? `(${escapeHtml(coupon.code)})` : ''}</span>
            <span>-${formatCurrency(discountCents, currency)}</span>
          </div>
        ` : ''}
        ${taxCents > 0 ? `
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #475569;">
            <span>Tax</span>
            <span>${formatCurrency(taxCents, currency)}</span>
          </div>
        ` : ''}
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #475569;">
          <span>Shipping</span>
          <span>${shippingCents > 0 ? formatCurrency(shippingCents, currency) : 'Free'}</span>
        </div>
        <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 2px solid #0f172a; font-size: 16px; font-weight: 700; color: #0f172a;">
          <span>Total Paid</span>
          <span>${formatCurrency(totalCents, currency)}</span>
        </div>
      </div>

      ${customer.name || customer.phone || customer.email ? `
        <div style="border-top: 1px dashed #cbd5e1; padding-top: 12px; margin-bottom: 16px; font-size: 12px; color: #475569;">
          <strong style="color: #0f172a; display: block; margin-bottom: 4px;">Customer Details:</strong>
          ${customer.name ? `<div>${escapeHtml(customer.name)}</div>` : ''}
          ${customer.phone ? `<div>${escapeHtml(customer.phone)}</div>` : ''}
          ${customer.email ? `<div>${escapeHtml(customer.email)}</div>` : ''}
          ${customer.address ? `<div>${escapeHtml(customer.address)}</div>` : ''}
        </div>
      ` : ''}

      ${notes ? `
        <div style="border-top: 1px dashed #cbd5e1; padding-top: 12px; margin-bottom: 16px; font-size: 12px; color: #475569;">
          <strong style="color: #0f172a; display: block; margin-bottom: 2px;">Order Notes:</strong>
          <div>${escapeHtml(notes)}</div>
        </div>
      ` : ''}

      <div style="text-align: center; border-top: 2px dashed #cbd5e1; padding-top: 16px; color: #64748b; font-size: 12px;">
        <p style="margin: 0 0 12px 0;">Zero-Fee Open Checkout • Thank you for your support!</p>
        <button class="open-store-print-btn" onclick="window.print()" style="background: #0f172a; color: #ffffff; border: none; padding: 8px 16px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;">
          🖨️ Print Receipt
        </button>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
