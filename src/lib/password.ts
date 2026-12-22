import { PASSWORD_MIN_LENGTH } from './constants';

export const NEW_PASSWORD_HINT = `Ən azı ${PASSWORD_MIN_LENGTH} simvol, bir rəqəm və bir kiçik latın hərfi (a-z).`;

/** Qaydalar backend `NewPasswordRules` ilə eynidir. */
export function newPasswordProblem(next: string, confirm: string): string | null {
  if (next.length < PASSWORD_MIN_LENGTH) return `Yeni şifrə ən azı ${PASSWORD_MIN_LENGTH} simvol olmalıdır.`;
  if (!/[a-z]/.test(next)) return 'Yeni şifrədə ən azı bir kiçik latın hərfi (a-z) olmalıdır.';
  if (!/[0-9]/.test(next)) return 'Yeni şifrədə ən azı bir rəqəm olmalıdır.';
  if (next !== confirm) return 'Yeni şifrələr eyni deyil.';
  return null;
}
