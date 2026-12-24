/**
 * OpenForms Custom Web Component (<open-forms>)
 * Drop-in, zero-dependency multi-step wizard web component with Shadow/Light DOM,
 * Form-Associated Custom Element (FACE) support, dynamic conditional branching,
 * file upload simulation, and accessible progress indicators.
 */

import { OpenFormsCore, validateFile, simulateFileUpload } from './core.js';

export class OpenFormsElement extends (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) {
  static get formAssociated() {
    return true;
  }

  static get observedAttributes() {
    return [
      'schema',
      'endpoint',
      'mode',
      'whatsapp',
      'bot-field',
      'current-step',
      'theme',
      'render-mode',
      'light-dom'
    ];
  }

  constructor() {
    super();
    this.core = new OpenFormsCore();
    this._isSubmitting = false;
    this._submissionSuccess = false;
    this._submissionResponse = null;

    if (typeof this.attachInternals === 'function') {
      try {
        this.internals = this.attachInternals();
      } catch (_) {
        this.internals = null;
      }
    } else {
      this.internals = null;
    }

    const isLightDom = this.hasAttribute('light-dom') || this.getAttribute('render-mode') === 'light';
    this.root = isLightDom ? this : this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this._syncFromAttributes();
    this.render();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    this._syncAttribute(name, newValue);
    if (this.isConnected) {
      this.render();
    }
  }

  _syncFromAttributes() {
    for (const attr of OpenFormsElement.observedAttributes) {
      if (this.hasAttribute(attr)) {
        this._syncAttribute(attr, this.getAttribute(attr));
      }
    }
  }

  _syncAttribute(name, value) {
    if (!value && value !== '0') return;

    switch (name) {
      case 'schema':
        try {
          const parsed = typeof value === 'string' ? JSON.parse(value) : value;
          this.setSchema(parsed);
        } catch (_) {}
        break;
      case 'endpoint':
        this.core.endpoint = value;
        break;
      case 'mode':
        this.core.mode = value;
        break;
      case 'whatsapp':
        this.core.whatsapp = value;
        break;
      case 'bot-field':
        this.core.botField = value;
        break;
      case 'current-step':
        this.goToStep(parseInt(value, 10));
        break;
    }
  }

  // --- Public Methods ---

  setSchema(schema) {
    if (!schema) return;
    this.core.id = schema.id || this.core.id;
    this.core.title = schema.title || this.core.title;
    if (schema.endpoint) this.core.endpoint = schema.endpoint;
    if (schema.mode) this.core.mode = schema.mode;
    if (schema.whatsapp) this.core.whatsapp = schema.whatsapp;
    if (schema.steps) this.core.setSteps(schema.steps);
    if (schema.initialData) this.core.setFormData(schema.initialData);
    this.render();
  }

  getSchema() {
    return {
      id: this.core.id,
      title: this.core.title,
      steps: this.core.steps,
      endpoint: this.core.endpoint,
      mode: this.core.mode,
      whatsapp: this.core.whatsapp
    };
  }

  nextStep() {
    const res = this.core.nextStep();
    if (res.success) {
      this._emitStepChangeEvent();
    }
    this.render();
    return res;
  }

  prevStep() {
    const res = this.core.prevStep();
    if (res.success) {
      this._emitStepChangeEvent();
    }
    this.render();
    return res;
  }

  goToStep(index) {
    if (this.core.goToStep(index)) {
      this._emitStepChangeEvent();
      this.render();
      return true;
    }
    return false;
  }

  setFormData(data) {
    this.core.setFormData(data);
    this._updateFACEValue();
    this.render();
  }

  getFormData() {
    return this.core.getFormData();
  }

  validateField(fieldId) {
    const res = this.core.validateField(fieldId);
    this.render();
    return res;
  }

  validateCurrentStep() {
    const res = this.core.validateCurrentStep();
    this.render();
    return res;
  }

  validateAll() {
    const res = this.core.validateAll();
    this.render();
    return res;
  }

  async submit() {
    this._isSubmitting = true;
    this.render();

    try {
      const result = await this.core.submit();
      this._isSubmitting = false;

      if (result.success) {
        this._submissionSuccess = true;
        this._submissionResponse = result;

        this.dispatchEvent(new CustomEvent('open-forms:submit', {
          bubbles: true,
          composed: true,
          detail: result
        }));
      }

      this.render();
      return result;
    } catch (err) {
      this._isSubmitting = false;
      this.render();
      return { success: false, error: err.message };
    }
  }

  reset() {
    this.core.reset();
    this._isSubmitting = false;
    this._submissionSuccess = false;
    this._submissionResponse = null;
    this._updateFACEValue();
    this._emitStepChangeEvent();
    this.render();
  }

  _emitStepChangeEvent() {
    const progress = this.core.getProgress();
    this.dispatchEvent(new CustomEvent('open-forms:step-change', {
      bubbles: true,
      composed: true,
      detail: {
        stepIndex: this.core.currentStepIndex,
        step: this.core.getCurrentStep(),
        currentStep: progress.currentStep,
        totalSteps: progress.totalSteps,
        percentage: progress.percentage
      }
    }));
  }

  _updateFACEValue() {
    if (this.internals && typeof this.internals.setFormValue === 'function') {
      const data = this.core.getFormData();
      const fd = new FormData();
      for (const [k, v] of Object.entries(data)) {
        if (v !== undefined && v !== null) {
          fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        }
      }
      this.internals.setFormValue(fd);
    }
  }

  // --- Rendering & CSS ---

  _getStyles() {
    return `
      :host {
        display: block;
        box-sizing: border-box;
        font-family: var(--open-forms-font, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
        color: var(--open-forms-text, #f1f5f9);
        --primary: var(--open-forms-primary, #6366f1);
        --primary-glow: var(--open-forms-glow, rgba(99, 102, 241, 0.25));
        --surface: var(--open-forms-bg, #0b1120);
        --surface-card: var(--open-forms-card, rgba(30, 41, 59, 0.7));
        --border: var(--open-forms-border, rgba(255, 255, 255, 0.1));
        --text-muted: var(--open-forms-muted, #94a3b8);
        --radius: var(--open-forms-radius, 1rem);
        --error: #f43f5e;
      }
      *, *::before, *::after { box-sizing: inherit; }
      .forms-container {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 1.75rem;
        max-width: 640px;
        margin: 0 auto;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
      }
      .forms-header {
        margin-bottom: 1.5rem;
      }
      .forms-title {
        font-size: 1.35rem;
        font-weight: 700;
        margin: 0 0 0.5rem;
        color: #fff;
      }
      .forms-desc {
        font-size: 0.9rem;
        color: var(--text-muted);
        margin: 0;
      }

      /* Progress Bar */
      .progress-wrapper {
        margin-bottom: 1.5rem;
      }
      .progress-label-row {
        display: flex;
        justify-content: space-between;
        font-size: 0.8rem;
        color: var(--text-muted);
        margin-bottom: 0.5rem;
        font-weight: 500;
      }
      .progress-track {
        height: 6px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 9999px;
        overflow: hidden;
      }
      .progress-fill {
        height: 100%;
        background: var(--primary);
        border-radius: 9999px;
        transition: width 0.3s ease;
        box-shadow: 0 0 10px var(--primary-glow);
      }

      /* Field Controls */
      .field-group {
        margin-bottom: 1.25rem;
      }
      .field-label {
        display: block;
        font-size: 0.875rem;
        font-weight: 600;
        color: #e2e8f0;
        margin-bottom: 0.4rem;
      }
      .field-label .required-star {
        color: var(--error);
        margin-left: 0.2rem;
      }
      .field-input, .field-select, .field-textarea {
        width: 100%;
        background: var(--surface-card);
        border: 1px solid var(--border);
        border-radius: 0.5rem;
        padding: 0.7rem 0.9rem;
        color: #fff;
        font-size: 0.925rem;
        transition: border-color 0.2s, box-shadow 0.2s;
      }
      .field-input:focus, .field-select:focus, .field-textarea:focus {
        outline: none;
        border-color: var(--primary);
        box-shadow: 0 0 8px var(--primary-glow);
      }
      .field-input.has-error, .field-select.has-error, .field-textarea.has-error {
        border-color: var(--error);
      }
      .field-error-msg {
        font-size: 0.775rem;
        color: var(--error);
        margin-top: 0.35rem;
        display: flex;
        align-items: center;
        gap: 0.25rem;
      }

      /* Radio & Checkbox */
      .choice-group {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .choice-item {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.9rem;
        color: #e2e8f0;
        cursor: pointer;
      }
      .choice-item input {
        accent-color: var(--primary);
        width: 16px;
        height: 16px;
        cursor: pointer;
      }

      /* File Upload Zone */
      .file-dropzone {
        border: 2px dashed var(--border);
        border-radius: 0.75rem;
        padding: 1.5rem;
        text-align: center;
        background: rgba(255, 255, 255, 0.02);
        cursor: pointer;
        transition: border-color 0.2s, background 0.2s;
      }
      .file-dropzone:hover, .file-dropzone.drag-over {
        border-color: var(--primary);
        background: rgba(99, 102, 241, 0.05);
      }
      .file-preview {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: var(--surface-card);
        border: 1px solid var(--border);
        border-radius: 0.5rem;
        padding: 0.65rem 0.85rem;
        margin-top: 0.5rem;
        font-size: 0.85rem;
      }
      .file-remove-btn {
        background: transparent;
        border: none;
        color: var(--error);
        cursor: pointer;
        font-size: 1.1rem;
      }

      /* Action Navigation */
      .actions-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 1.75rem;
        border-top: 1px solid var(--border);
        padding-top: 1.25rem;
      }
      .btn {
        padding: 0.7rem 1.4rem;
        border-radius: 0.5rem;
        font-size: 0.925rem;
        font-weight: 600;
        cursor: pointer;
        border: none;
        transition: all 0.2s;
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        text-decoration: none;
      }
      .btn-primary {
        background: var(--primary);
        color: #fff;
      }
      .btn-primary:hover:not(:disabled) {
        opacity: 0.9;
        transform: translateY(-1px);
        box-shadow: 0 4px 12px var(--primary-glow);
      }
      .btn-primary:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .btn-secondary {
        background: var(--surface-card);
        border: 1px solid var(--border);
        color: #fff;
      }
      .btn-secondary:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.1);
      }
      .btn-success {
        background: #10b981;
        color: #fff;
      }
      .btn-success:hover { opacity: 0.9; }

      /* Success Screen */
      .success-box {
        text-align: center;
        padding: 2rem 1rem;
      }
      .success-icon {
        width: 64px;
        height: 64px;
        border-radius: 9999px;
        background: rgba(16, 185, 129, 0.2);
        color: #10b981;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 2rem;
        margin: 0 auto 1.25rem;
      }
    `;
  }

  render() {
    if (!this.root) return;

    if (this._submissionSuccess) {
      this.root.innerHTML = `
        <style>${this._getStyles()}</style>
        <div class="forms-container">
          <div class="success-box">
            <div class="success-icon">&check;</div>
            <h3 style="margin: 0 0 0.5rem; font-size: 1.4rem; color: #fff;">Submission Received!</h3>
            <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 1.5rem;">
              Thank you for reaching out. We have successfully logged your submission.
            </p>
            ${this._submissionResponse?.whatsappUrl ? `
              <div style="margin-bottom: 1.5rem;">
                <a href="${this._submissionResponse.whatsappUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-success">
                  💬 Continue to WhatsApp
                </a>
              </div>
            ` : ''}
            <button class="btn btn-secondary" id="btn-submit-another">Submit Another Response</button>
          </div>
        </div>
      `;
      this.root.querySelector('#btn-submit-another')?.addEventListener('click', () => {
        this.reset();
      });
      return;
    }

    const currentStep = this.core.getCurrentStep();
    const progress = this.core.getProgress();
    const isFirst = this.core.isFirstStep();
    const isLast = this.core.isLastStep();

    if (!currentStep) {
      this.root.innerHTML = `
        <style>${this._getStyles()}</style>
        <div class="forms-container">
          <div style="text-align: center; color: var(--text-muted); padding: 2rem;">No active steps defined.</div>
        </div>
      `;
      return;
    }

    const visibleFields = currentStep.fields.filter(f => this.core.isFieldVisible(f));

    this.root.innerHTML = `
      <style>${this._getStyles()}</style>
      <div class="forms-container">
        <!-- Header -->
        <div class="forms-header">
          <h3 class="forms-title">${currentStep.title || this.core.title}</h3>
          ${currentStep.description ? `<p class="forms-desc">${currentStep.description}</p>` : ''}
        </div>

        <!-- Accessible Progress Bar -->
        <div class="progress-wrapper">
          <div class="progress-label-row">
            <span>Step ${progress.currentStep} of ${progress.totalSteps}</span>
            <span>${progress.percentage}% Completed</span>
          </div>
          <div
            class="progress-track"
            role="progressbar"
            aria-valuenow="${progress.percentage}"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuetext="Step ${progress.currentStep} of ${progress.totalSteps}, ${progress.percentage} percent complete">
            <div class="progress-fill" style="width: ${progress.percentage}%;"></div>
          </div>
        </div>

        <!-- Form Body -->
        <form id="step-form" novalidate>
          ${visibleFields.map(field => this._renderField(field)).join('')}

          <!-- Navigation Controls -->
          <div class="actions-row">
            <div>
              ${!isFirst ? `<button type="button" class="btn btn-secondary" id="btn-prev">&larr; Back</button>` : ''}
            </div>
            <div>
              ${isLast ? `
                <button type="submit" class="btn btn-primary" id="btn-submit" ${this._isSubmitting ? 'disabled' : ''}>
                  ${this._isSubmitting ? 'Submitting...' : 'Submit Form &check;'}
                </button>
              ` : `
                <button type="button" class="btn btn-primary" id="btn-next">
                  Next Step &rarr;
                </button>
              `}
            </div>
          </div>
        </form>
      </div>
    `;

    this._attachEventListeners();
  }

  _renderField(field) {
    const value = this.core.formData[field.id] !== undefined ? this.core.formData[field.id] : '';
    const error = this.core.errors[field.id];
    const hasError = !!error;

    let inputHtml = '';

    switch (field.type) {
      case 'textarea':
        inputHtml = `
          <textarea
            class="field-textarea ${hasError ? 'has-error' : ''}"
            id="input-${field.id}"
            data-field-id="${field.id}"
            rows="${field.rows || 3}"
            placeholder="${field.placeholder || ''}"
            ${field.required ? 'required' : ''}>${value}</textarea>
        `;
        break;

      case 'select':
        inputHtml = `
          <select
            class="field-select ${hasError ? 'has-error' : ''}"
            id="input-${field.id}"
            data-field-id="${field.id}"
            ${field.required ? 'required' : ''}>
            <option value="" disabled ${!value ? 'selected' : ''}>${field.placeholder || 'Select an option'}</option>
            ${(field.options || []).map(opt => {
              const optVal = typeof opt === 'object' ? opt.value : opt;
              const optLabel = typeof opt === 'object' ? opt.label : opt;
              return `<option value="${optVal}" ${String(value) === String(optVal) ? 'selected' : ''}>${optLabel}</option>`;
            }).join('')}
          </select>
        `;
        break;

      case 'radio':
        inputHtml = `
          <div class="choice-group">
            ${(field.options || []).map(opt => {
              const optVal = typeof opt === 'object' ? opt.value : opt;
              const optLabel = typeof opt === 'object' ? opt.label : opt;
              const checked = String(value) === String(optVal);
              return `
                <label class="choice-item">
                  <input
                    type="radio"
                    name="${field.id}"
                    value="${optVal}"
                    data-field-id="${field.id}"
                    ${checked ? 'checked' : ''}>
                  <span>${optLabel}</span>
                </label>
              `;
            }).join('')}
          </div>
        `;
        break;

      case 'checkbox':
        inputHtml = `
          <label class="choice-item">
            <input
              type="checkbox"
              id="input-${field.id}"
              data-field-id="${field.id}"
              ${value === true || value === 'true' ? 'checked' : ''}>
            <span>${field.label || 'Agree'}</span>
          </label>
        `;
        break;

      case 'file':
        inputHtml = `
          <div class="file-dropzone" id="dropzone-${field.id}" data-field-id="${field.id}">
            <div style="font-size: 1.5rem; margin-bottom: 0.25rem;">📎</div>
            <div style="font-size: 0.85rem; color: #fff; font-weight: 600;">Drag & drop file here or click to browse</div>
            <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.2rem;">
              ${field.accept ? `Accepted formats: ${field.accept}` : 'All formats'} ${field.maxSize ? `(Max: ${field.maxSize})` : ''}
            </div>
            <input
              type="file"
              id="file-input-${field.id}"
              data-field-id="${field.id}"
              style="display: none;"
              ${field.accept ? `accept="${field.accept}"` : ''}>
          </div>
          ${value && typeof value === 'object' ? `
            <div class="file-preview">
              <span>📄 <strong>${value.name}</strong> (${Math.round((value.size || 0) / 1024)} KB)</span>
              <button type="button" class="file-remove-btn" data-remove-file="${field.id}" title="Remove file">&times;</button>
            </div>
          ` : ''}
        `;
        break;

      default: // text, email, tel, number, url, etc.
        inputHtml = `
          <input
            type="${field.type || 'text'}"
            class="field-input ${hasError ? 'has-error' : ''}"
            id="input-${field.id}"
            data-field-id="${field.id}"
            value="${value}"
            placeholder="${field.placeholder || ''}"
            ${field.required ? 'required' : ''}>
        `;
    }

    return `
      <div class="field-group" id="group-${field.id}">
        ${field.type !== 'checkbox' ? `
          <label class="field-label" for="input-${field.id}">
            ${field.label}
            ${field.required ? `<span class="required-star">*</span>` : ''}
          </label>
        ` : ''}
        ${inputHtml}
        ${hasError ? `<div class="field-error-msg">⚠️ ${error}</div>` : ''}
      </div>
    `;
  }

  _attachEventListeners() {
    const root = this.root;

    // Field value sync
    root.querySelectorAll('input, select, textarea').forEach(input => {
      const fieldId = input.getAttribute('data-field-id');
      if (!fieldId) return;

      const syncHandler = (e) => {
        let val = e.target.value;
        if (e.target.type === 'checkbox') {
          val = e.target.checked;
        } else if (e.target.type === 'radio') {
          if (!e.target.checked) return;
        }
        this.core.setFieldValue(fieldId, val);
        this._updateFACEValue();

        this.dispatchEvent(new CustomEvent('open-forms:field-change', {
          bubbles: true,
          composed: true,
          detail: { fieldId, value: val, formData: this.core.getFormData() }
        }));
      };

      input.addEventListener('input', syncHandler);
      input.addEventListener('change', syncHandler);

      // Blur validation
      input.addEventListener('blur', () => {
        const res = this.core.validateField(fieldId);
        const group = root.querySelector(`#group-${fieldId}`);
        if (!group) return;

        const existingErr = group.querySelector('.field-error-msg');
        if (!res.valid && res.error) {
          input.classList.add('has-error');
          if (!existingErr) {
            const errDiv = document.createElement('div');
            errDiv.className = 'field-error-msg';
            errDiv.innerHTML = `⚠️ ${res.error}`;
            group.appendChild(errDiv);
          } else {
            existingErr.innerHTML = `⚠️ ${res.error}`;
          }
        } else {
          input.classList.remove('has-error');
          if (existingErr) existingErr.remove();
        }
      });
    });

    // File Dropzones
    root.querySelectorAll('.file-dropzone').forEach(dropzone => {
      const fieldId = dropzone.getAttribute('data-field-id');
      const fileInput = root.querySelector(`#file-input-${fieldId}`);
      if (!fileInput) return;

      dropzone.addEventListener('click', () => fileInput.click());

      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });

      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('drag-over');
      });

      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          this._handleFileSelection(fieldId, e.dataTransfer.files[0]);
        }
      });

      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          this._handleFileSelection(fieldId, e.target.files[0]);
        }
      });
    });

    // Remove file button
    root.querySelectorAll('[data-remove-file]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fieldId = btn.getAttribute('data-remove-file');
        this.core.setFieldValue(fieldId, null);
        this.render();
      });
    });

    // Navigation buttons
    const btnNext = root.querySelector('#btn-next');
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        this.nextStep();
      });
    }

    const btnPrev = root.querySelector('#btn-prev');
    if (btnPrev) {
      btnPrev.addEventListener('click', () => {
        this.prevStep();
      });
    }

    const stepForm = root.querySelector('#step-form');
    if (stepForm) {
      stepForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (this.core.isLastStep()) {
          this.submit();
        } else {
          this.nextStep();
        }
      });
    }
  }

  async _handleFileSelection(fieldId, file) {
    const currentStep = this.core.getCurrentStep();
    const field = currentStep?.fields.find(f => f.id === fieldId);
    if (!field) return;

    // Validate file
    const validation = validateFile(file, {
      accept: field.accept,
      maxSize: field.maxSize
    });

    if (!validation.valid) {
      this.core.errors[fieldId] = validation.error;
      this.render();
      return;
    }

    // Simulate file upload with Base64 capture
    const uploadedFileMeta = await simulateFileUpload(file);
    this.core.setFieldValue(fieldId, uploadedFileMeta);
    this.render();
  }
}

// Auto-registration
if (typeof customElements !== 'undefined' && !customElements.get('open-forms')) {
  customElements.define('open-forms', OpenFormsElement);
}

export default OpenFormsElement;
