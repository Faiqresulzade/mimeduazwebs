import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { foldersApi } from '../api';
import { FolderGate } from '../components/folders/FolderGate';
import { FolderLibrary } from '../components/folders/FolderLibrary';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { buttonClasses } from '../components/ui/buttonStyles';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Icon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { VideoEmbed } from '../components/ui/VideoEmbed';
import { whatsappLink } from '../data/social';
import { useAddToCart } from '../hooks/useAddToCart';
import { apiErrorMessage } from '../hooks/useApiError';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { isComingSoon } from '../lib/folders';
import { formatDate, formatPhone, formatPrice } from '../lib/format';
import type { TeacherFolder } from '../types';

export default function FolderDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const [folder, setFolder] = useState<TeacherFolder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rightsAccepted, setRightsAccepted] = useState(false);
  const { add, pendingId } = useAddToCart();

  // Hesab dəyişəndə girişin vəziyyəti də dəyişir.
  useEffect(() => {
    let cancelled = false;
    setFolder(null);
    setError(null);
    setRightsAccepted(false);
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
  const soon = isComingSoon(folder);

  return (
    <div className="page">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="space-y-5">
          {folder.hasAccess && <FolderLibrary folderId={folder.id} />}
          <div className="card">
            <StatusBadge tone="info">{folder.subject}</StatusBadge>
            <h1 className="mt-3 font-heading text-2xl font-bold text-brand-navy lg:text-3xl">{folder.name}</h1>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-brand-ink">{folder.description}</p>
          </div>
          {folder.contents.length > 0 && (
            <div className="card">
              <h2 className="font-heading text-lg font-bold text-brand-navy">
                {soon ? 'Qovluqda nə olacaq' : 'Qovluqda nə var'}
              </h2>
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
          {/* Drive qaydası yalnız yoxlamadan keçmiş müəllimə görünür. */}
          {folder.eligibility === 'Ok' && !folder.hasAccess && !soon && <JoinGuide folder={folder} />}
        </div>

        {/* Girişi olanda Gmail və Drive telefonda səhifənin əvvəlində dursun. */}
        <aside className={`space-y-5 lg:sticky lg:top-24 ${folder.hasAccess ? 'order-first lg:order-none' : ''}`}>
          {folder.hasAccess && <AccessCard folder={folder} onChange={setFolder} />}
          {soon ? <ComingSoonCard /> : <div className="card">
            {folder.myAccessUntil && !folder.hasAccess && (
              <p className="mb-3 text-sm font-medium text-danger-text">
                {new Date(folder.myAccessUntil) > new Date()
                  ? `Girişiniz ${formatDate(folder.myAccessUntil)} tarixinədəkdir, amma yoxlama tamamlanana qədər bağlıdır.`
                  : `Girişiniz ${formatDate(folder.myAccessUntil)} tarixində bitib.`}
              </p>
            )}
            <p>
              <span className="font-heading text-3xl font-bold text-brand-navy">{formatPrice(folder.price)}</span>
              <span className="text-sm text-brand-muted"> / {folder.durationDays} günlük giriş</span>
            </p>
            <RightsNotice />
            {folder.eligibility === 'Ok' ? (
              <>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm font-semibold text-brand-navy">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
                    checked={rightsAccepted}
                    onChange={(e) => setRightsAccepted(e.target.checked)}
                  />
                  <span>Oxudum, razıyam</span>
                </label>
                <Button
                  fullWidth
                  className="mt-4"
                  variant={folder.hasAccess ? 'secondary' : 'primary'}
                  disabled={!rightsAccepted || pendingId === folder.id}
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
              </>
            ) : (
              <FolderGate folder={folder} />
            )}
          </div>}
        </aside>
      </div>
    </div>
  );
}

/** Hazır olmayan qovluq: ödəniş yoxdur, hazır fənlərə yönəldir. */
function ComingSoonCard() {
  return (
    <div className="card">
      <p className="font-heading text-3xl font-bold text-brand-navy">Tezliklə</p>
      <p className="mt-2 text-sm leading-relaxed text-brand-muted">
        Bu qovluq hazırlanır və hələ satışda deyil. Hazır olanda qiymət və qoşulma düyməsi burada görünəcək.
      </p>
      <Link to="/qovluqlar" className="mt-4 block">
        <Button fullWidth variant="secondary">Digər qovluqlara bax</Button>
      </Link>
    </div>
  );
}

/** Material yayılmasın deyə qayda ödənişdən əvvəl gözə dəyir; razılıqsız qovluq səbətə düşmür. */
function RightsNotice() {
  return (
    <div className="mt-4 rounded-xl border border-brand-border bg-brand-chipBg p-3.5 text-[13px] leading-relaxed text-brand-ink">
      <p className="font-heading font-semibold text-brand-navy">Müəllif hüquqları</p>
      <p className="mt-1">
        Materiallar yalnız sizin sinfiniz üçündür: çap edib öz sinfinizdə işlədə bilərsiniz. Faylları başqa müəllimə,
        qrupa və ya kanala göndərmək olmaz.
      </p>
      <p className="mt-1.5">
        Fayllar kodlanır. Yayılma aşkar olunsa, müəllif hüquqlarının pozulması ilə bağlı tədbir görüləcək.{' '}
        <Link to="/istifade-sertleri" target="_blank" className="text-brand-blue underline">
          İstifadə şərtləri
        </Link>
      </p>
    </div>
  );
}

function AccessCard({ folder, onChange }: { folder: TeacherFolder; onChange: (folder: TeacherFolder) => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(folder.driveEmail === null);
  // Qeydiyyat e-poçtu Gmail-dirsə hazır yazılır, müəllim yoxlayıb saxlayır.
  const [email, setEmail] = useState(
    folder.driveEmail ?? (user?.email?.toLowerCase().endsWith('@gmail.com') ? user.email : ''),
  );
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
      toast('Gmail hesabınız saxlanıldı.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Saxlanmadı.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card">
      <h2 className="font-heading text-lg font-bold text-brand-navy">
        {folder.driveEmail ? 'Qovluq sizin üçün açıqdır' : 'Son addım: Gmail hesabınız'}
      </h2>
      <p className="mt-1 text-[13px] text-brand-muted">Giriş {formatDate(folder.myAccessUntil)} tarixinədək.</p>

      {editing ? (
        <form onSubmit={save} className="mt-4 space-y-3">
          <p className="rounded-xl bg-brand-chipBg p-3 text-[13px] leading-relaxed text-brand-ink">
            Qovluq Google Drive-dadır və yalnız burada yazdığınız hesaba açılacaq. Saytda başqa e-poçtla
            qeydiyyatdan keçmisinizsə, buraya telefonunuzda və ya kompüterinizdə{' '}
            <strong>Google Drive-a daxil olduğunuz Gmail-i</strong> yazın.
          </p>
          <Input
            name="driveEmail"
            type="email"
            required
            autoComplete="email"
            label="Gmail hesabınız"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="adiniz@gmail.com"
          />
          <Button type="submit" fullWidth disabled={saving}>
            {saving ? 'Saxlanılır…' : 'Gmail-i saxla'}
          </Button>
        </form>
      ) : (
        <>
          <p className="mt-4 text-[13px] leading-relaxed text-brand-ink">
            Drive-a bu hesabla daxil olun: <strong className="break-all text-brand-navy">{folder.driveEmail}</strong>{' '}
            <button type="button" className="font-semibold text-brand-blue" onClick={() => setEditing(true)}>
              Dəyiş
            </button>
          </p>
          <div className="mt-4 space-y-2">
            {folder.driveUrl && (
              <a
                href={folder.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses('primary', 'md', true)}
              >
                Drive qovluğunu aç
              </a>
            )}
            {folder.contactPhone && (
              <a
                href={whatsappLink(folder.contactPhone, groupRequest)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses('secondary', 'md', true)}
              >
                WhatsApp qrupuna əlavə olun
              </a>
            )}
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-brand-muted">
            Drive «Giriş lazımdır» yazsa, «Giriş istəyin» düyməsini basın — 1 iş günü ərzində təsdiqləyirik.
          </p>
        </>
      )}
    </div>
  );
}

const joinSteps = [
  ['Ödəniş edin', 'Qovluğu səbətə əlavə edib kartla ödəyin.'],
  [
    'Gmail hesabınızı yazın',
    'Ödənişdən sonra bu səhifədə Gmail üçün xana açılır. Google Drive-da işlətdiyiniz hesabı yazın: saytdakı e-poçtunuzdan fərqli ola bilər.',
  ],
  ['Drive qovluğunu açın', 'Drive-a həmin Gmail ilə daxil olun. Giriş 1 iş günü ərzində təsdiqlənir.'],
  ['WhatsApp qrupuna yazılın', 'Düyməni basıb hazır mesajı göndərin, sizi qrupa əlavə edək.'],
];

/** Qoşulma qaydası — alışdan əvvəl də görünür ki, müəllim Gmail lazım olduğunu bilsin. */
function JoinGuide({ folder }: { folder: TeacherFolder }) {
  return (
    <div className="card">
      <h2 className="font-heading text-lg font-bold text-brand-navy">İxtisasınız təsdiqlənib — qoşulma qaydası</h2>
      {folder.guideVideoUrl && <VideoEmbed url={folder.guideVideoUrl} title="Qovluğa qoşulma təlimatı" />}
      <ol className="mt-4 space-y-4">
        {joinSteps.map(([title, text], index) => (
          <li key={title} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-chipBg font-heading text-sm font-bold text-brand-blue">
              {index + 1}
            </span>
            <div className="min-w-0 text-sm leading-relaxed">
              <p className="font-heading font-semibold text-brand-navy">{title}</p>
              <p className="text-brand-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[13px] text-brand-muted">
        Gmail hesabınız yoxdursa,{' '}
        <a
          href="https://accounts.google.com/signup"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand-blue"
        >
          pulsuz yaradın
        </a>
        .
      </p>
    </div>
  );
}
