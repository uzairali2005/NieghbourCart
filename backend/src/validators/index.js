// Small checks used by the routes. Each returns a clean value or throws an error.
export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status, expose: true });
}

export function text(value, label, { required = true, max = 500 } = {}) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean && required) fail(`${label} is required.`);
  if (clean.length > max) fail(`${label} is too long.`);
  return clean || null;
}

// Accepts 0300 1234567, +92 300 1234567 or a landline such as 021 34567890
export function phone(value, label = 'Phone number') {
  const clean = String(value ?? '').replace(/[\s-]/g, '').replace(/^(\+92|0092)/, '0');
  if (!/^0\d{9,10}$/.test(clean)) fail(`${label} is not a valid Pakistani number.`);
  return clean;
}

export function number(value, label, { min = 0, max = 99999999, above } = {}) {
  const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value ?? NaN);
  if (!Number.isFinite(n) || n < min || n > max || (above !== undefined && n <= above)) {
    fail(`${label} is not a valid number.`);
  }
  return Math.round(n * 100) / 100;
}

export function oneOf(value, list, label) {
  if (!list.includes(value)) fail(`Choose a valid ${label}.`);
  return value;
}

export function id(value, label = 'ID') {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) fail(`${label} is not valid.`);
  return n;
}

// A calendar date such as 2026-12-28
export function date(value, label = 'Date') {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)
      || Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(value)) {
    fail(`${label} is not valid.`);
  }
  return value;
}
