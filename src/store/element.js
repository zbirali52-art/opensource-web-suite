/**
 * OpenStore Custom Web Component (<open-store>)
 * Ergonomic, zero-dependency custom element providing product catalog,
 * cart state, coupon calculations, and checkout formatting.
 */

import { OpenStoreCore } from './core.js';
import { formatCurrency } from './coupon.js';
import { generateReceiptHtml } from './receipt.js';

const TEMPLATE_STYLES = `
:host {
  --open-store-primary: #10b981;
  --open-store-primary-hover: #059669;
  --open-store-bg: #03050c;
  --open-store-surface: #0a0f26;
  --open-store-card: rgba(13, 19, 44, 0.75);
  --open-store-border: rgba(255, 255, 255, 0.1);
  --open-store-text: #f8fafc;
  --open-store-muted: #94a3b8;
  --open-store-radius: 16px;
  --open-store-danger: #ef4444;

  display: block;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  color: var(--open-store-text);
  background-color: var(--open-store-bg);
  box-sizing: border-box;
}

:host([theme="light"]) {
  --open-store-primary: #059669;
  --open-store-primary-hover: #047857;
  --open-store-bg: #f8fafc;
  --open-store-surface: #ffffff;
  --open-store-card: #ffffff;
  --open-store-border: #e2e8f0;
  --open-store-text: #0f172a;
  --open-store-muted: #64748b;
}

:host([theme="obsidian"]) {
  --open-store-primary: #6366f1;
  --open-store-primary-hover: #4f46e5;
  --open-store-bg: #03050c;
  --open-store-surface: #070b16;
  --open-store-card: rgba(11, 16, 29, 0.8);
  --open-store-border: rgba(255, 255, 255, 0.08);
}

*, *::before, *::after {
  box-sizing: border-box;
}

.open-store-container {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px;
}

/* Header & Controls */
.open-store-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}

.open-store-title {
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.03em;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.open-store-cart-trigger {
  position: relative;
  background: var(--open-store-card);
  border: 1px solid var(--open-store-border);
  color: var(--open-store-text);
  padding: 10px 18px;
  border-radius: 9999px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s ease;
}

.open-store-cart-trigger:hover {
  border-color: var(--open-store-primary);
  transform: translateY(-1px);
}

.open-store-badge {
  background: var(--open-store-primary);
  color: #020617;
  font-size: 11px;
  font-weight: 800;
  border-radius: 9999px;
  padding: 2px 7px;
  line-height: 1;
}

/* Filters & Search */
.open-store-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 28px;
  align-items: center;
}

.open-store-search {
  flex: 1 1 260px;
  position: relative;
}

.open-store-search input {
  width: 100%;
  background: var(--open-store-surface);
  border: 1px solid var(--open-store-border);
  color: var(--open-store-text);
  padding: 10px 14px 10px 36px;
  border-radius: 12px;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s ease;
}

.open-store-search input:focus {
  border-color: var(--open-store-primary);
}

.open-store-search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--open-store-muted);
  pointer-events: none;
  font-size: 14px;
}

.open-store-categories {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
}

.open-store-categories::-webkit-scrollbar {
  display: none;
}

.open-store-pill {
  background: var(--open-store-card);
  border: 1px solid var(--open-store-border);
  color: var(--open-store-muted);
  padding: 8px 14px;
  border-radius: 9999px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
  text-transform: capitalize;
}

.open-store-pill.active, .open-store-pill:hover {
  color: var(--open-store-text);
  border-color: var(--open-store-primary);
  background: rgba(16, 185, 129, 0.12);
}

.open-store-sort {
  background: var(--open-store-surface);
  border: 1px solid var(--open-store-border);
  color: var(--open-store-text);
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 13px;
  outline: none;
  cursor: pointer;
}

/* Product Grid */
.open-store-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
}

.open-store-product-card {
  background: var(--open-store-card);
  border: 1px solid var(--open-store-border);
  border-radius: var(--open-store-radius);
  padding: 16px;
  display: flex;
  flex-direction: column;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  position: relative;
}

.open-store-product-card:hover {
  transform: translateY(-3px);
  border-color: rgba(255, 255, 255, 0.25);
  box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.5);
}

.open-store-product-image {
  width: 100%;
  height: 180px;
  object-fit: cover;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36px;
  color: var(--open-store-muted);
}

.open-store-product-category {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--open-store-primary);
  font-weight: 700;
  margin-bottom: 4px;
}

.open-store-product-title {
  font-size: 17px;
  font-weight: 700;
  margin: 0 0 6px 0;
  line-height: 1.3;
}

.open-store-product-desc {
  font-size: 13px;
  color: var(--open-store-muted);
  line-height: 1.4;
  margin: 0 0 16px 0;
  flex-grow: 1;
}

.open-store-product-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: auto;
}

.open-store-price {
  font-size: 18px;
  font-weight: 800;
  color: var(--open-store-text);
}

.open-store-btn-add {
  background: var(--open-store-primary);
  color: #020617;
  border: none;
  padding: 9px 16px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 6px;
}

.open-store-btn-add:hover {
  background: var(--open-store-primary-hover);
  transform: translateY(-1px);
}

.open-store-btn-add:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

/* Empty Catalog State */
.open-store-empty-grid {
  grid-column: 1 / -1;
  text-align: center;
  padding: 60px 20px;
  color: var(--open-store-muted);
}

/* Drawer / Modal Cart */
.open-store-cart-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  justify-content: flex-end;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

.open-store-cart-overlay.open {
  opacity: 1;
  pointer-events: auto;
}

.open-store-cart-drawer {
  width: 100%;
  max-width: 440px;
  height: 100%;
  background: var(--open-store-surface);
  border-left: 1px solid var(--open-store-border);
  display: flex;
  flex-direction: column;
  transform: translateX(100%);
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: -10px 0 30px rgba(0, 0, 0, 0.5);
}

.open-store-cart-overlay.open .open-store-cart-drawer {
  transform: translateX(0);
}

.open-store-cart-header {
  padding: 20px;
  border-bottom: 1px solid var(--open-store-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.open-store-cart-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}

.open-store-close-btn {
  background: transparent;
  border: none;
  color: var(--open-store-muted);
  font-size: 20px;
  cursor: pointer;
  padding: 4px;
}

.open-store-cart-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.open-store-cart-empty {
  text-align: center;
  padding: 60px 20px;
  color: var(--open-store-muted);
}

.open-store-cart-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid var(--open-store-border);
  gap: 12px;
}

.open-store-cart-item-info {
  flex: 1;
}

.open-store-cart-item-name {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px 0;
}

.open-store-cart-item-unit {
  font-size: 12px;
  color: var(--open-store-muted);
}

.open-store-qty-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--open-store-card);
  border: 1px solid var(--open-store-border);
  border-radius: 8px;
  padding: 2px 6px;
}

.open-store-qty-btn {
  background: transparent;
  border: none;
  color: var(--open-store-text);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.open-store-qty-val {
  font-size: 13px;
  font-weight: 600;
  min-width: 18px;
  text-align: center;
}

.open-store-cart-item-total {
  font-size: 14px;
  font-weight: 700;
  min-width: 65px;
  text-align: right;
}

.open-store-btn-remove {
  background: transparent;
  border: none;
  color: var(--open-store-danger);
  cursor: pointer;
  font-size: 14px;
  padding: 4px;
}

/* Coupon & Checkout Section */
.open-store-cart-footer {
  padding: 20px;
  border-top: 1px solid var(--open-store-border);
  background: var(--open-store-card);
}

.open-store-coupon-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.open-store-coupon-input {
  flex: 1;
  background: var(--open-store-surface);
  border: 1px solid var(--open-store-border);
  color: var(--open-store-text);
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 13px;
  text-transform: uppercase;
  outline: none;
}

.open-store-coupon-btn {
  background: var(--open-store-card);
  border: 1px solid var(--open-store-border);
  color: var(--open-store-text);
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.open-store-coupon-btn:hover {
  border-color: var(--open-store-primary);
}

.open-store-coupon-badge {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.3);
  color: #34d399;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 12px;
}

.open-store-notice {
  font-size: 12px;
  color: #fbbf24;
  margin-bottom: 12px;
}

.open-store-summary-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--open-store-muted);
  margin-bottom: 6px;
}

.open-store-summary-row.total {
  font-size: 17px;
  font-weight: 800;
  color: var(--open-store-text);
  border-top: 1px solid var(--open-store-border);
  padding-top: 10px;
  margin-top: 8px;
}

.open-store-checkout-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
}

.open-store-btn-wa {
  background: #25d366;
  color: #ffffff;
  border: none;
  padding: 12px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: opacity 0.2s ease;
}

.open-store-btn-wa:hover {
  opacity: 0.9;
}

.open-store-btn-receipt {
  background: var(--open-store-surface);
  border: 1px solid var(--open-store-border);
  color: var(--open-store-text);
  padding: 10px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  text-align: center;
}

/* Receipt Modal */
.open-store-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(10px);
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.open-store-modal-overlay.open {
  opacity: 1;
  pointer-events: auto;
}

.open-store-modal-content {
  position: relative;
  max-width: 520px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
}

.open-store-modal-close {
  position: absolute;
  top: 12px;
  right: 12px;
  background: #0f172a;
  color: #ffffff;
  border: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-weight: 700;
  cursor: pointer;
  z-index: 10;
}
`;

export class OpenStoreElement extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {
  static get observedAttributes() {
    return ['products', 'currency', 'whatsapp', 'theme', 'render-mode', 'storage-key'];
  }

  constructor() {
    super();
    this.core = new OpenStoreCore({
      currency: this.getAttribute('currency') || 'USD',
      whatsapp: this.getAttribute('whatsapp') || '',
      storageKey: this.getAttribute('storage-key') || 'open_store_cart',
    });

    this._activeCategory = 'all';
    this._searchQuery = '';
    this._activeSort = 'featured';
    this._isCartOpen = false;
    this._isReceiptOpen = false;
    this._receiptHtml = '';

    // Decide render mode
    this._useShadow = this.getAttribute('render-mode') !== 'light' && !this.hasAttribute('light-dom');
    if (this._useShadow && this.attachShadow) {
      this.root = this.attachShadow({ mode: 'open' });
    } else {
      this.root = this;
    }
  }

  connectedCallback() {
    this._readAttributes();
    this.render();
    this._bindEvents();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal) return;
    if (name === 'products' && newVal) {
      try {
        const parsed = JSON.parse(newVal);
        this.core.setProducts(parsed);
      } catch {
        // invalid JSON
      }
    } else if (name === 'currency' && newVal) {
      this.core.currency = newVal.toUpperCase();
    } else if (name === 'whatsapp' && newVal) {
      this.core.whatsapp = newVal;
    }
    this.render();
  }

  _readAttributes() {
    const prodsAttr = this.getAttribute('products');
    if (prodsAttr) {
      try {
        const parsed = JSON.parse(prodsAttr);
        this.core.setProducts(parsed);
      } catch {
        // invalid JSON
      }
    }
  }

  /* ==========================================================================
     Public API Methods
     ========================================================================== */

  setProducts(productsArray) {
    this.core.setProducts(productsArray);
    this.render();
  }

  addToCart(productId, quantity = 1, options = {}) {
    const result = this.core.addItem(productId, quantity, options);
    this._dispatchCartUpdate('add', result);
    this.render();
    return result;
  }

  removeFromCart(productId) {
    const result = this.core.removeItem(productId);
    this._dispatchCartUpdate('remove', result);
    this.render();
    return result;
  }

  updateQuantity(productId, quantity) {
    const result = this.core.updateQuantity(productId, quantity);
    this._dispatchCartUpdate('update', result);
    this.render();
    return result;
  }

  clearCart() {
    const result = this.core.clearCart();
    this._dispatchCartUpdate('clear', result);
    this.render();
    return result;
  }

  applyCoupon(code) {
    const result = this.core.applyCoupon(code);
    if (result.success) {
      this.dispatchEvent(new CustomEvent('open-store:coupon-applied', {
        bubbles: true,
        composed: true,
        detail: {
          coupon: result.coupon,
          discountCents: result.discountCents,
          formattedDiscount: result.discountFormatted,
        },
      }));
    }
    this._dispatchCartUpdate('coupon', result);
    this.render();
    return result;
  }

  removeCoupon() {
    const result = this.core.removeCoupon();
    this.dispatchEvent(new CustomEvent('open-store:coupon-removed', {
      bubbles: true,
      composed: true,
      detail: { reason: 'User removed coupon.' },
    }));
    this._dispatchCartUpdate('coupon-remove', result);
    this.render();
    return result;
  }

  getCart() {
    return this.core.getCartState();
  }

  getWhatsAppCheckoutUrl(customerInfo = {}, notes = '') {
    return this.core.getWhatsAppCheckoutUrl(null, customerInfo, notes);
  }

  getStripePayload(options = {}, customerInfo = {}) {
    return this.core.getStripePayload(options, customerInfo);
  }

  filterProducts(filters = {}) {
    return this.core.filterProducts(filters);
  }

  openCart() {
    this._isCartOpen = true;
    const overlay = this.root.querySelector('.open-store-cart-overlay');
    if (overlay) overlay.classList.add('open');
  }

  closeCart() {
    this._isCartOpen = false;
    const overlay = this.root.querySelector('.open-store-cart-overlay');
    if (overlay) overlay.classList.remove('open');
  }

  openReceiptModal(orderData = null) {
    this._receiptHtml = orderData ? generateReceiptHtml(orderData) : this.core.generateReceiptHtml();
    this._isReceiptOpen = true;
    this.render();
  }

  closeReceiptModal() {
    this._isReceiptOpen = false;
    this._receiptHtml = '';
    this.render();
  }

  /* ==========================================================================
     Internal Event Dispatching
     ========================================================================== */

  _dispatchCartUpdate(action, result) {
    const state = this.core.getCartState();
    this.dispatchEvent(new CustomEvent('open-store:cart-update', {
      bubbles: true,
      composed: true,
      detail: {
        action,
        result,
        items: state.items,
        count: state.count,
        subtotalCents: state.subtotalCents,
        discountCents: state.discountCents,
        totalCents: state.totalCents,
        formattedTotal: state.totalFormatted,
        state,
      },
    }));
  }

  /* ==========================================================================
     Rendering
     ========================================================================== */

  render() {
    const cartState = this.core.getCartState();
    const categories = this.core.getCategories();
    const filteredProducts = this.core.filterProducts({
      category: this._activeCategory,
      search: this._searchQuery,
      sort: this._activeSort,
    });

    const productsHtml = filteredProducts.length > 0
      ? filteredProducts.map(p => this._renderProductCard(p)).join('')
      : `<div class="open-store-empty-grid">
           <h3>No products found</h3>
           <p>Try searching for something else or clearing filters.</p>
         </div>`;

    const categoryPillsHtml = categories.map(cat => `
      <button class="open-store-pill ${cat === this._activeCategory ? 'active' : ''}" data-category="${cat}">
        ${cat}
      </button>
    `).join('');

    const cartDrawerHtml = this._renderCartDrawer(cartState);
    const receiptModalHtml = this._renderReceiptModal();

    const template = `
      ${this._useShadow ? `<style>${TEMPLATE_STYLES}</style>` : ''}
      <div class="open-store-container">
        <header class="open-store-header">
          <h2 class="open-store-title">
            <span>Store</span>
          </h2>
          <button class="open-store-cart-trigger" id="btn-open-cart">
            <span>🛒 Cart</span>
            <span class="open-store-badge">${cartState.count}</span>
            <span>${cartState.totalFormatted}</span>
          </button>
        </header>

        <div class="open-store-controls">
          <div class="open-store-search">
            <span class="open-store-search-icon">🔍</span>
            <input type="text" id="store-search-input" placeholder="Search catalog..." value="${this._escape(this._searchQuery)}">
          </div>
          <div class="open-store-categories">
            ${categoryPillsHtml}
          </div>
          <select class="open-store-sort" id="store-sort-select">
            <option value="featured" ${this._activeSort === 'featured' ? 'selected' : ''}>Featured</option>
            <option value="price-asc" ${this._activeSort === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
            <option value="price-desc" ${this._activeSort === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
            <option value="name-asc" ${this._activeSort === 'name-asc' ? 'selected' : ''}>Name: A to Z</option>
            <option value="name-desc" ${this._activeSort === 'name-desc' ? 'selected' : ''}>Name: Z to A</option>
          </select>
        </div>

        <div class="open-store-grid">
          ${productsHtml}
        </div>

        ${cartDrawerHtml}
        ${receiptModalHtml}
      </div>
    `;

    this.root.innerHTML = template;
    this._bindEvents();
  }

  _renderProductCard(p) {
    const isOutOfStock = !p.inStock;
    const imageContent = p.image
      ? `<img src="${p.image}" alt="${this._escape(p.name)}" class="open-store-product-image">`
      : `<div class="open-store-product-image">📦</div>`;

    return `
      <div class="open-store-product-card" data-product-id="${p.id}">
        ${imageContent}
        <div class="open-store-product-category">${this._escape(p.category)}</div>
        <h3 class="open-store-product-title">${this._escape(p.name)}</h3>
        <p class="open-store-product-desc">${this._escape(p.description)}</p>
        <div class="open-store-product-footer">
          <span class="open-store-price">${p.priceFormatted}</span>
          <button class="open-store-btn-add" data-add-id="${p.id}" ${isOutOfStock ? 'disabled' : ''}>
            ${isOutOfStock ? 'Sold Out' : '+ Add'}
          </button>
        </div>
      </div>
    `;
  }

  _renderCartDrawer(cart) {
    const itemsHtml = cart.items.length > 0
      ? cart.items.map(item => `
          <div class="open-store-cart-item" data-cart-id="${item.id}">
            <div class="open-store-cart-item-info">
              <div class="open-store-cart-item-name">${this._escape(item.name)}</div>
              <div class="open-store-cart-item-unit">${formatCurrency(item.unitPriceCents, this.core.currency)} each</div>
            </div>
            <div class="open-store-qty-controls">
              <button class="open-store-qty-btn" data-qty-change="-1" data-item-id="${item.id}">-</button>
              <span class="open-store-qty-val">${item.quantity}</span>
              <button class="open-store-qty-btn" data-qty-change="1" data-item-id="${item.id}">+</button>
            </div>
            <div class="open-store-cart-item-total">
              ${formatCurrency(item.totalCents, this.core.currency)}
            </div>
            <button class="open-store-btn-remove" data-remove-id="${item.id}" title="Remove item">✕</button>
          </div>
        `).join('')
      : `<div class="open-store-cart-empty">
           <p style="font-size: 32px; margin: 0 0 10px 0;">🛒</p>
           <p>Your shopping cart is empty.</p>
         </div>`;

    return `
      <div class="open-store-cart-overlay ${this._isCartOpen ? 'open' : ''}">
        <div class="open-store-cart-drawer">
          <div class="open-store-cart-header">
            <h3>Shopping Cart (${cart.count})</h3>
            <button class="open-store-close-btn" id="btn-close-cart">✕</button>
          </div>

          <div class="open-store-cart-body">
            ${itemsHtml}
          </div>

          ${cart.items.length > 0 ? `
            <div class="open-store-cart-footer">
              ${cart.coupon ? `
                <div class="open-store-coupon-badge">
                  <span>🏷️ Coupon: <strong>${this._escape(cart.coupon.code)}</strong> (-${cart.discountFormatted})</span>
                  <button class="open-store-close-btn" id="btn-remove-coupon" style="color: inherit; font-size: 14px;">✕</button>
                </div>
              ` : `
                <div class="open-store-coupon-bar">
                  <input type="text" class="open-store-coupon-input" id="coupon-code-input" placeholder="Coupon code">
                  <button class="open-store-coupon-btn" id="btn-apply-coupon">Apply</button>
                </div>
              `}

              ${cart.lastCouponNotice ? `
                <div class="open-store-notice">${this._escape(cart.lastCouponNotice)}</div>
              ` : ''}

              <div class="open-store-summary-row">
                <span>Subtotal</span>
                <span>${cart.subtotalFormatted}</span>
              </div>
              ${cart.discountCents > 0 ? `
                <div class="open-store-summary-row" style="color: #34d399;">
                  <span>Discount</span>
                  <span>-${cart.discountFormatted}</span>
                </div>
              ` : ''}
              <div class="open-store-summary-row">
                <span>Shipping</span>
                <span>${cart.shippingFormatted}</span>
              </div>
              <div class="open-store-summary-row total">
                <span>Total</span>
                <span>${cart.totalFormatted}</span>
              </div>

              <div class="open-store-checkout-actions">
                <button class="open-store-btn-wa" id="btn-checkout-wa">
                  <span>📱 Order via WhatsApp</span>
                </button>
                <button class="open-store-btn-receipt" id="btn-open-receipt">
                  <span>🧾 View Printable Receipt</span>
                </button>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  _renderReceiptModal() {
    if (!this._isReceiptOpen) return '';

    return `
      <div class="open-store-modal-overlay open">
        <div class="open-store-modal-content">
          <button class="open-store-modal-close" id="btn-close-receipt">✕</button>
          ${this._receiptHtml}
        </div>
      </div>
    `;
  }

  _bindEvents() {
    // Cart open / close
    const btnOpenCart = this.root.querySelector('#btn-open-cart');
    if (btnOpenCart) {
      btnOpenCart.onclick = () => this.openCart();
    }
    const btnCloseCart = this.root.querySelector('#btn-close-cart');
    if (btnCloseCart) {
      btnCloseCart.onclick = () => this.closeCart();
    }

    // Category pills
    const pills = this.root.querySelectorAll('.open-store-pill');
    for (const pill of pills) {
      pill.onclick = () => {
        this._activeCategory = pill.dataset.category;
        this.render();
      };
    }

    // Search input
    const searchInput = this.root.querySelector('#store-search-input');
    if (searchInput) {
      searchInput.oninput = (e) => {
        this._searchQuery = e.target.value;
        this._updateProductGridOnly();
      };
    }

    // Sort select
    const sortSelect = this.root.querySelector('#store-sort-select');
    if (sortSelect) {
      sortSelect.onchange = (e) => {
        this._activeSort = e.target.value;
        this.render();
      };
    }

    // Add to cart buttons
    const addBtns = this.root.querySelectorAll('[data-add-id]');
    for (const btn of addBtns) {
      btn.onclick = (e) => {
        e.stopPropagation();
        const prodId = btn.dataset.addId;
        this.addToCart(prodId, 1);
      };
    }

    // Product card click
    const cards = this.root.querySelectorAll('.open-store-product-card');
    for (const card of cards) {
      card.onclick = () => {
        const prod = this.core.getProduct(card.dataset.productId);
        if (prod) {
          this.dispatchEvent(new CustomEvent('open-store:product-click', {
            bubbles: true,
            composed: true,
            detail: { product: prod },
          }));
        }
      };
    }

    // Cart Quantity +/- buttons
    const qtyBtns = this.root.querySelectorAll('[data-qty-change]');
    for (const btn of qtyBtns) {
      btn.onclick = () => {
        const itemId = btn.dataset.itemId;
        const change = parseInt(btn.dataset.qtyChange, 10);
        const item = this.core.items.find(i => i.id === itemId);
        if (item) {
          this.updateQuantity(itemId, item.quantity + change);
        }
      };
    }

    // Cart Remove item buttons
    const removeBtns = this.root.querySelectorAll('[data-remove-id]');
    for (const btn of removeBtns) {
      btn.onclick = () => {
        this.removeFromCart(btn.dataset.removeId);
      };
    }

    // Coupon Apply
    const btnApplyCoupon = this.root.querySelector('#btn-apply-coupon');
    const couponInput = this.root.querySelector('#coupon-code-input');
    if (btnApplyCoupon && couponInput) {
      btnApplyCoupon.onclick = () => {
        const code = couponInput.value.trim();
        if (code) {
          const res = this.applyCoupon(code);
          if (!res.success) {
            alert(res.reason || 'Invalid coupon.');
          }
        }
      };
    }

    // Coupon Remove
    const btnRemoveCoupon = this.root.querySelector('#btn-remove-coupon');
    if (btnRemoveCoupon) {
      btnRemoveCoupon.onclick = () => this.removeCoupon();
    }

    // WhatsApp Checkout
    const btnCheckoutWa = this.root.querySelector('#btn-checkout-wa');
    if (btnCheckoutWa) {
      btnCheckoutWa.onclick = () => {
        const url = this.getWhatsAppCheckoutUrl();
        this.dispatchEvent(new CustomEvent('open-store:checkout', {
          bubbles: true,
          composed: true,
          detail: { type: 'whatsapp', url, cart: this.core.getCartState() },
        }));
        if (typeof window !== 'undefined') {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
      };
    }

    // Printable Receipt Modal Open/Close
    const btnOpenReceipt = this.root.querySelector('#btn-open-receipt');
    if (btnOpenReceipt) {
      btnOpenReceipt.onclick = () => {
        this.openReceiptModal();
      };
    }

    const btnCloseReceipt = this.root.querySelector('#btn-close-receipt');
    if (btnCloseReceipt) {
      btnCloseReceipt.onclick = () => {
        this.closeReceiptModal();
      };
    }
  }

  _updateProductGridOnly() {
    const grid = this.root.querySelector('.open-store-grid');
    if (!grid) return;

    const filtered = this.core.filterProducts({
      category: this._activeCategory,
      search: this._searchQuery,
      sort: this._activeSort,
    });

    grid.innerHTML = filtered.length > 0
      ? filtered.map(p => this._renderProductCard(p)).join('')
      : `<div class="open-store-empty-grid">
           <h3>No products found</h3>
           <p>Try searching for something else or clearing filters.</p>
         </div>`;

    // Rebind add buttons
    const addBtns = grid.querySelectorAll('[data-add-id]');
    for (const btn of addBtns) {
      btn.onclick = (e) => {
        e.stopPropagation();
        this.addToCart(btn.dataset.addId, 1);
      };
    }
  }

  _escape(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

// Auto-register custom element if in browser environment
if (typeof window !== 'undefined' && typeof customElements !== 'undefined' && !customElements.get('open-store')) {
  customElements.define('open-store', OpenStoreElement);
}

export { OpenStoreElement as OpenStore };
