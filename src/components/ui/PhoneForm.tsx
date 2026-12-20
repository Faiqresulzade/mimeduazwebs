import { useState, type FormEvent } from 'react';
import { apiErrorMessage } from '../../hooks/useApiError';
import { useAuth } from '../../hooks/useAuth';
import { Button } from './Button';
import { ErrorNote } from './ErrorNote';
import { Input } from './Input';

/** Əlaqə nömrəsi — təlimə yazılanda bir dəfə istənilir, profildə saxlanılır. */
export function PhoneForm({ onSaved, submitLabel = 'Davam et' }: { onSaved?: () => void; submitLabel?: string }) {
  const { user, updatePhone } = useAuth();
  const [phone, setPhone] = useState(user?.phoneNumber ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (phone.replace(/\D/g, '').length < 8) {
      setError('Nömrəni tam yazın. Məsələn: 050 123 45 67.');
      return;
    }
    setSaving(true);
    try {
      await updatePhone(phone);
      onSaved?.();
    } catch (err) {
      setError(apiErrorMessage(err, 'Nömrə saxlanmadı.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Input
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        label="Əlaqə nömrəsi"
        value={phone}
        maxLength={25}
        onChange={(event) => setPhone(event.target.value)}
        placeholder="050 123 45 67"
        hint="Yalnız aldığınız təlim və ya qovluqla bağlı əlaqə üçündür. Saytda görünmür və başqasına verilmir."
      />
      <ErrorNote message={error} />
      <Button type="submit" fullWidth disabled={saving}>
        {saving ? 'Saxlanılır…' : submitLabel}
      </Button>
    </form>
  );
}
