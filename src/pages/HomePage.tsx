import { useEffect, useState } from 'react';
import { blogApi, statsApi, trainingsApi } from '../api';
import { Hero } from '../components/home/Hero';
import { SectionCards } from '../components/home/SectionCards';
import { CertificateCheck } from '../components/home/CertificateCheck';
import { FaqAccordion } from '../components/home/FaqAccordion';
import { BlogSection } from '../components/home/BlogSection';
import type { BlogPost, PlatformStats, Training } from '../types';

export default function HomePage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [latest, setLatest] = useState<Training | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Statistika yalnız bazadakı real rəqəmlərdir (heç bir "baza rəqəm" əlavə edilmir).
      const [stats, blog] = await Promise.allSettled([statsApi.get(), blogApi.list()]);

      if (cancelled) return;

      if (stats.status === 'fulfilled') setStats(stats.value);

      if (blog.status === 'fulfilled') setPosts(blog.value);
    }

    load();

    // Ən yeni aktiv təlim (posteri olan) ilk ekranda görünür; arxivdəkilər göstərilmir.
    trainingsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        const active = data
          .filter((item) => !item.isArchived && item.posterUrl)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLatest(active[0] ?? null);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <Hero stats={stats} latest={latest} />
      <SectionCards />
      <CertificateCheck />
      <FaqAccordion />
      <BlogSection posts={posts} />
    </>
  );
}
