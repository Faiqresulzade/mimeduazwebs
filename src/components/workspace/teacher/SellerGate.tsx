import { Link } from 'react-router-dom';
import type { SellerState } from '../../../hooks/useVerification';

/** Ödənişli satış seçiləndə, təsdiq yoxdursa, nə etmək lazım olduğunu deyir. */
export function SellerGate({ state }: { state: SellerState }) {
  if (state === 'Approved' || state === 'loading') return null;

  return (
    <div className="mt-3 rounded-xl bg-paid-bg p-4 text-sm leading-relaxed text-paid-text">
      {state === 'Pending' ? (
        <p>
          Sənədiniz yoxlanılır. Təsdiqdən sonra ödənişli material sata biləcəksiniz. Gözləmədən indi{' '}
          <strong>pulsuz</strong> paylaşa bilərsiniz.
        </p>
      ) : (
        <>
          <p>
            Ödənişli satış üçün bir dəfə müəllim təsdiqindən keçmək lazımdır: diplomun şəkli kifayətdir, 2–3 dəqiqə
            çəkir. Pulsuz material üçün lazım deyil.
          </p>
          <Link to="/panel/tesdiq" className="mt-2 inline-block font-semibold text-brand-blue underline">
            Təsdiqdən keç →
          </Link>
        </>
      )}
    </div>
  );
}
