// CSS minification may turn 4000ms into 4s, including inside custom properties.
// Preserve the unit when consuming durations in JavaScript.
export function parseNumericToken(value) {
  const text = String(value).trim();
  const number = parseFloat(text);
  return number * (/^-?[\d.]+s$/.test(text) ? 1000 : 1);
}
export function tokenNumber(name) {
  return parseNumericToken(getComputedStyle(document.documentElement).getPropertyValue(name));
}
