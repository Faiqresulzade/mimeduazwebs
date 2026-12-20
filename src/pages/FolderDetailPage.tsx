import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { foldersApi } from '../api';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { buttonClasses } from '../components/ui/buttonStyles';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Icon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { whatsappLink } from '../data/social';
import { useAddToCart } from '../hooks/useAddToCart';
import { apiErrorMessage } from '../hooks/useApiError';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { formatDate, formatPhone, formatPrice } from '../lib/format';
import type { TeacherFolder } from '../types';

export default function FolderDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const [folder, setFolder] = useState<TeacherFolder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { add, pendingId } = useAddToCart();

  // Hesab dəyişəndə girişin vəziyyəti də dəyişir.
  useEffect(() => {
    let cancelled = false;
    setFolder(null);
    setError(null);
    foldersApi
      .get(id)
      .then((data) => !cancelled && setFolder(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Qovluq tapılmadı.')));
    return () => {
      cancelled = true;
    };
  }, [id, user?.id]);

  if (error) {
    return (
      <div className="page">
        <ErrorNote message={error} />
      </div>
    );
  }
  if (!folder) return <Spinner />;

  const expired = !folder.hasAccess && folder.myAccessUntil;

  return (
    <div className="page">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="space-y-5">
          <div className="card">
            <StatusBadge tone="info">{folder.subject}</StatusBadge>
            <h1 className="mt-3 font-heading text-2xl font-bold text-brand-navy lg:text-3xl">{folder.name}</h1>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-brand-ink">{folder.description}</p>
          </div>
          {folder.contents.length > 0 && (
            <div className="card">
              <h2 className="font-heading text-lg font-bold text-brand-navy">Qovluqda nə var</h2>
              <ul className="mt-3 space-y-2.5 text-sm text-brand-ink">
                {folder.contents.map((line, index) => (
                  <li key={index} className="flex gap-2.5">
                    <Icon name="folder-outline" size={20} className="text-brand-blue" />
                    <span className="min-w-0">{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          {folder.hasAccess && <AccessCard folder={folder} onChange={setFolder} />}
          <div className="card">
            {expired && (
              <p className="mb-3 text-sm font-medium text-danger-text">
                Girişiniz {formatDate(folder.myAccessUntil)} tarixində bitib.
              </p>
            )}
            <p>
              <span className="font-heading text-3xl font-bold text-brand-navy">{formatPrice(folder.price)}</span>
              <span className="text-sm text-brand-muted"> / {folder.durationDays} günlük giriş</span>
            </p>
            <Button
              fullWidth
              className="mt-4"
              variant={folder.hasAccess ? 'secondary' : 'primary'}
              disabled={pendingId === folder.id}
              onClick={() => add('Folder', folder.id)}
            >
              {folder.hasAccess ? 'Müddəti uzat' : 'Səbətə əlavə et'}
            </Button>
            <p className="mt-3 text-[13px] leading-relaxed text-brand-muted">
              {folder.hasAccess
                ? `Yeni ${folder.durationDays} gün qalan günlərinizin üstünə gəlir.`
                : 'Ödənişdən sonra qovluğun linki bu səhifədə açılır.'}{' '}
              Kartdan avtomatik pul çıxılmır.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function AccessCard({ folder, onChange }: { folder: TeacherFolder; onChange: (folder: TeacherFolder) => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(folder.driveEmail ?? '');
  const [saving, setSaving] = useState(false);

  // Köməkçi müəllimi ödəniş edənlərin siyahısı ilə tutuşdura bilsin deyə məlumat hazır yazılır.
  const groupRequest = [
    `Salam! Mən ${user?.fullName ?? ''}. mimedu.az-da «${folder.name}» (${folder.subject}) üçün giriş almışam.`,
    'Məni WhatsApp qrupuna əlavə edin, zəhmət olmasa.',
    `Gmail: ${folder.driveEmail ?? ''}`,
    ...(user?.phoneNumber ? [`Nömrəm: ${formatPhone(user.phoneNumber)}`] : []),
  ].join('\n');

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      onChange(await foldersApi.setDriveEmail(folder.id, email.trim()));
      setEditing(false);
      toast('Google hesabı saxlanıldı.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Saxlanmadı.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card">
      <h2 className="font-heading text-lg font-bold text-brand-navy">Qovluq sizin üçün açıqdır</h2>
      <p className="mt-1 text-[13px] text-brand-muted">Giriş {formatDate(folder.myAccessUntil)} tarixinədək.</p>
      <div className="mt-4 space-y-2">
        {folder.driveUrl && (
          <a href={folder.driveUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses('primary', 'md', true)}>
            Drive qovluğunu aç
          </a>
        )}
        {folder.contactPhone && (
          <a href={whatsappLink(folder.contactPhone, groupRequest)} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary', 'md', true)}>
            WhatsApp qrupuna əlavə olun
          </a>
        )}
      </div>
      {editing ? (
        <form onSubmit={save} className="mt-4 space-y-3">
          <Input
            name="driveEmail"
            type="email"
            required
            label="Google hesabınız (Gmail)"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saxlanılır…' : 'Saxla'}
          </Button>
        </form>
      ) : (
        <p className="mt-4 text-[13px] leading-relaxed text-brand-muted">
          Drive girişi <strong className="break-all text-brand-navy">{folder.driveEmail}</strong> hesabına verilir.
          Drive icazə istəsə, girişin əlavə olunmasını gözləyin.{' '}
          <button type="button" className="font-semibold text-brand-blue" onClick={() => setEditing(true)}>
            Gmail-i dəyiş
          </button>
        </p>
      )}
    </div>
  );
}
