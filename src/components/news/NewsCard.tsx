import { Link } from 'react-router-dom';
import { formatDate } from '../../lib/format';
import type { BlogPost } from '../../types';
import { Icon } from '../ui/Icon';

export function NewsCard({ post }: { post: BlogPost }) {
  return (
    <Link
      to={`/xeberler/${post.id}`}
      className="card card-hover flex items-start gap-4 !border-brand-goldBorder !p-4 lg:!p-5"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-tile text-brand-goldLight">
        <Icon name="newspaper" size={26} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-brand-muted">{formatDate(post.createdAt)}</span>
        <span className="mt-1 block font-heading text-base font-semibold leading-snug text-brand-navy">
          {post.title}
        </span>
        <span className="mt-1 line-clamp-2 block text-[13px] leading-[19px] text-brand-muted">{post.excerpt}</span>
      </span>
    </Link>
  );
}
