import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fileUrl } from '../../api/client';
import { newsPoster } from '../../lib/news';
import { formatDate } from '../../lib/format';
import type { BlogPost } from '../../types';
import { Icon } from '../ui/Icon';

export function NewsCard({ post }: { post: BlogPost }) {
  const [poster, setPoster] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    newsPoster(post.id).then((path) => !cancelled && setPoster(path));
    return () => {
      cancelled = true;
    };
  }, [post.id]);

  return (
    <Link
      to={`/xeberler/${post.id}`}
      className="card card-hover flex items-start gap-4 !border-brand-goldBorder !p-4 lg:!p-5"
    >
      <span className="flex aspect-[4/5] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-tile text-brand-goldLight">
        {poster ? (
          <img src={fileUrl(poster)} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <Icon name="newspaper" size={32} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-brand-muted">{formatDate(post.createdAt)}</span>
        <span className="mt-1 block font-heading text-base font-semibold leading-snug text-brand-navy">
          {post.title}
        </span>
        <span className="mt-1 line-clamp-3 block text-[13px] leading-[19px] text-brand-muted">{post.excerpt}</span>
      </span>
    </Link>
  );
}
