import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { blogApi, examsApi } from '../../../api';
import { fileUrl } from '../../../api/client';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDate } from '../../../lib/format';
import { NEWS_TAG, forgetPoster, isNews, linesOf, shrinkPoster, splitPoster, withPoster } from '../../../lib/news';
import type { BlogPost, BlogPostDetail } from '../../../types';
import { buttonClasses } from '../../ui/buttonStyles';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Spinner } from '../../ui/Spinner';
import { Textarea } from '../../ui/Textarea';

/** Admin: xəbər yazmaq, düzəltmək və silmək. */
export default function NewsTab() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<'new' | BlogPostDetail | null>(null);

  async function load() {
    try {
      setPosts((await blogApi.list()).filter(isNews));
    } catch (err) {
      setError(apiErrorMessage(err, 'Xəbərlər yüklənmədi.'));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function edit(id: string) {
    try {
      setEditing(await blogApi.get(id));
      window.scrollTo({ top: 0 });
    } catch (err) {
      toast(apiErrorMessage(err, 'Xəbər açılmadı.'));
    }
  }

  async function remove(post: BlogPost) {
    if (!window.confirm(`«${post.title}» silinsin?`)) return;
    try {
      await blogApi.remove(post.id);
      toast('Xəbər silindi.');
      await load();
    } catch (err) {
      toast(apiErrorMessage(err, 'Xəbər silinmədi.'));
    }
  }

  if (error) return <ErrorNote message={error} />;
  if (!posts) return <Spinner />;

  return (
    <div className="space-y-4">
      {editing ? (
        <NewsForm
          key={editing === 'new' ? 'new' : editing.id}
          post={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast('Xəbər saytdadır.');
            void load();
          }}
        />
      ) : (
        <Button onClick={() => setEditing('new')}>Yeni xəbər</Button>
      )}

      {posts.length === 0 && !editing && (
        <EmptyState title="Hələ xəbər yoxdur" text="«Yeni xəbər» düyməsi ilə birincisini yazın." />
      )}

      {posts.map((post) => (
        <article key={post.id} className="card">
          <p className="text-xs text-brand-muted">{formatDate(post.createdAt)}</p>
          <h3 className="mt-1 font-heading text-lg font-semibold text-brand-navy">{post.title}</h3>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => edit(post.id)}>
              Düzəlt
            </Button>
            <Button size="sm" variant="danger" onClick={() => remove(post)}>
              Sil
            </Button>
            <Link to={`/xeberler/${post.id}`} className="px-2 py-2 text-sm font-semibold text-brand-blue">
              Saytda bax
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

interface FormProps {
  post: BlogPostDetail | null;
  onSaved: () => void;
  onCancel: () => void;
}

function NewsForm({ post, onSaved, onCancel }: FormProps) {
  const { toast } = useToast();
  const [title, setTitle] = useState(post?.title ?? '');
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? '');
  const saved = splitPoster(post?.body ?? []);
  const [text, setText] = useState(saved.lines.join('\n'));
  const [poster, setPoster] = useState(saved.poster);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function choosePoster(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      // Eyni açıq şəkil yaddaşı işlədilir, ayrıca xəbər ünvanı serverdə yoxdur.
      setPoster((await examsApi.uploadImage(await shrinkPoster(file))).imageUrl);
    } catch (err) {
      toast(apiErrorMessage(err, 'Şəkil yüklənmədi. JPG və ya PNG seçin.'));
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      // Oxunma müddəti serverdə məcburidir, xəbərdə göstərilmir.
      const request = { title, excerpt, body: withPoster(poster, linesOf(text)), tag: NEWS_TAG, readTime: '1 dəq' };
      if (post) {
        await blogApi.update(post.id, request);
        forgetPoster(post.id);
      }
      else await blogApi.create(request);
      onSaved();
    } catch (err) {
      toast(apiErrorMessage(err, 'Xəbər saxlanmadı.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card space-y-4">
      <h2 className="font-heading text-lg font-bold text-brand-navy">{post ? 'Xəbəri düzəlt' : 'Yeni xəbər'}</h2>
      <div className="flex items-center gap-4">
        <span className="flex aspect-[4/5] w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-brand-border bg-brand-chipBg text-xs text-brand-muted">
          {poster ? <img src={fileUrl(poster)} alt="Poster" className="h-full w-full object-cover" /> : 'Poster'}
        </span>
        <div className="space-y-2">
          <label className={buttonClasses('secondary', 'sm', false, `cursor-pointer ${uploading ? 'opacity-55' : ''}`)}>
            {uploading ? 'Yüklənir…' : poster ? 'Posteri dəyiş' : 'Poster seç'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                void choosePoster(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {poster && (
            <button type="button" className="block text-sm font-semibold text-danger-text" onClick={() => setPoster(null)}>
              Posteri sil
            </button>
          )}
          <p className="text-xs text-brand-faint">Instagram posteri (4:5) olduğu kimi yaraşır. Məcburi deyil.</p>
        </div>
      </div>
      <Input name="title" label="Başlıq" required maxLength={250} value={title} onChange={(e) => setTitle(e.target.value)} />
      <Textarea
        name="excerpt"
        label="Qısa təsvir"
        hint="1–2 cümlə, siyahıda başlığın altında görünür."
        required
        rows={3}
        maxLength={600}
        value={excerpt}
        onChange={(e) => setExcerpt(e.target.value)}
      />
      <Textarea
        name="text"
        label="Mətn və linklər"
        hint="Hər paraqrafı yeni sətirdən yazın. Linki düymə etmək üçün: Kimya proqramı — https://…"
        required
        rows={12}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving || uploading}>
          {saving ? 'Göndərilir…' : post ? 'Saxla' : 'Paylaş'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Ləğv et
        </Button>
      </div>
    </form>
  );
}
