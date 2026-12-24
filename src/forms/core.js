/**
 * OpenForms Core Engine (Headless)
 * Multi-step wizard state machine with reactive condition branching,
 * step skipping, progress tracking, file handling simulation, and validation.
 * Zero DOM dependencies. 100% Node.js & browser portable.
 */

import { validateForm, validateValue } from './validation.js';
import {
  serializeNetlify,
  serializeWebhook,
  serializeWhatsApp,
  submitNetlify,
  submitWebhook
} from './submission.js';

/**
 * Evaluates dynamic conditional branching rules against current form data.
 * Supports showIf / skipIf with equals, notEquals, contains, in, greaterThan, isNotEmpty, etc.
 * @param {Object} condition - Rule or compound rule
 * @param {Object} formData - Current form values
 * @returns {boolean}
 */
export function evaluateCondition(condition, formData = {}) {
  if (!condition || typeof condition !== 'object') {
    return true; // No condition means always show / proceed
  }

  // Compound: ALL (Logical AND)
  if (Array.isArray(condition.all)) {
    return condition.all.every(c => evaluateCondition(c, formData));
  }

  // Compound: ANY (Logical OR)
  if (Array.isArray(condition.any)) {
    return condition.any.some(c => evaluateCondition(c, formData));
  }

  const { field, operator = 'equals', value: targetValue } = condition;
  if (!field) return true;

  const actualValue = formData[field];

  switch (operator.toLowerCase()) {
    case 'equals':
    case 'eq':
    case '==':
      return actualValue === targetValue || String(actualValue) === String(targetValue);

    case 'notequals':
    case 'neq':
    case '!=':
      return actualValue !== targetValue && String(actualValue) !== String(targetValue);

    case 'contains':
      if (Array.isArray(actualValue)) {
        return actualValue.includes(targetValue);
      }
      if (typeof actualValue === 'string') {
        return actualValue.toLowerCase().includes(String(targetValue).toLowerCase());
      }
      return false;

    case 'notcontains':
      if (Array.isArray(actualValue)) {
        return !actualValue.includes(targetValue);
      }
      if (typeof actualValue === 'string') {
        return !actualValue.toLowerCase().includes(String(targetValue).toLowerCase());
      }
      return true;

    case 'in':
      if (Array.isArray(targetValue)) {
        return targetValue.includes(actualValue) || targetValue.map(String).includes(String(actualValue));
      }
      return false;

    case 'notin':
      if (Array.isArray(targetValue)) {
        return !targetValue.includes(actualValue) && !targetValue.map(String).includes(String(actualValue));
      }
      return true;

    case 'greaterthan':
    case 'gt':
    case '>':
      return Number(actualValue) > Number(targetValue);

    case 'lessthan':
    case 'lt':
    case '<':
      return Number(actualValue) < Number(targetValue);

    case 'greaterthanorequal':
    case 'gte':
    case '>=':
      return Number(actualValue) >= Number(targetValue);

    case 'lessthanorequal':
    case 'lte':
    case '<=':
      return Number(actualValue) <= Number(targetValue);

    case 'isnotempty':
    case 'notempty':
      return (
        actualValue !== null &&
        actualValue !== undefined &&
        actualValue !== '' &&
        !(Array.isArray(actualValue) && actualValue.length === 0)
      );

    case 'isempty':
    case 'empty':
      return (
        actualValue === null ||
        actualValue === undefined ||
        actualValue === '' ||
        (Array.isArray(actualValue) && actualValue.length === 0)
      );

    default:
      return false;
  }
}

/**
 * Validates a file object against MIME types and maximum size.
 * @param {Object} file - File object or simulated { name, size, type }
 * @param {Object} options
 * @param {string} [options.accept] - e.g. 'image/*,application/pdf'
 * @param {number|string} [options.maxSize] - Max bytes or string e.g. '5MB'
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateFile(file, options = {}) {
  if (!file) return { valid: false, error: 'No file provided.' };

  const { accept, maxSize } = options;

  // 1. Size Check
  let maxBytes = typeof maxSize === 'number' ? maxSize : null;
  if (typeof maxSize === 'string') {
    const match = maxSize.match(/^(\d+(?:\.\d+)?)\s*(kb|mb|gb)?$/i);
    if (match) {
      const val = parseFloat(match[1]);
      const unit = (match[2] || 'b').toLowerCase();
      if (unit === 'kb') maxBytes = val * 1024;
      else if (unit === 'mb') maxBytes = val * 1024 * 1024;
      else if (unit === 'gb') maxBytes = val * 1024 * 1024 * 1024;
      else maxBytes = val;
    }
  }

  if (maxBytes !== null && file.size > maxBytes) {
    const formattedMax = (maxBytes / (1024 * 1024)).toFixed(1) + ' MB';
    return { valid: false, error: `File exceeds maximum allowed size of ${formattedMax}.` };
  }

  // 2. MIME / Extension Check
  if (accept) {
    const patterns = accept.split(',').map(s => s.trim().toLowerCase());
    const fileName = (file.name || '').toLowerCase();
    const fileType = (file.type || '').toLowerCase();

    const matches = patterns.some(pattern => {
      if (pattern.startsWith('.')) {
        return fileName.endsWith(pattern);
      }
      if (pattern.endsWith('/*')) {
        const prefix = pattern.slice(0, -2);
        return fileType.startsWith(prefix);
      }
      return fileType === pattern;
    });

    if (!matches) {
      return { valid: false, error: `File type not supported. Allowed: ${accept}` };
    }
  }

  return { valid: true };
}

/**
 * Simulates asynchronous file upload with progress notification and Base64 metadata.
 * @param {File|Object} file
 * @param {Function} [onProgress]
 * @returns {Promise<Object>}
 */
export async function simulateFileUpload(file, onProgress) {
  let dataUrl = '';

  if (typeof FileReader !== 'undefined' && file instanceof Blob) {
    dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  } else if (file && file.dataUrl) {
    dataUrl = file.dataUrl;
  } else {
    dataUrl = `data:${file.type || 'application/octet-stream'};base64,SIMULATED_ATTACHMENT_BYTES`;
  }

  // Simulate progress callback
  if (typeof onProgress === 'function') {
    onProgress(30);
    onProgress(70);
    onProgress(100);
  }

  return {
    name: file.name || 'attachment',
    size: file.size || 0,
    type: file.type || 'application/octet-stream',
    lastModified: file.lastModified || Date.now(),
    dataUrl,
    status: 'uploaded',
    progress: 100
  };
}

export class OpenFormsCore {
  /**
   * @param {Object} [schema={}]
   * @param {string} [schema.id='form']
   * @param {string} [schema.title='Form']
   * @param {Array<Object>} [schema.steps=[]]
   * @param {Object} [schema.initialData={}]
   * @param {string} [schema.endpoint='']
   * @param {string} [schema.mode='webhook'] - 'netlify' | 'webhook' | 'whatsapp'
   * @param {string} [schema.whatsapp='']
   */
  constructor(schema = {}) {
    this.id = schema.id || 'open-forms';
    this.title = schema.title || 'Form Wizard';
    this.steps = [];
    this.formData = {};
    this.errors = {};
    this.currentStepIndex = 0;
    this.endpoint = schema.endpoint || '';
    this.mode = schema.mode || 'webhook';
    this.whatsapp = schema.whatsapp || '';
    this.botField = schema.botField || 'bot-field';
    this.history = [0];

    if (schema.steps) {
      this.setSteps(schema.steps);
    }
    if (schema.initialData) {
      this.setFormData(schema.initialData);
    }
  }

  setSteps(steps) {
    if (!Array.isArray(steps)) {
      throw new TypeError('Steps must be an array');
    }
    this.steps = steps.map((step, idx) => ({
      id: step.id || `step-${idx + 1}`,
      title: step.title || `Step ${idx + 1}`,
      description: step.description || '',
      showIf: step.showIf,
      skipIf: step.skipIf,
      fields: Array.isArray(step.fields) ? step.fields.map((f, fIdx) => ({
        id: f.id || f.name || `field-${fIdx + 1}`,
        name: f.name || f.id || `field-${fIdx + 1}`,
        type: f.type || 'text',
        label: f.label || f.name || `Field ${fIdx + 1}`,
        placeholder: f.placeholder || '',
        required: f.required || false,
        options: f.options || [],
        showIf: f.showIf,
        hideIf: f.hideIf,
        accept: f.accept,
        maxSize: f.maxSize,
        rules: f.rules || {},
        defaultValue: f.defaultValue !== undefined ? f.defaultValue : ''
      })) : []
    }));

    // Initialize default values for fields
    for (const step of this.steps) {
      for (const f of step.fields) {
        if (f.defaultValue !== undefined && this.formData[f.id] === undefined) {
          this.formData[f.id] = f.defaultValue;
        }
      }
    }

    // Align step index to first active step
    this._alignStepIndex();
  }

  setFormData(data = {}) {
    this.formData = { ...this.formData, ...data };
    this._alignStepIndex();
  }

  setFieldValue(fieldId, value) {
    this.formData[fieldId] = value;
    // Clear error on edit
    if (this.errors[fieldId]) {
      delete this.errors[fieldId];
    }
  }

  getFormData() {
    return { ...this.formData };
  }

  /**
   * Evaluates if a given step is currently active (not skipped or hidden).
   * @param {number|Object} stepOrIndex
   * @returns {boolean}
   */
  isStepActive(stepOrIndex) {
    const step = typeof stepOrIndex === 'number' ? this.steps[stepOrIndex] : stepOrIndex;
    if (!step) return false;

    // Check showIf condition
    if (step.showIf && !evaluateCondition(step.showIf, this.formData)) {
      return false;
    }

    // Check skipIf condition
    if (step.skipIf && evaluateCondition(step.skipIf, this.formData)) {
      return false;
    }

    return true;
  }

  /**
   * Returns all currently active steps with their original indices.
   * @returns {Array<{ index: number, step: Object }>}
   */
  getActiveSteps() {
    return this.steps
      .map((step, index) => ({ index, step }))
      .filter(({ step }) => this.isStepActive(step));
  }

  /**
   * Evaluates if a specific field is visible according to showIf / hideIf.
   * @param {Object} field
   * @returns {boolean}
   */
  isFieldVisible(field) {
    if (!field) return false;

    if (field.showIf && !evaluateCondition(field.showIf, this.formData)) {
      return false;
    }
    if (field.hideIf && evaluateCondition(field.hideIf, this.formData)) {
      return false;
    }
    return true;
  }

  getCurrentStep() {
    return this.steps[this.currentStepIndex] || null;
  }

  /**
   * Calculates progress indicators based on active steps.
   * @returns {{ currentStep: number, totalSteps: number, percentage: number }}
   */
  getProgress() {
    const active = this.getActiveSteps();
    const totalSteps = Math.max(active.length, 1);
    const activeIndex = active.findIndex(item => item.index === this.currentStepIndex);
    const currentStep = activeIndex >= 0 ? activeIndex + 1 : 1;
    const percentage = Math.round((currentStep / totalSteps) * 100);

    return {
      currentStep,
      totalSteps,
      percentage
    };
  }

  isFirstStep() {
    const active = this.getActiveSteps();
    if (active.length === 0) return true;
    return this.currentStepIndex === active[0].index;
  }

  isLastStep() {
    const active = this.getActiveSteps();
    if (active.length === 0) return true;
    return this.currentStepIndex === active[active.length - 1].index;
  }

  _alignStepIndex() {
    if (this.steps.length === 0) return;
    if (!this.isStepActive(this.currentStepIndex)) {
      const active = this.getActiveSteps();
      if (active.length > 0) {
        this.currentStepIndex = active[0].index;
      }
    }
  }

  /**
   * Validates a single field by ID.
   * @param {string} fieldId
   * @returns {{ valid: boolean, error: string | null }}
   */
  validateField(fieldId) {
    let targetField = null;
    for (const step of this.steps) {
      targetField = step.fields.find(f => f.id === fieldId);
      if (targetField) break;
    }

    if (!targetField || !this.isFieldVisible(targetField)) {
      return { valid: true, error: null };
    }

    const value = this.formData[fieldId];
    const result = validateValue(value, {
      required: targetField.required,
      ...(targetField.rules || {})
    }, this.formData);

    if (!result.valid && result.error) {
      this.errors[fieldId] = result.error;
    } else {
      delete this.errors[fieldId];
    }

    return result;
  }

  /**
   * Validates all visible fields in the current active step.
   * @returns {{ valid: boolean, errors: Object<string, string> }}
   */
  validateCurrentStep() {
    const currentStep = this.getCurrentStep();
    if (!currentStep) return { valid: true, errors: {} };

    const visibleFields = currentStep.fields.filter(f => this.isFieldVisible(f));
    const result = validateForm(this.formData, visibleFields);

    this.errors = { ...this.errors, ...result.errors };
    // Clear resolved errors for this step
    for (const f of visibleFields) {
      if (!result.errors[f.id]) {
        delete this.errors[f.id];
      }
    }

    return { valid: result.valid, errors: { ...result.errors } };
  }

  /**
   * Validates all visible fields across all active steps.
   * @returns {{ valid: boolean, errors: Object<string, string> }}
   */
  validateAll() {
    const activeSteps = this.getActiveSteps();
    const visibleFields = [];

    for (const { step } of activeSteps) {
      visibleFields.push(...step.fields.filter(f => this.isFieldVisible(f)));
    }

    const result = validateForm(this.formData, visibleFields);
    this.errors = { ...result.errors };
    return result;
  }

  /**
   * Advances wizard to the next active step if current step validates.
   * @returns {{ success: boolean, isLastStep: boolean, errors?: Object, stepIndex: number }}
   */
  nextStep() {
    const validation = this.validateCurrentStep();
    if (!validation.valid) {
      return {
        success: false,
        isLastStep: this.isLastStep(),
        errors: validation.errors,
        stepIndex: this.currentStepIndex
      };
    }

    if (this.isLastStep()) {
      return {
        success: true,
        isLastStep: true,
        stepIndex: this.currentStepIndex
      };
    }

    const active = this.getActiveSteps();
    const currentIdxInActive = active.findIndex(item => item.index === this.currentStepIndex);

    if (currentIdxInActive >= 0 && currentIdxInActive < active.length - 1) {
      this.currentStepIndex = active[currentIdxInActive + 1].index;
      this.history.push(this.currentStepIndex);
    }

    return {
      success: true,
      isLastStep: this.isLastStep(),
      stepIndex: this.currentStepIndex
    };
  }

  /**
   * Returns to the preceding step in history or prior active step.
   * @returns {{ success: boolean, stepIndex: number }}
   */
  prevStep() {
    if (this.isFirstStep()) {
      return { success: false, stepIndex: this.currentStepIndex };
    }

    if (this.history.length > 1) {
      this.history.pop();
      const prevIdx = this.history[this.history.length - 1];
      if (this.isStepActive(prevIdx)) {
        this.currentStepIndex = prevIdx;
        return { success: true, stepIndex: this.currentStepIndex };
      }
    }

    const active = this.getActiveSteps();
    const currentIdxInActive = active.findIndex(item => item.index === this.currentStepIndex);
    if (currentIdxInActive > 0) {
      this.currentStepIndex = active[currentIdxInActive - 1].index;
      this.history.push(this.currentStepIndex);
      return { success: true, stepIndex: this.currentStepIndex };
    }

    return { success: false, stepIndex: this.currentStepIndex };
  }

  /**
   * Navigates directly to a target step index.
   * @param {number} targetIndex
   * @returns {boolean}
   */
  goToStep(targetIndex) {
    if (targetIndex < 0 || targetIndex >= this.steps.length) return false;
    if (!this.isStepActive(targetIndex)) return false;

    this.currentStepIndex = targetIndex;
    this.history.push(targetIndex);
    return true;
  }

  /**
   * Serializes visible form payload according to active submission mode.
   * @returns {Object|URLSearchParams|string}
   */
  serializePayload() {
    // Collect visible fields from active steps only
    const activeSteps = this.getActiveSteps();
    const sanitizedData = {};

    for (const { step } of activeSteps) {
      for (const field of step.fields) {
        if (this.isFieldVisible(field) && this.formData[field.id] !== undefined) {
          sanitizedData[field.id] = this.formData[field.id];
        }
      }
    }

    if (this.mode === 'netlify') {
      return serializeNetlify(sanitizedData, {
        formName: this.id,
        botField: this.botField
      });
    }

    if (this.mode === 'whatsapp') {
      return serializeWhatsApp(sanitizedData, this.whatsapp, this.title);
    }

    // Default: Webhook JSON
    return serializeWebhook(sanitizedData, {
      formName: this.id,
      title: this.title
    });
  }

  /**
   * Full submission pipeline: validates all active steps and dispatches.
   * @returns {Promise<{ success: boolean, payload?: any, result?: any, errors?: Object }>}
   */
  async submit() {
    const validation = this.validateAll();
    if (!validation.valid) {
      return {
        success: false,
        errors: validation.errors
      };
    }

    const payload = this.serializePayload();

    if (this.mode === 'whatsapp') {
      return {
        success: true,
        mode: 'whatsapp',
        whatsappUrl: payload,
        payload
      };
    }

    if (this.mode === 'netlify') {
      const res = await submitNetlify(this.endpoint || '/', payload);
      return {
        success: res.success,
        mode: 'netlify',
        result: res,
        payload
      };
    }

    // Webhook mode
    if (this.endpoint) {
      const res = await submitWebhook(this.endpoint, payload);
      return {
        success: res.success,
        mode: 'webhook',
        result: res,
        payload
      };
    }

    // No endpoint specified, return serialized payload directly
    return {
      success: true,
      mode: 'webhook',
      payload
    };
  }

  reset() {
    this.formData = {};
    this.errors = {};
    this.currentStepIndex = 0;
    this.history = [0];

    for (const step of this.steps) {
      for (const f of step.fields) {
        if (f.defaultValue !== undefined) {
          this.formData[f.id] = f.defaultValue;
        }
      }
    }
    this._alignStepIndex();
  }
}
