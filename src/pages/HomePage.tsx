import { useEffect, useState } from 'react';
import { blogApi, statsApi, trainingsApi } from '../api';
import { Reveal } from '../components/ui/Reveal';
import { EarnBand } from '../components/home/EarnBand';
import { Snow } from '../components/home/Snow';
import { Hero } from '../components/home/Hero';
import { FoldersSection } from '../components/home/FoldersSection';
import { BooksSection } from '../components/home/BooksSection';
import { NewsSection } from '../components/home/NewsSection';
import { isNews } from '../lib/news';
import { SectionCards } from '../components/home/SectionCards';
import { CertificateCheck } from '../components/home/CertificateCheck';
import { FaqAccordion } from '../components/home/FaqAccordion';
import { BlogSection } from '../components/home/BlogSection';
import { Testimonials } from '../components/home/Testimonials';
import { InstagramBand } from '../components/home/InstagramBand';
import { PupilHome } from '../components/home/PupilHome';
import { ContactBlock } from '../components/layout/ContactBlock';
import { useAuth } from '../hooks/useAuth';
import { isRecording, isTrainingOver } from '../lib/trainingDates';
import type { BlogPost, PlatformStats, Training } from '../types';

const POSTERS_KEY = 'mimedu.home.posters';
const STATS_KEY = 'mimedu.home.stats';

/**
 * Posteri olan aktiv təlimlər (ən çoxu 5). Tarixi keçən canlı təlim düşür, videoyazı isə
 * hər vaxt alınır — tarixindən asılı olmayaraq qalır, canlı təlimlərdən sonra gəlir.
 */
function pickLatest(list: Training[]) {
  return list
    .filter((item) => !item.isArchived && item.posterUrl && (isRecording(item) || !isTrainingOver(item)))
    .sort((a, b) => Number(isRecording(a)) - Number(isRecording(b)) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);
}

/** Əvvəlki girişdəki posterlər — təkrar girəndə səhifə dərhal son görünüşü ilə açılır. */
function readCachedPosters(): Training[] | null {
  try {
    const raw = localStorage.getItem(POSTERS_KEY);
    return raw ? pickLatest(JSON.parse(raw) as Training[]) : null;
  } catch {
    return null;
  }
}

function readCachedStats(): PlatformStats | null {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? (JSON.parse(raw) as PlatformStats) : null;
  } catch {
    return null;
  }
}

export default function HomePage() {
  const { isPupil } = useAuth();
  return (
    <>
      <Snow />
      {isPupil ? <PupilHome /> : <TeacherHome />}
      <ContactBlock />
    </>
  );
}

function TeacherHome() {
  const [stats, setStats] = useState<PlatformStats | null>(readCachedStats);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [latest, setLatest] = useState<Training[] | null>(readCachedPosters);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Statistika yalnız bazadakı real rəqəmlərdir (heç bir "baza rəqəm" əlavə edilmir).
      const [stats, blog] = await Promise.allSettled([statsApi.get(), blogApi.list()]);

      if (cancelled) return;

      if (stats.status === 'fulfilled') {
        setStats(stats.value);
        try {
          localStorage.setItem(STATS_KEY, JSON.stringify(stats.value));
        } catch {
          // Yaddaş bağlıdırsa rəqəmlər növbəti dəfə yenidən yüklənir.
        }
      }

      if (blog.status === 'fulfilled') setPosts(blog.value);
    }

    load();

    // Posteri olan aktiv təlimlər (ən çoxu 5) ilk ekranda növbə ilə görünür; arxivdəkilər göstərilmir.
    trainingsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        const active = pickLatest(data);
        setLatest(active);
        try {
          localStorage.setItem(POSTERS_KEY, JSON.stringify(active));
        } catch {
          // Yaddaş bağlıdırsa (gizli rejim) sadəcə yer tutucu görünür.
        }
      })
      .catch(() => !cancelled && setLatest((current) => current ?? []));

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="overflow-x-clip">
      <Hero stats={stats} latest={latest} />
      <Reveal from="left"><EarnBand /></Reveal>
      <Reveal from="right"><FoldersSection /></Reveal>
      <Reveal from="left"><BooksSection /></Reveal>
      <Reveal from="right"><NewsSection posts={posts.filter(isNews)} /></Reveal>
      <Reveal from="left"><SectionCards /></Reveal>
      <Reveal from="right"><Testimonials /></Reveal>
      <Reveal from="left"><CertificateCheck /></Reveal>
      <Reveal from="right"><InstagramBand /></Reveal>
      <Reveal from="left"><FaqAccordion /></Reveal>
      <Reveal from="right"><BlogSection posts={posts.filter((post) => !isNews(post))} /></Reveal>
    </div>
  );
}
