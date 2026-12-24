/**
 * OpenStore Core (Headless)
 * Pure JavaScript shopping cart, integer-cent calculations, catalog filtering,
 * coupon revalidation, and checkout payload generation.
 * Zero external dependencies, 100% Node.js programmatic testability.
 */

import { CouponEngine, formatCurrency, dollarsToCents, toCents } from './coupon.js';
import {
  generateOrderReference,
  generateWhatsAppOrderText,
  generateWhatsAppCheckoutUrl,
  generateStripePayload,
  generateReceiptHtml,
} from './receipt.js';

export class OpenStoreCore {
  constructor(options = {}) {
    this.currency = (options.currency || 'USD').toUpperCase();
    this.locale = options.locale || 'en-US';
    this.taxRate = Number(options.taxRate) || 0; // e.g. 0.08 for 8%
    this.shippingRules = options.shippingRules || {
      standardCents: options.shippingCents != null ? toCents(options.shippingCents) : 0,
      freeThresholdCents: options.freeShippingThresholdCents != null ? toCents(options.freeShippingThresholdCents) : null,
    };
    this.storageKey = options.storageKey || 'open_store_cart';
    this.storageType = options.storageType || 'localStorage'; // 'localStorage' | 'sessionStorage' | 'none'
    this.whatsapp = options.whatsapp || '';

    // Coupon engine
    this.couponEngine = new CouponEngine(options.coupons || []);
    this.appliedCoupon = null;
    this.couponDiscountCents = 0;
    this.lastCouponNotice = null;

    // Cart items
    this.items = [];

    // Products catalog
    this.products = [];
    if (Array.isArray(options.products)) {
      this.setProducts(options.products);
    }

    // Load persisted cart if in browser environment and not disabled
    if (this.storageType !== 'none') {
      this.loadCart();
    }
  }

  /* ==========================================================================
     Catalog & Products
     ========================================================================== */

  setProducts(rawProducts) {
    if (!Array.isArray(rawProducts)) {
      this.products = [];
      return;
    }

    this.products = rawProducts.map((p, index) => this.normalizeProduct(p, index));
  }

  normalizeProduct(p, fallbackIndex = 0) {
    if (!p || typeof p !== 'object') {
      return {
        id: `prod-${fallbackIndex}`,
        name: `Product ${fallbackIndex + 1}`,
        description: '',
        priceCents: 0,
        priceFormatted: formatCurrency(0, this.currency, this.locale),
        category: 'general',
        image: '',
        inStock: true,
        stock: null,
        tags: [],
        rating: 5,
      };
    }

    const id = String(p.id != null ? p.id : `prod-${fallbackIndex}`);
    const name = String(p.name || p.title || `Product ${id}`);
    const description = String(p.description || '');

    // Price normalization to integer cents
    let priceCents = 0;
    if (p.priceCents != null) {
      priceCents = Math.round(Number(p.priceCents));
    } else if (p.price != null) {
      priceCents = String(p.price).includes('.') ? Math.round(Number(p.price) * 100) : (Number(p.price) < 100 ? Math.round(Number(p.price) * 100) : Math.round(Number(p.price)));
    }
    priceCents = Math.max(0, priceCents);

    const stock = p.stock != null ? Number(p.stock) : null;
    const inStock = p.inStock != null ? Boolean(p.inStock) : (stock != null ? stock > 0 : true);

    const tags = Array.isArray(p.tags)
      ? p.tags.map(t => String(t).toLowerCase())
      : (typeof p.tags === 'string' ? p.tags.split(',').map(t => t.trim().toLowerCase()) : []);

    return {
      id,
      name,
      description,
      priceCents,
      priceFormatted: formatCurrency(priceCents, this.currency, this.locale),
      category: String(p.category || 'general').toLowerCase(),
      image: String(p.image || ''),
      inStock,
      stock,
      tags,
      rating: p.rating != null ? Number(p.rating) : 5,
      featured: Boolean(p.featured),
      options: p.options || null,
    };
  }

  getProducts() {
    return [...this.products];
  }

  getProduct(id) {
    const targetId = String(id);
    return this.products.find(p => p.id === targetId) || null;
  }

  getCategories() {
    const cats = new Set(['all']);
    for (const p of this.products) {
      if (p.category) {
        cats.add(p.category);
      }
    }
    return Array.from(cats);
  }

  /**
   * Search and filter catalog
   */
  filterProducts(filters = {}) {
    const {
      search = '',
      category = 'all',
      sort = 'featured',
      minPriceCents = null,
      maxPriceCents = null,
      inStockOnly = false,
      tag = null,
    } = filters;

    let result = [...this.products];

    // Category filter
    if (category && category !== 'all') {
      const catLower = String(category).toLowerCase();
      result = result.filter(p => p.category === catLower);
    }

    // Tag filter
    if (tag) {
      const tagLower = String(tag).toLowerCase();
      result = result.filter(p => p.tags.includes(tagLower));
    }

    // In-stock filter
    if (inStockOnly) {
      result = result.filter(p => p.inStock);
    }

    // Price range filter
    if (minPriceCents != null) {
      result = result.filter(p => p.priceCents >= minPriceCents);
    }
    if (maxPriceCents != null) {
      result = result.filter(p => p.priceCents <= maxPriceCents);
    }

    // Search query matching (all query tokens must match name, description, category, or tags)
    if (search && search.trim()) {
      const tokens = search.trim().toLowerCase().split(/\s+/);
      result = result.filter(p => {
        const text = `${p.name} ${p.description} ${p.category} ${p.tags.join(' ')}`.toLowerCase();
        return tokens.every(token => text.includes(token));
      });
    }

    // Sorting
    switch (sort) {
      case 'price-asc':
        result.sort((a, b) => a.priceCents - b.priceCents);
        break;
      case 'price-desc':
        result.sort((a, b) => b.priceCents - a.priceCents);
        break;
      case 'name-asc':
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'name-desc':
        result.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case 'rating-desc':
        result.sort((a, b) => b.rating - a.rating);
        break;
      case 'featured':
      default:
        // Featured products first, then original order
        result.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
        break;
    }

    return result;
  }

  /* ==========================================================================
     Cart State Management
     ========================================================================== */

  /**
   * Helper to build a unique cart item key from product ID and selected options
   */
  makeCartItemId(productId, selectedOptions = {}) {
    const keys = Object.keys(selectedOptions).sort();
    if (keys.length === 0) return String(productId);
    const optStr = keys.map(k => `${k}:${selectedOptions[k]}`).join('|');
    return `${productId}__${optStr}`;
  }

  addItem(productOrId, quantity = 1, options = {}) {
    const qty = Math.round(Number(quantity));
    if (qty <= 0) {
      return { success: false, reason: 'Quantity must be at least 1.', state: this.getCartState() };
    }

    let product = null;
    if (typeof productOrId === 'object' && productOrId !== null) {
      product = this.normalizeProduct(productOrId);
      // Register or update product in catalog if not existing
      if (!this.getProduct(product.id)) {
        this.products.push(product);
      }
    } else {
      product = this.getProduct(productOrId);
    }

    if (!product) {
      return { success: false, reason: 'Product not found.', state: this.getCartState() };
    }

    if (!product.inStock) {
      return { success: false, reason: `"${product.name}" is out of stock.`, state: this.getCartState() };
    }

    const cartItemId = this.makeCartItemId(product.id, options);
    const existingIndex = this.items.findIndex(item => item.id === cartItemId);

    let newQuantity = qty;
    if (existingIndex >= 0) {
      newQuantity = this.items[existingIndex].quantity + qty;
    }

    // Check stock limit if defined
    if (product.stock != null && newQuantity > product.stock) {
      const allowed = Math.max(0, product.stock - (existingIndex >= 0 ? this.items[existingIndex].quantity : 0));
      return {
        success: false,
        reason: `Cannot add ${qty} more. Only ${allowed} available in stock.`,
        state: this.getCartState(),
      };
    }

    if (existingIndex >= 0) {
      this.items[existingIndex].quantity = newQuantity;
      this.items[existingIndex].totalCents = this.items[existingIndex].unitPriceCents * newQuantity;
    } else {
      this.items.push({
        id: cartItemId,
        productId: product.id,
        name: product.name,
        unitPriceCents: product.priceCents,
        quantity: newQuantity,
        totalCents: product.priceCents * newQuantity,
        selectedOptions: options,
        product,
      });
    }

    this._onCartUpdated();
    return { success: true, state: this.getCartState() };
  }

  removeItem(cartItemIdOrProductId) {
    const target = String(cartItemIdOrProductId);
    const initialLen = this.items.length;
    this.items = this.items.filter(item => item.id !== target && item.productId !== target);

    if (this.items.length !== initialLen) {
      this._onCartUpdated();
      return { success: true, state: this.getCartState() };
    }
    return { success: false, reason: 'Item not in cart.', state: this.getCartState() };
  }

  updateQuantity(cartItemIdOrProductId, quantity) {
    const target = String(cartItemIdOrProductId);
    const itemIndex = this.items.findIndex(item => item.id === target || item.productId === target);

    if (itemIndex === -1) {
      return { success: false, reason: 'Item not in cart.', state: this.getCartState() };
    }

    const qty = Math.round(Number(quantity));
    if (qty <= 0) {
      return this.removeItem(this.items[itemIndex].id);
    }

    const item = this.items[itemIndex];
    if (item.product?.stock != null && qty > item.product.stock) {
      item.quantity = item.product.stock;
      item.totalCents = item.unitPriceCents * item.quantity;
      this._onCartUpdated();
      return {
        success: false,
        reason: `Only ${item.product.stock} available in stock.`,
        state: this.getCartState(),
      };
    }

    item.quantity = qty;
    item.totalCents = item.unitPriceCents * qty;
    this._onCartUpdated();
    return { success: true, state: this.getCartState() };
  }

  clearCart() {
    this.items = [];
    this._onCartUpdated();
    return { success: true, state: this.getCartState() };
  }

  /* ==========================================================================
     Coupon Engine Integration & Dynamic Revalidation
     ========================================================================== */

  applyCoupon(codeOrCoupon) {
    const subtotalCents = this.getSubtotalCents();
    const result = this.couponEngine.validate(codeOrCoupon, subtotalCents, this.items, this.currency);

    if (result.valid) {
      this.appliedCoupon = result.coupon;
      this.couponDiscountCents = result.discountCents;
      this.lastCouponNotice = null;
      this.saveCart();
      return {
        success: true,
        coupon: this.appliedCoupon,
        discountCents: this.couponDiscountCents,
        discountFormatted: result.discountFormatted,
        state: this.getCartState(),
      };
    }

    return {
      success: false,
      reason: result.reason,
      state: this.getCartState(),
    };
  }

  removeCoupon() {
    this.appliedCoupon = null;
    this.couponDiscountCents = 0;
    this.lastCouponNotice = null;
    this.saveCart();
    return { success: true, state: this.getCartState() };
  }

  /**
   * Internal hook run on every cart mutation.
   * Dynamically revalidates active coupon when subtotal changes.
   */
  _onCartUpdated() {
    const subtotalCents = this.getSubtotalCents();

    if (this.appliedCoupon) {
      const reval = this.couponEngine.revalidate(this.appliedCoupon, subtotalCents, this.items, this.currency);
      if (reval.valid) {
        this.couponDiscountCents = reval.discountCents;
        this.lastCouponNotice = null;
      } else {
        // Automatically drop invalid coupon (e.g. minSubtotal dropped)
        this.lastCouponNotice = `Coupon "${this.appliedCoupon.code}" removed: ${reval.reason}`;
        this.appliedCoupon = null;
        this.couponDiscountCents = 0;
      }
    } else {
      this.couponDiscountCents = 0;
    }

    this.saveCart();
  }

  /* ==========================================================================
     Monetary Math (Strict Integer Cents)
     ========================================================================== */

  getSubtotalCents() {
    return this.items.reduce((sum, item) => sum + (item.unitPriceCents * item.quantity), 0);
  }

  getDiscountCents() {
    return Math.min(this.couponDiscountCents, this.getSubtotalCents());
  }

  getNetSubtotalCents() {
    return Math.max(0, this.getSubtotalCents() - this.getDiscountCents());
  }

  getTaxCents() {
    if (this.taxRate <= 0) return 0;
    const taxable = this.getNetSubtotalCents();
    return Math.round(taxable * this.taxRate);
  }

  getShippingCents() {
    const netSubtotal = this.getNetSubtotalCents();
    if (netSubtotal <= 0) return 0;

    const { standardCents = 0, freeThresholdCents = null } = this.shippingRules;
    if (freeThresholdCents != null && netSubtotal >= freeThresholdCents) {
      return 0;
    }
    return Math.max(0, standardCents);
  }

  getTotalCents() {
    const netSubtotal = this.getNetSubtotalCents();
    if (netSubtotal <= 0) return 0;
    return netSubtotal + this.getTaxCents() + this.getShippingCents();
  }

  getItemCount() {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  getCartState() {
    const subtotalCents = this.getSubtotalCents();
    const discountCents = this.getDiscountCents();
    const taxCents = this.getTaxCents();
    const shippingCents = this.getShippingCents();
    const totalCents = this.getTotalCents();
    const count = this.getItemCount();

    return {
      items: this.items.map(i => ({ ...i })),
      count,
      subtotalCents,
      subtotalFormatted: formatCurrency(subtotalCents, this.currency, this.locale),
      discountCents,
      discountFormatted: formatCurrency(discountCents, this.currency, this.locale),
      taxCents,
      taxFormatted: formatCurrency(taxCents, this.currency, this.locale),
      shippingCents,
      shippingFormatted: shippingCents === 0 ? 'Free' : formatCurrency(shippingCents, this.currency, this.locale),
      totalCents,
      totalFormatted: formatCurrency(totalCents, this.currency, this.locale),
      coupon: this.appliedCoupon,
      lastCouponNotice: this.lastCouponNotice,
      currency: this.currency,
    };
  }

  /* ==========================================================================
     Storage Persistence with Resilient Fallbacks
     ========================================================================== */

  getStorage() {
    if (typeof window === 'undefined') return null;
    try {
      if (this.storageType === 'sessionStorage') {
        return window.sessionStorage;
      }
      return window.localStorage;
    } catch {
      return null;
    }
  }

  saveCart() {
    const storage = this.getStorage();
    if (!storage) return;

    try {
      const payload = {
        items: this.items.map(i => ({
          id: i.id,
          productId: i.productId,
          quantity: i.quantity,
          selectedOptions: i.selectedOptions,
        })),
        couponCode: this.appliedCoupon?.code || null,
      };
      storage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Storage quota exceeded or disabled; fail gracefully
    }
  }

  loadCart() {
    const storage = this.getStorage();
    if (!storage) return;

    try {
      const data = storage.getItem(this.storageKey);
      if (!data) return;

      const parsed = JSON.parse(data);
      if (Array.isArray(parsed.items)) {
        this.items = [];
        for (const saved of parsed.items) {
          const product = this.getProduct(saved.productId);
          if (product) {
            const unitPriceCents = product.priceCents;
            const qty = Math.max(1, Math.round(saved.quantity || 1));
            this.items.push({
              id: saved.id || this.makeCartItemId(product.id, saved.selectedOptions),
              productId: product.id,
              name: product.name,
              unitPriceCents,
              quantity: qty,
              totalCents: unitPriceCents * qty,
              selectedOptions: saved.selectedOptions || {},
              product,
            });
          }
        }
      }

      if (parsed.couponCode) {
        this.applyCoupon(parsed.couponCode);
      }
    } catch {
      // JSON corruption or read permission error
    }
  }

  /* ==========================================================================
     Zero-Commission Checkout & Receipt Generation
     ========================================================================== */

  getWhatsAppCheckoutUrl(targetPhone, customerInfo = {}, notes = '') {
    const state = this.getCartState();
    const orderData = {
      orderId: generateOrderReference(),
      items: state.items,
      subtotalCents: state.subtotalCents,
      discountCents: state.discountCents,
      shippingCents: state.shippingCents,
      taxCents: state.taxCents,
      totalCents: state.totalCents,
      currency: this.currency,
      coupon: state.coupon,
      customer: customerInfo,
      notes,
    };

    return generateWhatsAppCheckoutUrl(orderData, targetPhone || this.whatsapp);
  }

  getWhatsAppOrderText(customerInfo = {}, notes = '') {
    const state = this.getCartState();
    const orderData = {
      orderId: generateOrderReference(),
      items: state.items,
      subtotalCents: state.subtotalCents,
      discountCents: state.discountCents,
      shippingCents: state.shippingCents,
      taxCents: state.taxCents,
      totalCents: state.totalCents,
      currency: this.currency,
      coupon: state.coupon,
      customer: customerInfo,
      notes,
    };

    return generateWhatsAppOrderText(orderData);
  }

  getStripePayload(options = {}, customerInfo = {}) {
    const state = this.getCartState();
    const orderData = {
      orderId: generateOrderReference(),
      items: state.items,
      subtotalCents: state.subtotalCents,
      discountCents: state.discountCents,
      totalCents: state.totalCents,
      currency: this.currency,
      coupon: state.coupon,
      customer: customerInfo,
    };

    return generateStripePayload(orderData, options);
  }

  generateReceiptHtml(customerInfo = {}, notes = '', storeName = 'OpenStore') {
    const state = this.getCartState();
    const orderData = {
      orderId: generateOrderReference(),
      items: state.items,
      subtotalCents: state.subtotalCents,
      discountCents: state.discountCents,
      shippingCents: state.shippingCents,
      taxCents: state.taxCents,
      totalCents: state.totalCents,
      currency: this.currency,
      coupon: state.coupon,
      customer: customerInfo,
      notes,
      storeName,
    };

    return generateReceiptHtml(orderData);
  }
}
