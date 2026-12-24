/**
 * OpenForms Dual-Mode Submission & WhatsApp Routing
 * Netlify Forms URL-encoded serializer with bot-field honeypot,
 * Webhook JSON POST serializer, and WhatsApp message router.
 */

/**
 * Sanitizes international phone numbers into continuous digits.
 * @param {string} phone
 * @returns {string}
 */
export function sanitizePhone(phone) {
  if (!phone) return '';
  return String(phone).replace(/[^\d]/g, '');
}

/**
 * Serializes form data for Netlify Forms standard URL-encoded submission.
 * Automatically injects 'form-name' and empty honeypot 'bot-field'.
 * @param {Object} formData - Plain key-value object
 * @param {Object} [options={}]
 * @param {string} [options.formName='open-forms']
 * @param {string} [options.botField='bot-field']
 * @returns {URLSearchParams}
 */
export function serializeNetlify(formData = {}, options = {}) {
  const { formName = 'open-forms', botField = 'bot-field' } = options;
  const params = new URLSearchParams();

  params.append('form-name', formName);
  params.append(botField, ''); // Honeypot field must remain empty

  for (const [key, value] of Object.entries(formData)) {
    if (value === null || value === undefined) continue;

    if (typeof value === 'object') {
      params.append(key, JSON.stringify(value));
    } else {
      params.append(key, String(value));
    }
  }

  return params;
}

/**
 * Serializes form data for standard Webhook JSON payload.
 * @param {Object} formData
 * @param {Object} [metadata={}]
 * @returns {Object} Structured JSON payload
 */
export function serializeWebhook(formData = {}, metadata = {}) {
  return {
    formName: metadata.formName || 'open-forms',
    timestamp: new Date().toISOString(),
    data: { ...formData },
    metadata: {
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Node.js',
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      ...metadata
    }
  };
}

/**
 * Serializes form data into a formatted WhatsApp inquiry deep link.
 * @param {Object} formData
 * @param {string} phone - Target WhatsApp recipient phone number
 * @param {string} [formTitle='Form Inquiry']
 * @returns {string} wa.me URL
 */
export function serializeWhatsApp(formData = {}, phone = '', formTitle = 'Form Inquiry') {
  const cleanPhone = sanitizePhone(phone);
  const lines = [`*New Submission: ${formTitle}*`];

  for (const [key, value] of Object.entries(formData)) {
    if (value === null || value === undefined || value === '') continue;

    let displayVal = value;
    if (typeof value === 'object' && value.name && value.size) {
      // File metadata
      displayVal = `[File: ${value.name} (${Math.round(value.size / 1024)} KB)]`;
    } else if (typeof value === 'object') {
      displayVal = JSON.stringify(value);
    }

    // Capitalize field name for presentation
    const formattedKey = key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();

    lines.push(`• *${formattedKey}*: ${displayVal}`);
  }

  const message = lines.join('\n');
  const encoded = encodeURIComponent(message);

  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

/**
 * Submits form data to Netlify Forms endpoint.
 * @param {string} [endpoint='/']
 * @param {URLSearchParams} serializedParams
 * @returns {Promise<{ success: boolean, status: number, data?: any, error?: string }>}
 */
export async function submitNetlify(endpoint = '/', serializedParams) {
  if (typeof fetch === 'undefined') {
    return { success: false, status: 0, error: 'fetch is not defined in this runtime' };
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: serializedParams.toString()
    });

    const isSuccess = response.ok || response.status === 200 || response.status === 204;
    return {
      success: isSuccess,
      status: response.status,
      data: response.statusText
    };
  } catch (err) {
    return {
      success: false,
      status: 0,
      error: err.message || 'Netlify submission failed'
    };
  }
}

/**
 * Submits form data to a REST webhook endpoint.
 * @param {string} endpoint
 * @param {Object} payload
 * @returns {Promise<{ success: boolean, status: number, data?: any, error?: string }>}
 */
export async function submitWebhook(endpoint, payload) {
  if (!endpoint) {
    return { success: false, status: 0, error: 'Endpoint URL is required' };
  }
  if (typeof fetch === 'undefined') {
    return { success: false, status: 0, error: 'fetch is not defined in this runtime' };
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    let resData = null;
    const contentType = response.headers ? response.headers.get('content-type') : '';
    if (contentType && contentType.includes('application/json')) {
      resData = await response.json();
    } else {
      resData = await response.text();
    }

    return {
      success: response.ok,
      status: response.status,
      data: resData
    };
  } catch (err) {
    return {
      success: false,
      status: 0,
      error: err.message || 'Webhook submission failed'
    };
  }
}
