import { useEffect, useState } from 'react';
import { verificationApi } from '../api';
import { useAuth } from './useAuth';

export type SellerState = 'loading' | 'none' | 'Pending' | 'Approved' | 'Rejected';

/** Ödənişli material sata bilirmi. Admin üçün təsdiq lazım deyil; yoxlama alınmasa server qərar verir. */
export function useSellerState(): SellerState {
  const { user, canPublishResources } = useAuth();
  const isAdmin = !!user?.roles.includes('Admin');
  const [state, setState] = useState<SellerState>('loading');

  useEffect(() => {
    if (!canPublishResources || isAdmin) return;
    let cancelled = false;
    verificationApi
      .mine()
      .then((item) => !cancelled && setState(item?.status ?? 'none'))
      .catch(() => !cancelled && setState('Approved'));
    return () => {
      cancelled = true;
    };
  }, [canPublishResources, isAdmin]);

  return isAdmin ? 'Approved' : state;
}
