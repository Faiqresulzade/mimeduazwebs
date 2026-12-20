import { useEffect, useState, type FormEvent } from 'react';
import { foldersApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatPrice } from '../../../lib/format';
import type { AdminFolder } from '../../../types';
import { StatusBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Spinner } from '../../ui/Spinner';
import { SubjectSelect } from '../../ui/SubjectSelect';
import { Textarea } from '../../ui/Textarea';
import { FolderMembersPanel } from './FolderMembersPanel';

/** Admin: müəllim qovluqları — satış məlumatı, linklər və üzvlər. */
export default function FoldersTab() {
  const { toast } = useToast();
  const [folders, setFolders] = useState<AdminFolder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [membersOf, setMembersOf] = useState<string | null>(null);

  async function load() {
    try {
      setFolders(await foldersApi.all());
    } catch (err) {
      setError(apiErrorMessage(err, 'Qovluqlar yüklənmədi.'));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function remove(folder: AdminFolder) {
    if (!window.confirm(`«${folder.name}» silinsin?`)) return;
    try {
      await foldersApi.remove(folder.id);
      toast('Qovluq silindi.');
      await load();
    } catch (err) {
      toast(apiErrorMessage(err, 'Qovluq silinmədi.'));
    }
  }

  function saved() {
    setEditing(null);
    toast('Saxlanıldı.');
    void load();
  }

  if (error) return <ErrorNote message={error} />;
  if (!folders) return <Spinner />;

  return (
    <div className="space-y-4">
      {editing === 'new' ? (
        <FolderForm onSaved={saved} onCancel={() => setEditing(null)} />
      ) : (
        <Button onClick={() => setEditing('new')}>Yeni qovluq</Button>
      )}

      {folders.length === 0 && editing !== 'new' && (
        <EmptyState title="Hələ qovluq yoxdur" text="«Yeni qovluq» düyməsi ilə birincisini əlavə edin." />
      )}

      {folders.map((folder) =>
        editing === folder.id ? (
          <FolderForm key={folder.id} folder={folder} onSaved={saved} onCancel={() => setEditing(null)} />
        ) : (
          <article key={folder.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <StatusBadge tone={folder.isPublished ? 'free' : 'neutral'}>
                  {folder.isPublished ? 'Saytdadır' : 'Gizlidir'}
                </StatusBadge>
                <h3 className="mt-2 font-heading text-lg font-semibold text-brand-navy">{folder.name}</h3>
                <p className="mt-1 text-[13px] text-brand-muted">
                  {folder.subject} · {formatPrice(folder.price)} / {folder.durationDays} gün · {folder.activeMembers} aktiv
                  üzv · {folder.inCarts} nəfərin səbətində
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => setMembersOf((current) => (current === folder.id ? null : folder.id))}
                >
                  Üzvlər
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setEditing(folder.id)}>
                  Düzəlt
                </Button>
                <Button size="sm" variant="ghost" onClick={() => remove(folder)}>
                  Sil
                </Button>
              </div>
            </div>
            {membersOf === folder.id && <FolderMembersPanel folder={folder} onChange={load} />}
          </article>
        ),
      )}
    </div>
  );
}

function FolderForm({
  folder,
  onSaved,
  onCancel,
}: {
  folder?: AdminFolder;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(folder?.name ?? '');
  const [subject, setSubject] = useState(folder?.subject ?? '');
  const [description, setDescription] = useState(folder?.description ?? '');
  const [contents, setContents] = useState(folder?.contents.join('\n') ?? '');
  const [price, setPrice] = useState(folder ? String(folder.price) : '');
  const [days, setDays] = useState(String(folder?.durationDays ?? 30));
  const [driveUrl, setDriveUrl] = useState(folder?.driveUrl ?? '');
  const [contactPhone, setContactPhone] = useState(folder?.contactPhone ?? '');
  const [guideVideoUrl, setGuideVideoUrl] = useState(folder?.guideVideoUrl ?? '');
  const [isPublished, setIsPublished] = useState(folder?.isPublished ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = {
      name,
      subject,
      description,
      contents: contents.split('\n'),
      price: Number(price.replace(',', '.')) || 0,
      durationDays: Number(days) || 0,
      driveUrl: driveUrl.trim() || null,
      contactPhone: contactPhone.trim() || null,
      guideVideoUrl: guideVideoUrl.trim() || null,
      isPublished,
    };
    setSaving(true);
    try {
      if (folder) await foldersApi.update(folder.id, payload);
      else await foldersApi.create(payload);
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err, 'Saxlanmadı.'));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <h3 className="font-heading text-lg font-semibold text-brand-navy">{folder ? 'Qovluğu düzəlt' : 'Yeni qovluq'}</h3>
      <Input
        name="folder-name"
        label="Ad"
        value={name}
        maxLength={200}
        onChange={(e) => setName(e.target.value)}
        placeholder="Kimya müəllimi qovluğu"
      />
      <SubjectSelect name="folder-subject" label="Fənn" value={subject} onChange={setSubject} />
      <Textarea
        name="folder-description"
        label="Təsvir"
        rows={5}
        maxLength={3000}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Textarea
        name="folder-contents"
        label="Qovluqda nə var"
        rows={6}
        value={contents}
        onChange={(e) => setContents(e.target.value)}
        placeholder={'İllik planlaşdırma (Word və PDF)\nHazır icmallar\nSummativ qiymətləndirmə nümunələri\nSlayd nümunələri'}
        hint="Hər sətirdə bir maddə."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          name="folder-price"
          label="Qiymət (₼)"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <Input
          name="folder-days"
          label="Müddət (gün)"
          inputMode="numeric"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
      </div>
      <Input
        name="folder-drive"
        label="Google Drive qovluğunun linki"
        value={driveUrl}
        onChange={(e) => setDriveUrl(e.target.value)}
        placeholder="https://drive.google.com/…"
        hint="Yalnız ödəniş edən müəllimə görünür. Drive-da «Məhdud» giriş saxlayın ki, link başqasında açılmasın."
      />
      <Input
        name="folder-contact"
        type="tel"
        label="Qrupa əlavə edən şəxsin WhatsApp nömrəsi"
        value={contactPhone}
        onChange={(e) => setContactPhone(e.target.value)}
        placeholder="050 123 45 67"
        hint="Ödəniş edən müəllimdə bu nömrəyə hazır mesaj açan düymə çıxır. Qrupun linki saytda paylaşılmır."
      />
      <Input
        name="folder-video"
        label="Video təlimat (istəyə bağlı)"
        value={guideVideoUrl}
        onChange={(e) => setGuideVideoUrl(e.target.value)}
        placeholder="https://youtu.be/…"
        hint="Qovluğa necə qoşulmağı göstərən YouTube videosu. Sonra da əlavə edə bilərsiniz."
      />
      <label className="flex min-h-[44px] items-center gap-3 text-sm font-medium text-brand-navy">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-5 w-5 accent-brand-blue"
        />
        Saytda göstər və sat
      </label>
      <ErrorNote message={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? 'Saxlanılır…' : 'Saxla'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          İmtina
        </Button>
      </div>
    </form>
  );
}
