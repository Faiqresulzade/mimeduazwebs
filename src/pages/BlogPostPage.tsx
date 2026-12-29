import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { blogApi } from '../api';
import { apiErrorMessage } from '../hooks/useApiError';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Spinner } from '../components/ui/Spinner';
import { StatusBadge } from '../components/ui/Badge';
import { ShareButton } from '../components/news/ShareButton';
import { buttonClasses } from '../components/ui/buttonStyles';
import { Icon } from '../components/ui/Icon';
import { isNews, parseLine, splitPoster } from '../lib/news';
import { fileUrl } from '../api/client';
import { formatDate } from '../lib/format';
import type { BlogPostDetail } from '../types';

export default function BlogPostPage() {
  const { id = '' } = useParams();
  const [post, setPost] = useState<BlogPostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    blogApi
      .get(id)
      .then((data) => !cancelled && setPost(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Yazı tapılmadı.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) return <Spinner />;

  if (error || !post) {
    return (
      <div className="shell py-10 lg:py-14">
        <ErrorNote message={error ?? 'Yazı tapılmadı.'} />
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-brand-blue">
          &larr; Ana səhifə
        </Link>
      </div>
    );
  }

  const news = isNews(post);
  const { poster, lines } = splitPoster(post.body);
  return (
    <article className="page">
      <Link to={news ? '/xeberler' : '/#blog'} className="text-sm font-semibold text-brand-blue">
        &larr; {news ? 'Xəbərlər' : 'Blog'}
      </Link>

      <header className="mt-6 max-w-3xl">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge tone="info">{post.tag}</StatusBadge>
          {!news && <span className="text-xs text-brand-faint">{post.readTime}</span>}
          <span className="text-xs text-brand-faint">{formatDate(post.createdAt)}</span>
        </div>
        <h1 className="mt-4 font-heading text-[26px] font-bold leading-8 text-brand-navy lg:text-3xl lg:leading-tight">
          {post.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-brand-slate">{post.excerpt}</p>
      </header>

      {poster && (
        <img
          src={fileUrl(poster)}
          alt={`${post.title} — poster`}
          className="mt-6 block h-auto w-full max-w-[460px] rounded-2xl border border-brand-goldBorder"
        />
      )}

      <div className="mt-8 max-w-3xl space-y-5">
        {lines.map((line, index) => {
          const block = parseLine(line);
          return 'url' in block ? (
            <a
              key={index}
              href={block.url}
              target="_blank"
              rel="noopener noreferrer"
              className="!mt-3 flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-brand-goldBorder bg-brand-surface px-4 py-3 text-[15px] font-semibold text-brand-blue transition hover:shadow-card"
            >
              <span className="min-w-0 break-words">{block.label}</span>
              <Icon name="open-in-new" size={20} />
            </a>
          ) : (
            <p key={index} className="text-base leading-relaxed text-brand-ink">
              {line}
            </p>
          );
        })}
      </div>

      {news && (
        <div className="mt-8 flex max-w-3xl flex-wrap gap-3">
          <ShareButton title={post.title} />
          <Link to="/telimler" className={buttonClasses('secondary')}>
            Təlimlərimizə bax
          </Link>
        </div>
      )}
    </article>
  );
}
