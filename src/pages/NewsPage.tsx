import { useEffect, useState } from 'react';
import { blogApi } from '../api';
import { NewsCard } from '../components/news/NewsCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Spinner } from '../components/ui/Spinner';
import { apiErrorMessage } from '../hooks/useApiError';
import { isNews } from '../lib/news';
import type { BlogPost } from '../types';

export default function NewsPage() {
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    blogApi
      .list()
      .then((data) => !cancelled && setPosts(data.filter(isNews)))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Xəbərlər yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page">
      <h1 className="hidden font-heading text-3xl font-bold text-brand-navy lg:block">Xəbərlər</h1>
      <p className="text-sm leading-relaxed text-brand-muted lg:mt-3">
        Təhsil sahəsində yeniliklər və rəsmi sənədlərə keçidlər.
      </p>
      <div className="mt-5 lg:mt-8">
        {error ? (
          <ErrorNote message={error} />
        ) : posts === null ? (
          <Spinner />
        ) : posts.length === 0 ? (
          <EmptyState title="Xəbərlər tezliklə burada olacaq" />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            {posts.map((post) => (
              <NewsCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
