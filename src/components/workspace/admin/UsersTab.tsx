import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, notificationsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Avatar } from '../../ui/Avatar';
import { StatusBadge } from '../../ui/Badge';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Spinner } from '../../ui/Spinner';
import { formatNumber, formatPhone } from '../../../lib/format';
import type { AccountType, AdminUser } from '../../../types';

/** Köhnə qeydiyyatda növ soruşulmurdu — çoxu müəllimdir, giriş məhdud deyil. */
function accountLabel(user: AdminUser) {
  if (user.roles.includes('Admin')) return 'Administrator';
  if (user.roles.includes('Teacher')) return 'Müəllim';
  return user.isPupil ? 'Şagird' : 'Növü seçilməyib';
}

/** "Əliyeva" → "eliyeva" — Azərbaycan hərfləri olmadan yazılan axtarış da tapsın. */
const plain = (text: string) =>
  text
    .toLocaleLowerCase('az')
    .replace(/[əıöüğşç]/g, (c) => ({ ə: 'e', ı: 'i', ö: 'o', ü: 'u', ğ: 'g', ş: 's', ç: 'c' })[c] ?? c)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Latın "I" ilə yazılmış adlar və e-poçt üçün.
    .replace(/ı/g, 'i');

export default function UsersTab() {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [writingTo, setWritingTo] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [reset, setReset] = useState<{ id: string; link: string } | null>(null);
  const [typeFor, setTypeFor] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [selling, setSelling] = useState<string | null>(null);
  const [creating, setCreating] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .users()
      .then((data) => !cancelled && setUsers(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'İstifadəçilər yüklənmədi.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function send(id: string) {
    setSending(true);
    try {
      await notificationsApi.sendMessage(id, text.trim());
      toast('Mesaj göndərildi.');
      setWritingTo(null);
      setText('');
    } catch (err) {
      toast(apiErrorMessage(err, 'Mesaj göndərilmədi.'));
    } finally {
      setSending(false);
    }
  }

  async function changeType(user: AdminUser, accountType: AccountType) {
    setChanging(true);
    try {
      await adminApi.setAccountType(user.id, accountType);
      const isPupil = accountType === 'Student';
      setUsers((current) =>
        current.map((item) => (item.id === user.id ? { ...item, roles: [accountType], isPupil } : item)),
      );
      setTypeFor(null);
      toast(isPupil ? 'Şagird hesabı edildi.' : 'Müəllim hesabı edildi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Hesab növü dəyişdirilmədi.'));
    } finally {
      setChanging(false);
    }
  }

  async function toggleSales(user: AdminUser) {
    const allowed = !user.examSalesAllowed;
    const question = allowed
      ? `${user.fullName} adi sınaqlarını satmaq icazəsi alsın?${user.isVerified ? '' : ' Diplomu hələ təsdiqlənməyib: satış yalnız təsdiqdən sonra açılacaq.'}`
      : `${user.fullName} üçün sınaq satışı dayandırılsın? Əvvəl alanlar sınaqdan istifadə etməyə davam edəcək.`;
    if (!window.confirm(question)) return;
    setSelling(user.id);
    try {
      const sales = await adminApi.setExamSales(user.id, allowed);
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id
            ? { ...item, examSalesAllowed: sales.allowed, examSalesRequestedAt: sales.requestedAt }
            : item,
        ),
      );
      toast(allowed ? 'Sınaq satışı icazəsi verildi.' : 'Sınaq satışı dayandırıldı.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Dəyişiklik alınmadı.'));
    } finally {
      setSelling(null);
    }
  }

  async function createReset(user: AdminUser) {
    setCreating(user.id);
    try {
      const { resetToken } = await adminApi.passwordReset(user.id);
      setReset({ id: user.id, link: `${window.location.origin}/sifre-berpa#${resetToken}` });
    } catch (err) {
      toast(apiErrorMessage(err, 'Link yaradılmadı.'));
    } finally {
      setCreating(null);
    }
  }

  async function copyReset(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      toast('Link kopyalandı.');
    } catch {
      toast('Kopyalanmadı — linki seçib özünüz kopyalayın.');
    }
  }

  const words = plain(query).split(/\s+/).filter(Boolean);
  const matching = words.length
    ? users.filter((user) => {
        const haystack = plain(`${user.fullName} ${user.email} ${user.phoneNumber ?? ''}`);
        return words.every((word) => haystack.includes(word));
      })
    : users;
  // İcazə gözləyənlər birinci.
  const waits = (user: AdminUser) => Number(Boolean(user.examSalesRequestedAt && !user.examSalesAllowed));
  const shown = [...matching].sort((a, b) => waits(b) - waits(a));

  if (loading) return <Spinner />;
  if (error) return <ErrorNote message={error} />;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">İstifadəçilər</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Platformada qeydiyyatdan keçmiş {users.length} istifadəçi.
      </p>

      <div className="mt-4 max-w-md">
        <Input
          name="userSearch"
          type="search"
          label="Axtarış"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ad, soyad, e-poçt və ya nömrə"
        />
      </div>

      <div className="mt-5">
        {shown.length === 0 ? (
          <EmptyState title="İstifadəçi tapılmadı" />
        ) : (
          <ul className="card !p-0">
            {shown.map((user) => (
              <li
                key={user.id}
                className="flex flex-wrap items-center gap-4 border-b border-brand-borderLight px-5 py-4 last:border-b-0"
              >
                <Avatar name={user.fullName} size="sm" />

                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-heading text-[15px] font-semibold text-brand-navy">
                    <Link to={`/muellif/${user.id}`} className="hover:text-brand-blue">
                      {user.fullName}
                    </Link>
                  </p>
                  <p className="mt-0.5 truncate text-sm text-brand-muted">{user.email}</p>
                  {user.phoneNumber && (
                    <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm">
                      <a href={`tel:${user.phoneNumber}`} className="font-semibold text-brand-blue">
                        {formatPhone(user.phoneNumber)}
                      </a>
                      <a
                        href={`https://wa.me/${user.phoneNumber.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-free-text"
                      >
                        WhatsApp
                      </a>
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-brand-faint">
                    {user.subject ?? 'Fənn qeyd edilməyib'} ·{' '}
                    {formatNumber(user.resourceCount)} resurs ·{' '}
                    {formatNumber(user.totalDownloads)} endirmə ·{' '}
                    {formatNumber(user.certificateCount)} sertifikat
                  </p>
                  {user.examSalesRequestedAt && !user.examSalesAllowed && (
                    <p className="mt-1 text-xs font-semibold text-paid-text">Sınaq satmaq üçün icazə istəyir</p>
                  )}
                  {user.examSalesAllowed && (
                    <p className="mt-1 text-xs font-semibold text-free-text">Sınaq sata bilir</p>
                  )}
                </div>

                <StatusBadge tone={user.roles.includes('Admin') ? 'info' : 'neutral'}>
                  {accountLabel(user)}
                </StatusBadge>

                {writingTo === user.id ? (
                  <div className="basis-full rounded-xl bg-brand-chipBg p-4">
                    <label htmlFor={`message-${user.id}`} className="block font-heading text-[13px] font-semibold text-brand-slate">
                      Mesaj: {user.fullName}
                    </label>
                    <textarea
                      id={`message-${user.id}`}
                      rows={4}
                      maxLength={1000}
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-brand-border bg-white px-4 py-3 text-base text-brand-ink lg:text-sm"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" disabled={sending || !text.trim()} onClick={() => send(user.id)}>
                        {sending ? 'Göndərilir…' : 'Göndər'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setWritingTo(null)}>
                        İmtina
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setWritingTo(user.id);
                      setText('');
                    }}
                  >
                    Mesaj yaz
                  </Button>
                )}

                {!user.roles.includes('Admin') && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setTypeFor(typeFor === user.id ? null : user.id)}
                  >
                    Hesab növü
                  </Button>
                )}

                {user.roles.includes('Teacher') && !user.roles.includes('Admin') && (
                  <Button size="sm" variant="ghost" disabled={selling === user.id} onClick={() => toggleSales(user)}>
                    {user.examSalesAllowed ? 'Sınaq satışını dayandır' : 'Sınaq satışına icazə ver'}
                  </Button>
                )}

                {typeFor === user.id && (
                  <div className="basis-full space-y-3 rounded-xl bg-brand-chipBg p-4">
                    <p className="text-[13px] text-brand-slate">
                      <strong>{user.fullName}</strong> — indi: {accountLabel(user)}. Müəllim hesabında hər şey açıqdır.
                      Şagird yalnız sınaqları və şagirdlərə açıq video/linkləri görür. İstifadəçiyə bildiriş gedir.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {!user.roles.includes('Teacher') && (
                        <Button size="sm" disabled={changing} onClick={() => changeType(user, 'Teacher')}>
                          Müəllim et
                        </Button>
                      )}
                      {!user.isPupil && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={changing}
                          onClick={() => changeType(user, 'Student')}
                        >
                          Şagird et
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setTypeFor(null)}>
                        Bağla
                      </Button>
                    </div>
                  </div>
                )}

                {!user.roles.includes('Admin') && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={creating === user.id}
                    onClick={() => createReset(user)}
                  >
                    {creating === user.id ? 'Yaradılır…' : 'Şifrə linki'}
                  </Button>
                )}

                {reset?.id === user.id && (
                  <div className="basis-full space-y-3 rounded-xl bg-brand-chipBg p-4">
                    <p className="text-[13px] text-brand-slate">
                      Bu link <strong>{user.email}</strong> hesabına yeni şifrə təyin edir: 24 saat və yalnız bir dəfə
                      işləyir. Yalnız hesab sahibinə, o olduğunu yoxladıqdan sonra göndərin — linki açan hər kəs hesaba
                      girə bilər.
                    </p>
                    <p className="select-all break-all rounded-lg bg-white px-3 py-2 text-xs text-brand-ink">
                      {reset.link}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => copyReset(reset.link)}>
                        Linki kopyala
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setReset(null)}>
                        Bağla
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
