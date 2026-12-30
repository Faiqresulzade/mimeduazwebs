export const PHONE_ERROR = 'Nömrəni tam yazın. Məsələn: 050 123 45 67.';
export const PHONE_HINT =
  'Təlim, material və hesabınızla bağlı əlaqə üçündür. Saytda görünmür və başqasına verilmir.';

/** Backend-dəki `PhoneNumbers.Normalize` ilə eyni qayda — səhv nömrə serverə getmədən tutulur. */
export function isValidPhone(value: string): boolean {
  let text = value.trim();
  if (!/^[\d\s\-()+.]+$/.test(text)) return false;
  let digits = text.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
    text = `+${digits}`;
  }
  if (text.startsWith('+') && !digits.startsWith('994')) return digits.length >= 8 && digits.length <= 15;

  let local = '';
  if (digits.length === 12 && digits.startsWith('994')) local = digits.slice(3);
  else if (digits.length === 10 && digits[0] === '0') local = digits.slice(1);
  else if (digits.length === 9) local = digits;
  return local !== '' && local[0] !== '0' && new Set(local).size >= 3;
}
