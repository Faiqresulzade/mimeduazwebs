import { useEffect, useState } from 'react';
import { cabinetsApi } from '../api';

/** Menyuda «Kabinetim» yalnız kabineti olana görünür. */
export function useHasCabinet() {
  const [has, setHas] = useState(false);
  useEffect(() => {
    let cancelled = false;
    cabinetsApi
      .list()
      .then((items) => !cancelled && setHas(items.length > 0))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return has;
}
