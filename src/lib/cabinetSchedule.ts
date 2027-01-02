import type { SaveCabinetLesson } from '../types/cabinet';

export interface SchedulePlan {
  /** YYYY-MM-DD */
  from: string;
  /** 1 — bazar ertəsi, 7 — bazar. */
  kimyaDays: number[];
  kimyaTime: string;
  kurikulumDays: number[];
  kurikulumTime: string;
}

/**
 * Mövzuları siyahıdakı ardıcıllıqla həftənin seçilmiş günlərinə bölür. Başlanğıc tarixindən əvvəlki dərslərə toxunmur.
 * Kimya bitənədək hər kurikulum gününə dərs düşür: mövzusu yoxdursa «Kurikulum dərsi N» yaradılır.
 */
export function planSchedule(lessons: SaveCabinetLesson[], plan: SchedulePlan): SaveCabinetLesson[] {
  const day = new Date(`${plan.from}T00:00`);
  const isMovable = (lesson: SaveCabinetLesson) => !lesson.startsAt || new Date(lesson.startsAt) >= day;
  const queue = (subject: string, days: number[]) =>
    days.length ? lessons.filter((lesson) => lesson.subject === subject && isMovable(lesson)) : [];
  const kimya = queue('Kimya', plan.kimyaDays);
  const kurikulum = queue('Kurikulum', plan.kurikulumDays);
  const planned = new Set([...kimya, ...kurikulum]);
  const result = lessons.filter((lesson) => !planned.has(lesson));
  let number = lessons.filter((lesson) => lesson.subject === 'Kurikulum').length;

  const at = (time: string) => {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).toISOString();
  };

  let weekOpen = kimya.length > 0;
  for (let i = 0; i < 730 && (kimya.length || kurikulum.length || weekOpen); i++) {
    const weekday = day.getDay() || 7;
    if (plan.kimyaDays.includes(weekday)) {
      const lesson = kimya.shift();
      if (lesson) result.push({ ...lesson, startsAt: at(plan.kimyaTime) });
    }
    if (plan.kurikulumDays.includes(weekday)) {
      const lesson = kurikulum.shift();
      if (lesson) result.push({ ...lesson, startsAt: at(plan.kurikulumTime) });
      else if (weekOpen) {
        result.push({
          id: null,
          subject: 'Kurikulum',
          title: `Kurikulum dərsi ${++number}`,
          startsAt: at(plan.kurikulumTime),
          durationMinutes: 90,
          videoUrl: null,
        });
      }
    }
    // Son kimya dərsinin həftəsi də kurikulumla tamamlanır.
    if (weekday === 7 && !kimya.length) weekOpen = false;
    day.setDate(day.getDate() + 1);
  }

  return result.sort((a, b) => (a.startsAt ?? '9999').localeCompare(b.startsAt ?? '9999'));
}
