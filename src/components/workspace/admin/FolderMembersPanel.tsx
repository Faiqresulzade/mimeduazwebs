import { useEffect, useState, type FormEvent } from 'react';
import { foldersApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDate, formatDateTime, formatPhone } from '../../../lib/format';
import type { AdminFolder, FolderEligibility, FolderMember, FolderMembers } from '../../../types';
import { StatusBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Spinner } from '../../ui/Spinner';

const list = 'mt-3 divide-y divide-brand-borderLight rounded-xl border border-brand-borderLight';

/** Admin: qovluğun üzvləri, səbətində olanlar və əl ilə giriş vermə. */
export function FolderMembersPanel({ folder, onChange }: { folder: AdminFolder; onChange: () => void }) {
  const { toast } = useToast();
  const [data, setData] = useState<FolderMembers | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [days, setDays] = useState(String(folder.durationDays));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    foldersApi
      .members(folder.id)
      .then((result) => !cancelled && setData(result))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Üzvlər yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, [folder.id]);

  async function grant(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      setData(await foldersApi.grant(folder.id, email.trim(), Number(days) || 0));
      setEmail('');
      toast('Giriş verildi.');
      onChange();
    } catch (err) {
      toast(apiErrorMessage(err, 'Giriş verilmədi.'));
    } finally {
      setBusy(false);
    }
  }

  async function remove(member: FolderMember) {
    if (!window.confirm(`${member.fullName} qovluqdan çıxarılsın? Drive-dan da ayrıca çıxarmalısınız.`)) return;
    try {
      await foldersApi.removeMember(folder.id, member.membershipId);
      setData((current) =>
        current && { ...current, members: current.members.filter((m) => m.membershipId !== member.membershipId) },
      );
      onChange();
    } catch (err) {
      toast(apiErrorMessage(err, 'Çıxarılmadı.'));
    }
  }

  async function copyEmails() {
    const emails = (data?.members ?? []).flatMap((m) => (m.isActive && m.eligibility === 'Ok' && m.driveEmail ? [m.driveEmail] : []));
    try {
      await navigator.clipboard.writeText(emails.join(', '));
      toast('E-poçtlar kopyalandı — Drive-da «Paylaş»a yapışdırın.');
    } catch {
      toast('Kopyalanmadı.');
    }
  }

  return (
    <div className="mt-4 border-t border-brand-borderLight pt-4">
      <form onSubmit={grant} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
        <Input
          name={`grant-email-${folder.id}`}
          type="email"
          required
          label="Əl ilə giriş ver (saytdakı e-poçtu)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          name={`grant-days-${folder.id}`}
          label="Gün"
          inputMode="numeric"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
        <Button type="submit" disabled={busy}>
          Giriş ver
        </Button>
      </form>

      <p className="mt-2 text-[13px] text-brand-muted">
        Giriş yalnız diplomu və video zəngi yoxlanılmış {folder.subject} müəlliminə verilir.
      </p>

      {error ? (
        <ErrorNote message={error} />
      ) : !data ? (
        <Spinner />
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-heading text-[15px] font-semibold text-brand-navy">Üzvlər ({data.members.length})</h4>
            {data.members.some((m) => m.isActive && m.eligibility === 'Ok' && m.driveEmail) && (
              <Button size="sm" variant="secondary" onClick={copyEmails}>
                Aktivlərin Gmail-ini kopyala
              </Button>
            )}
          </div>
          {data.members.length === 0 ? (
            <p className="mt-2 text-sm text-brand-muted">Hələ üzv yoxdur.</p>
          ) : (
            <ul className={list}>
              {data.members.map((m) => (
                <li key={m.membershipId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-brand-navy">
                      {m.fullName || 'Adsız istifadəçi'}{' '}
                      <StatusBadge tone={m.isActive ? 'free' : 'danger'}>
                        {m.isActive ? `${formatDate(m.expiresAt)}-dək` : 'Bitib — Drive-dan çıxarın'}
                      </StatusBadge>{' '}
                      <Eligibility value={m.eligibility} />
                    </p>
                    <p className="mt-1 break-words text-xs text-brand-muted">
                      <Phone value={m.phone} /> ·{' '}
                      {m.driveEmail ? `Gmail: ${m.driveEmail}` : 'Gmail-ini hələ yazmayıb'} · Saytda: {m.email ?? '—'}
                    </p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => remove(m)}>
                    Çıxar
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {data.inCarts.length > 0 && (
            <div className="mt-5">
              <h4 className="font-heading text-[15px] font-semibold text-brand-navy">
                Səbətində olanlar ({data.inCarts.length})
              </h4>
              <ul className={list}>
                {data.inCarts.map((item) => (
                  <li key={item.userId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0 text-sm">
                      <p className="font-medium text-brand-navy">
                        {item.fullName || 'Adsız istifadəçi'} <Eligibility value={item.eligibility} />
                      </p>
                      <p className="break-words text-xs text-brand-muted">
                        <Phone value={item.phone} /> · {item.email ?? 'e-poçt yoxdur'} · {formatDateTime(item.addedAt)}
                      </p>
                    </div>
                    {item.email && (
                      <Button size="sm" variant="ghost" onClick={() => setEmail(item.email ?? '')}>
                        Seç
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const eligibilityLabels: Record<FolderEligibility, string> = {
  Ok: 'Yoxlanılıb',
  NotSubmitted: 'Diplom göndərməyib',
  Pending: 'Diplomu gözləyir',
  Rejected: 'Diplomu rədd edilib',
  WrongSubject: 'Başqa fənn müəllimidir',
  VideoCallNeeded: 'Video zəng qalıb',
};

/** Yoxlanılmayan üzvün saytda girişi bağlıdır. */
function Eligibility({ value }: { value: FolderEligibility }) {
  return <StatusBadge tone={value === 'Ok' ? 'free' : 'danger'}>{eligibilityLabels[value]}</StatusBadge>;
}

function Phone({ value }: { value?: string | null }) {
  return value ? (
    <a href={`tel:${value}`} className="font-semibold text-brand-blue">
      {formatPhone(value)}
    </a>
  ) : (
    <>nömrə yoxdur</>
  );
}
