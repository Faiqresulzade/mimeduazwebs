import { Link } from 'react-router-dom';
import type { BlogPost } from '../../types';
import { NewsCard } from '../news/NewsCard';

/** Ana səhifədə son 3 xəbər. Xəbər yoxdursa, görünmür. */
export function NewsSection({ posts }: { posts: BlogPost[] }) {
  if (posts.length === 0) return null;
  return (
    <section className="shell py-4 lg:pt-14">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">Xəbərlər</h2>
        <Link to="/xeberler" className="py-2 font-heading text-sm font-semibold text-brand-blue">
          Hamısı →
        </Link>
      </div>
      <div className="mt-3 grid gap-3 lg:mt-6 lg:grid-cols-3 lg:gap-4">
        {posts.slice(0, 3).map((post) => (
          <NewsCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  );
}
