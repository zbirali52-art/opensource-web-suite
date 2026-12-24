/**
 * OpenForms Validation Engine
 * Zero-dependency field validation schema supporting required, email, phone,
 * numeric bounds, string lengths, custom regex patterns, and custom validator functions.
 */

// RFC 5322 standard simplified email regex
export const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// International & standard telephone numbers (7 to 25 chars, digits, optional leading +, spaces/dashes/parens/dots)
export const PHONE_REGEX = /^\+?[0-9\s\-().]{7,25}$/;

// Standard web URL regex
export const URL_REGEX = /^https?:\/\/[a-zA-Z0-9\-._~:/?#[\]@!$&'()*+,;=]+$/i;

/**
 * Validates a single value against a specific rule set.
 * @param {*} value - The input value to test
 * @param {Object} rules - Rules configuration object
 * @param {Object} [formData={}] - Entire form data context for cross-field validation
 * @returns {{ valid: boolean, error: string | null }}
 */
export function validateValue(value, rules = {}, formData = {}) {
  if (!rules || typeof rules !== 'object') {
    return { valid: true, error: null };
  }

  const isValueEmpty =
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0) ||
    (typeof value === 'boolean' && value === false);

  // 1. Required Check
  if (rules.required) {
    if (isValueEmpty) {
      const msg = typeof rules.required === 'string'
        ? rules.required
        : rules.requiredMessage || rules.message || 'This field is required.';
      return { valid: false, error: msg };
    }
  }

  // If not required and value is empty, skip remaining format checks
  if (isValueEmpty) {
    return { valid: true, error: null };
  }

  const strVal = String(value).trim();

  // 2. Email Validation
  if (rules.email) {
    if (!EMAIL_REGEX.test(strVal)) {
      const msg = typeof rules.email === 'string'
        ? rules.email
        : rules.emailMessage || 'Please enter a valid email address.';
      return { valid: false, error: msg };
    }
  }

  // 3. Phone Validation
  if (rules.phone) {
    if (!PHONE_REGEX.test(strVal)) {
      const msg = typeof rules.phone === 'string'
        ? rules.phone
        : rules.phoneMessage || 'Please enter a valid phone number.';
      return { valid: false, error: msg };
    }
  }

  // 4. URL Validation
  if (rules.url) {
    if (!URL_REGEX.test(strVal)) {
      const msg = typeof rules.url === 'string'
        ? rules.url
        : rules.urlMessage || 'Please enter a valid URL (e.g. https://example.com).';
      return { valid: false, error: msg };
    }
  }

  // 5. Number Check
  if (rules.number || rules.min !== undefined || rules.max !== undefined) {
    const num = Number(strVal);
    if (isNaN(num)) {
      return { valid: false, error: 'Please enter a valid number.' };
    }

    if (rules.min !== undefined && num < rules.min) {
      const msg = rules.minMessage || `Value must be at least ${rules.min}.`;
      return { valid: false, error: msg };
    }

    if (rules.max !== undefined && num > rules.max) {
      const msg = rules.maxMessage || `Value must be at most ${rules.max}.`;
      return { valid: false, error: msg };
    }
  }

  // 6. String Length Checks
  if (rules.minLength !== undefined && strVal.length < rules.minLength) {
    const msg = rules.minLengthMessage || `Must be at least ${rules.minLength} characters.`;
    return { valid: false, error: msg };
  }

  if (rules.maxLength !== undefined && strVal.length > rules.maxLength) {
    const msg = rules.maxLengthMessage || `Must not exceed ${rules.maxLength} characters.`;
    return { valid: false, error: msg };
  }

  // 7. Custom Pattern / Regex
  if (rules.pattern || rules.regex) {
    const pattern = rules.pattern || rules.regex;
    const re = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    if (!re.test(strVal)) {
      const msg = rules.patternMessage || rules.regexMessage || 'Input format is invalid.';
      return { valid: false, error: msg };
    }
  }

  // 8. Custom Validator Function
  if (typeof rules.custom === 'function') {
    const result = rules.custom(value, formData);
    if (result !== true) {
      const msg = typeof result === 'string' ? result : (rules.customMessage || 'Validation failed.');
      return { valid: false, error: msg };
    }
  }

  return { valid: true, error: null };
}

/**
 * Validates a map of form data against field configurations.
 * @param {Object} formData - Key-value pair of form inputs
 * @param {Array<Object>} fieldConfigs - Array of field objects with id and validation rules
 * @returns {{ valid: boolean, errors: Object<string, string> }}
 */
export function validateForm(formData = {}, fieldConfigs = []) {
  const errors = {};
  let valid = true;

  for (const field of fieldConfigs) {
    const fieldId = field.id || field.name;
    if (!fieldId) continue;

    // Collect rules from field properties
    const rules = {
      required: field.required,
      requiredMessage: field.requiredMessage,
      email: field.type === 'email' || field.email,
      phone: field.type === 'tel' || field.phone,
      url: field.type === 'url' || field.url,
      number: field.type === 'number' || field.number,
      min: field.min,
      max: field.max,
      minLength: field.minLength || field.minlength,
      maxLength: field.maxLength || field.maxlength,
      pattern: field.pattern,
      custom: field.custom,
      message: field.errorMessage,
      ...(field.rules || {})
    };

    const value = formData[fieldId];
    const result = validateValue(value, rules, formData);

    if (!result.valid && result.error) {
      errors[fieldId] = result.error;
      valid = false;
    }
  }

  return { valid, errors };
}
