import type { ExamAttemptStatus } from './index';

export interface CabinetSummary {
  id: string;
  name: string;
  isOpen: boolean;
  lessonCount: number;
  memberCount: number;
}

export interface CabinetExam {
  examId: string;
  questionCount: number;
  durationMinutes: number;
  /** Açılma anı; null — dərsin vaxtı hələ yazılmayıb. */
  opensAt: string | null;
  isOpen: boolean;
  attemptId: string | null;
  status: ExamAttemptStatus | null;
  scorePercent: number | null;
  pendingCount: number;
}

export interface CabinetLesson {
  id: string;
  orderIndex: number;
  subject: string;
  title: string;
  startsAt: string | null;
  durationMinutes: number;
  videoUrl: string | null;
  isLive: boolean;
  isPast: boolean;
  exam: CabinetExam | null;
}

export interface Cabinet {
  id: string;
  name: string;
  isOpen: boolean;
  /** Müəllimə yalnız dərsə 1 saat qalandan gəlir. */
  meetUrl: string | null;
  lessons: CabinetLesson[];
}

export interface CabinetMember {
  id: string;
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  scores: { lessonId: string; attemptId: string; status: ExamAttemptStatus; scorePercent: number; pendingCount: number }[];
}

export interface SaveCabinetLesson {
  id: string | null;
  subject: string;
  title: string;
  startsAt: string | null;
  durationMinutes: number;
  videoUrl: string | null;
}

export interface CabinetImport {
  attached: number;
  unmatched: string[];
  problems: string[];
}
