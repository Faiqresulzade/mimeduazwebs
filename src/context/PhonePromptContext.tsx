import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { PhoneForm } from '../components/ui/PhoneForm';

/** Nömrəsi olmayan köhnə müəllimdən bir dəfə soruşulur (bu cihazda); «Sonra» deyə bilər. */
const ASKED_KEY = 'mimedu.phone.asked';
const ASK_ON = /^\/(panel|profil)?\/?$/;

/** Nömrə soruşur; yazılıb saxlanılsa true, bağlansa false qaytarır. */
// eslint-disable-next-line react-refresh/only-export-components
export const PhonePromptContext = createContext<() => Promise<boolean>>(() => Promise.resolve(false));

export function PhonePromptProvider({ children }: { children: ReactNode }) {
  const { user, isTeacher, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [reminder, setReminder] = useState(false);
  const resolver = useRef<((saved: boolean) => void) | null>(null);

  const ask = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setReminder(false);
        setOpen(true);
      }),
    [],
  );

  const close = useCallback((saved: boolean) => {
    resolver.current?.(saved);
    resolver.current = null;
    setOpen(false);
  }, []);

  const missing = Boolean(user) && isTeacher && !isAdmin && !user?.phoneNumber;
  const userId = user?.id;
  useEffect(() => {
    if (!missing || !userId || !ASK_ON.test(pathname)) return;
    try {
      if (localStorage.getItem(ASKED_KEY) === userId) return;
      localStorage.setItem(ASKED_KEY, userId);
    } catch {
      return; // Yaddaş bağlıdırsa hər səhifədə soruşub bezdirməyək.
    }
    setReminder(true);
    setOpen(true);
  }, [missing, userId, pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  return (
    <PhonePromptContext.Provider value={ask}>
      {children}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="phone-prompt-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/40 px-4"
          onClick={() => close(false)}
        >
          <div className="card w-full max-w-md" onClick={(event) => event.stopPropagation()}>
            <h2 id="phone-prompt-title" className="font-heading text-xl font-bold text-brand-navy">
              Əlaqə nömrəniz
            </h2>
            <p className="mb-4 mt-2 text-sm leading-relaxed text-brand-ink">
              {reminder
                ? 'Hesabınızda və ya materialınızda sual yaranarsa, sizə tez çata bilək deyə nömrənizi yazın. E-poçt çox vaxt görünmür.'
                : 'Təlim və ya qovluqla bağlı sizinlə əlaqə saxlamağımız üçün nömrənizi yazın. Bir dəfə soruşulur.'}
            </p>
            <PhoneForm onSaved={() => close(true)} />
            <button
              type="button"
              onClick={() => close(false)}
              className="mt-2 min-h-[44px] w-full text-sm font-semibold text-brand-muted"
            >
              {reminder ? 'Sonra' : 'İmtina'}
            </button>
          </div>
        </div>
      )}
    </PhonePromptContext.Provider>
  );
}
