/**
 * OpenStore Coupon Discount Engine
 * Pure headless zero-dependency coupon validation and discount calculations.
 * All monetary amounts are handled strictly in integer cents.
 */

export function toCents(amount) {
  if (amount == null) return 0;
  if (typeof amount === 'number') {
    // If it's already an integer, check if caller passed cents or float dollars
    return Math.round(amount);
  }
  const parsed = parseFloat(String(amount).replace(/[^0-9.-]+/g, ''));
  if (Number.isNaN(parsed)) return 0;
  return Math.round(parsed);
}

export function dollarsToCents(dollars) {
  if (dollars == null) return 0;
  const num = typeof dollars === 'number' ? dollars : parseFloat(dollars);
  if (Number.isNaN(num)) return 0;
  return Math.round(num * 100);
}

export function formatCurrency(cents, currency = 'USD', locale = 'en-US') {
  const value = (cents || 0) / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    const symbol = currency.toUpperCase() === 'EUR' ? '€' : currency.toUpperCase() === 'GBP' ? '£' : '$';
    return `${symbol}${value.toFixed(2)}`;
  }
}

export class CouponEngine {
  constructor(initialCoupons = []) {
    this.coupons = new Map();
    if (Array.isArray(initialCoupons)) {
      this.addCoupons(initialCoupons);
    }
  }

  /**
   * Normalizes coupon definition into standard internal representation
   */
  normalizeCoupon(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const code = String(raw.code || '').trim().toUpperCase();
    if (!code) return null;

    const type = raw.type === 'fixed' ? 'fixed' : 'percent';
    let value = Number(raw.value) || 0;
    if (value < 0) value = 0;

    // In fixed discounts, value could be in cents (e.g. 500) or decimal (5.00)
    // If fixed and raw.valueInCents is explicitly provided, use that.
    // Otherwise if raw.value < 100 and has decimals, assume dollars unless valueInCents is set.
    let valueCents = 0;
    if (type === 'fixed') {
      if (raw.valueInCents != null) {
        valueCents = Math.round(Number(raw.valueInCents));
      } else if (raw.value != null) {
        // If value has decimal point or is explicitly dollar-based:
        valueCents = String(raw.value).includes('.') ? Math.round(Number(raw.value) * 100) : Math.round(Number(raw.value));
      }
    } else {
      // percent discount, value is percentage (e.g. 10 for 10%, 25 for 25%)
      value = Math.min(100, Math.max(0, value));
    }

    let minSubtotalCents = 0;
    if (raw.minSubtotalCents != null) {
      minSubtotalCents = Math.round(Number(raw.minSubtotalCents));
    } else if (raw.minSubtotal != null) {
      minSubtotalCents = String(raw.minSubtotal).includes('.') ? Math.round(Number(raw.minSubtotal) * 100) : Math.round(Number(raw.minSubtotal));
    }

    let maxDiscountCents = null;
    if (raw.maxDiscountCents != null) {
      maxDiscountCents = Math.round(Number(raw.maxDiscountCents));
    } else if (raw.maxDiscount != null) {
      maxDiscountCents = String(raw.maxDiscount).includes('.') ? Math.round(Number(raw.maxDiscount) * 100) : Math.round(Number(raw.maxDiscount));
    }

    return {
      code,
      type,
      value,
      valueCents,
      minSubtotalCents: Math.max(0, minSubtotalCents),
      maxDiscountCents: maxDiscountCents ? Math.max(0, maxDiscountCents) : null,
      description: raw.description || `${type === 'percent' ? `${value}% off` : `${formatCurrency(valueCents)} off`}`,
      expiresAt: raw.expiresAt ? new Date(raw.expiresAt) : null,
      usageLimit: raw.usageLimit != null ? Number(raw.usageLimit) : null,
      usedCount: Number(raw.usedCount) || 0,
      allowedCategories: Array.isArray(raw.allowedCategories) ? raw.allowedCategories.map(c => String(c).toLowerCase()) : null,
      allowedProductIds: Array.isArray(raw.allowedProductIds) ? raw.allowedProductIds.map(String) : null,
    };
  }

  addCoupon(coupon) {
    const normalized = this.normalizeCoupon(coupon);
    if (normalized) {
      this.coupons.set(normalized.code, normalized);
    }
    return normalized;
  }

  addCoupons(coupons) {
    if (!Array.isArray(coupons)) return;
    for (const c of coupons) {
      this.addCoupon(c);
    }
  }

  getCoupon(code) {
    if (!code) return null;
    const key = String(code).trim().toUpperCase();
    return this.coupons.get(key) || null;
  }

  hasCoupon(code) {
    return this.getCoupon(code) !== null;
  }

  removeCoupon(code) {
    if (!code) return false;
    return this.coupons.delete(String(code).trim().toUpperCase());
  }

  /**
   * Validates coupon against given cart subtotal (in integer cents) and cart items
   * @param {string|object} couponOrCode
   * @param {number} subtotalCents
   * @param {Array} cartItems
   * @param {string} currency
   * @returns {object} { valid, discountCents, discountFormatted, coupon, reason }
   */
  validate(couponOrCode, subtotalCents = 0, cartItems = [], currency = 'USD') {
    const currentSubtotal = Math.max(0, Math.round(subtotalCents));
    let coupon = null;

    if (typeof couponOrCode === 'string') {
      coupon = this.getCoupon(couponOrCode);
      if (!coupon) {
        return {
          valid: false,
          discountCents: 0,
          discountFormatted: formatCurrency(0, currency),
          coupon: null,
          reason: `Coupon code "${couponOrCode.trim().toUpperCase()}" is invalid.`,
        };
      }
    } else if (couponOrCode && typeof couponOrCode === 'object') {
      coupon = this.normalizeCoupon(couponOrCode);
      if (!coupon) {
        return {
          valid: false,
          discountCents: 0,
          discountFormatted: formatCurrency(0, currency),
          coupon: null,
          reason: 'Invalid coupon data.',
        };
      }
    } else {
      return {
        valid: false,
        discountCents: 0,
        discountFormatted: formatCurrency(0, currency),
        coupon: null,
        reason: 'No coupon provided.',
      };
    }

    // Expiry check
    if (coupon.expiresAt && !Number.isNaN(coupon.expiresAt.getTime())) {
      if (Date.now() > coupon.expiresAt.getTime()) {
        return {
          valid: false,
          discountCents: 0,
          discountFormatted: formatCurrency(0, currency),
          coupon,
          reason: `Coupon "${coupon.code}" expired on ${coupon.expiresAt.toISOString().slice(0, 10)}.`,
        };
      }
    }

    // Usage limit check
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
      return {
        valid: false,
        discountCents: 0,
        discountFormatted: formatCurrency(0, currency),
        coupon,
        reason: `Coupon "${coupon.code}" usage limit has been reached.`,
      };
    }

    // Category / Product ID constraints
    let eligibleSubtotalCents = currentSubtotal;
    if (coupon.allowedCategories || coupon.allowedProductIds) {
      if (!Array.isArray(cartItems) || cartItems.length === 0) {
        return {
          valid: false,
          discountCents: 0,
          discountFormatted: formatCurrency(0, currency),
          coupon,
          reason: `No eligible items in cart for coupon "${coupon.code}".`,
        };
      }

      eligibleSubtotalCents = 0;
      for (const item of cartItems) {
        const prod = item.product || item;
        const prodId = String(prod.id || item.id || '');
        const prodCategory = String(prod.category || item.category || '').toLowerCase();

        let eligible = true;
        if (coupon.allowedProductIds && !coupon.allowedProductIds.includes(prodId)) {
          eligible = false;
        }
        if (coupon.allowedCategories && !coupon.allowedCategories.includes(prodCategory)) {
          eligible = false;
        }

        if (eligible) {
          const itemPrice = item.unitPriceCents != null ? item.unitPriceCents : (item.totalCents != null ? Math.round(item.totalCents / (item.quantity || 1)) : 0);
          eligibleSubtotalCents += itemPrice * (item.quantity || 1);
        }
      }

      if (eligibleSubtotalCents <= 0) {
        return {
          valid: false,
          discountCents: 0,
          discountFormatted: formatCurrency(0, currency),
          coupon,
          reason: `Coupon "${coupon.code}" is not applicable to the items in your cart.`,
        };
      }
    }

    // Minimum subtotal requirement (checked against total subtotal or eligible subtotal)
    if (coupon.minSubtotalCents > 0 && currentSubtotal < coupon.minSubtotalCents) {
      const minFormatted = formatCurrency(coupon.minSubtotalCents, currency);
      return {
        valid: false,
        discountCents: 0,
        discountFormatted: formatCurrency(0, currency),
        coupon,
        reason: `Coupon "${coupon.code}" requires a minimum order of ${minFormatted}.`,
      };
    }

    // Calculate discount amount in integer cents
    let discountCents = 0;
    if (coupon.type === 'percent') {
      discountCents = Math.round((eligibleSubtotalCents * coupon.value) / 100);
      if (coupon.maxDiscountCents != null && discountCents > coupon.maxDiscountCents) {
        discountCents = coupon.maxDiscountCents;
      }
    } else {
      // Fixed discount
      discountCents = coupon.valueCents;
    }

    // Zero-floor clamping: discount cannot exceed current subtotal
    discountCents = Math.min(discountCents, currentSubtotal);
    discountCents = Math.max(0, discountCents);

    return {
      valid: true,
      discountCents,
      discountFormatted: formatCurrency(discountCents, currency),
      coupon,
      reason: null,
    };
  }

  /**
   * Revalidates an already applied coupon against an updated cart subtotal
   * Returns validation result; if invalid, provides the drop reason.
   */
  revalidate(appliedCoupon, newSubtotalCents, cartItems = [], currency = 'USD') {
    if (!appliedCoupon) {
      return { valid: false, discountCents: 0, coupon: null, reason: 'No coupon applied.' };
    }
    return this.validate(appliedCoupon, newSubtotalCents, cartItems, currency);
  }
}
