import { useEffect, useState } from 'react';
import { blogApi, statsApi, trainingsApi } from '../api';
import { Hero } from '../components/home/Hero';
import { SectionCards } from '../components/home/SectionCards';
import { CertificateCheck } from '../components/home/CertificateCheck';
import { FaqAccordion } from '../components/home/FaqAccordion';
import { BlogSection } from '../components/home/BlogSection';
import { Testimonials } from '../components/home/Testimonials';
import { InstagramBand } from '../components/home/InstagramBand';
import { isTrainingOver } from '../lib/trainingDates';
import type { BlogPost, PlatformStats, Training } from '../types';

export default function HomePage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [latest, setLatest] = useState<Training[]>([]);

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

    // Posteri olan aktiv təlimlər (ən çoxu 5) ilk ekranda növbə ilə görünür; arxivdəkilər göstərilmir.
    trainingsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        const active = data
          .filter((item) => !item.isArchived && item.posterUrl && !isTrainingOver(item))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLatest(active.slice(0, 5));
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
      <Testimonials />
      <CertificateCheck />
      <InstagramBand />
      <FaqAccordion />
      <BlogSection posts={posts} />
    </>
  );
}
