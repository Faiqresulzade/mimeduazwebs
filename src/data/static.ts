import type { IconName } from '../components/ui/Icon';

/**
 * Backend-dən idarə olunmayan statik məzmun (spec §5.4, §5.6, §6.6, §6.7).
 * Çox nadir dəyişdiyi üçün frontend-də sabit massiv kimi saxlanılır.
 */

export interface HomeSection {
  icon: IconName;
  title: string;
  text: string;
  to: string;
}

/** Saytın əsas bölmələri — ana səhifədəki kartlar (telefonda əsas menyu kimi işləyir). */
export const homeSections: HomeSection[] = [
  {
    icon: 'school-outline',
    title: 'Təlimlər',
    text: 'Canlı, onlayn və video təlimlər, sertifikatla.',
    to: '/telimler',
  },
  {
    icon: 'folder-outline',
    title: 'Müəllim qovluqları',
    text: 'Fənn üzrə dərsə hazır, redaktə edilən materiallar.',
    to: '/qovluqlar',
  },
  {
    icon: 'camera-document',
    title: 'Test yoxlama',
    text: 'Cavab kartının şəklini çəkin, nəticə özü hesablansın.',
    to: '/panel/ksq-yoxlama',
  },
  {
    icon: 'bookshelf',
    title: 'Resurs Bankı',
    text: 'Müəllimlərin iş vərəqləri, testləri və təqdimatları.',
    to: '/resurslar',
  },
  {
    icon: 'clipboard-text-outline',
    title: 'Sınaqlar',
    text: 'Vaxt limitli onlayn sınaqlar və nəticə hesabatı.',
    to: '/sinaqlar',
  },
  {
    icon: 'lightbulb-on-outline',
    title: 'Prompt Kitabxanası',
    text: 'Dərs planı və sual dəsti üçün hazır promptlar.',
    to: '/promptlar',
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const faqItems: FaqItem[] = [
  {
    question: 'Təlimə yazılmaq üçün nə lazımdır?',
    answer:
      'Qeydiyyat və ödəniş. Canlı təlimdə yer sayı 25 nəfərlə məhduddur, onlayn və video formatlarda məhdudiyyət yoxdur.',
  },
  {
    question: 'Sertifikat rəsmi qəbul edilir?',
    answer:
      'Sertifikat platformanın verdiyi iştirak sənədidir və koda görə hər kəs tərəfindən yoxlanıla bilər. Məktəb rəhbərliyi yoxlama səhifəsindən istifadə edə bilər.',
  },
  {
    question: 'Resursları kim yoxlayır?',
    answer:
      'Yüklənən hər material moderasiya növbəsinə düşür. Fənn üzrə moderator 48 saat içində təsdiqləyir və ya səbəbini yazaraq geri qaytarır.',
  },
  {
    question: 'Ödənişli resursdan nə qədər gəlir götürürəm?',
    answer:
      'Satışın 80%-i müəllifə hesablanır və ondan qanunla nəzərdə tutulan vergi tutulur, 20% platforma komissiyasıdır. Aylıq abunə ödənişi yoxdur.',
  },
  {
    question: 'Endirdiyim materialı dərsdə necə istifadə edə bilərəm?',
    answer:
      'Öz sinfinizdə sərbəst işlədə bilərsiniz. Müəllif adını saxlamaq şərti ilə çap edib paylaya da bilərsiniz; kommersiya məqsədi ilə yenidən satış qadağandır.',
  },
  {
    question: 'Telefonla işləyir?',
    answer:
      'Bəli. Platforma mobil əvvəlcə qurulub — təlimə yazılmaq, resurs endirmək və sertifikat yoxlamaq telefondan tam işləyir.',
  },
];

export interface PromptItem {
  id: string;
  title: string;
  description: string;
  text: string;
}

export const prompts: PromptItem[] = [
  {
    id: 'p1',
    title: 'Dərs planı promptu',
    description: '45 dəqiqəlik dərsin tam strukturunu çıxarır.',
    text: 'Sən təcrübəli fənn müəllimisən. {sinif}-ci sinif {fənn} dərsi üçün {mövzu} mövzusunda 45 dəqiqəlik dərs planı hazırla. Məqsədlər, motivasiya sualı, tədqiqat mərhələsi və qiymətləndirmə meyarlarını ayrıca göstər.',
  },
  {
    id: 'p2',
    title: 'Sual dəsti promptu',
    description: 'Çətinlik səviyyəsinə görə balanslanmış 12 sual.',
    text: '{mövzu} üzrə 12 sual yaz: 4 asan, 4 orta, 4 çətin. Hər sualın yanında düzgün cavabı və hansı bacarığı yoxladığını qeyd et.',
  },
  {
    id: 'p3',
    title: 'Valideyn rəyi promptu',
    description: 'Semestr sonu üçün hörmətli tonda qısa rəy mətni.',
    text: 'Şagirdin bu semestrdəki güclü tərəfləri: {güclü}. İnkişaf sahələri: {zəif}. Bunları valideynə hörmətli, konkret və həvəsləndirici tonda 150 sözlük mətndə yaz.',
  },
];

export interface AboutStep {
  number: string;
  title: string;
  text: string;
}

export const aboutSteps: AboutStep[] = [
  {
    number: '01',
    title: 'Öyrənin',
    text: 'Canlı, onlayn və ya video təlimə yazılın. Hər təlimin sonunda koda görə yoxlanıla bilən sertifikat verilir.',
  },
  {
    number: '02',
    title: 'Yaradın',
    text: 'Öyrəndiyinizi öz sinfiniz üçün materiala çevirin — iş vərəqi, test, təqdimat və ya metodik vəsait.',
  },
  {
    number: '03',
    title: 'Paylaşın',
    text: 'Materialı platformaya yükləyin. Fənn üzrə moderator 48 saat içində yoxlayıb Resurs Bankına buraxır.',
  },
  {
    number: '04',
    title: 'İstifadə edin',
    text: 'Digər müəllimlərin materiallarını fənn və sinif üzrə filtrləyib endirin, dərsdə birbaşa işlədin.',
  },
  {
    number: '05',
    title: 'Satın',
    text: 'Materialınızı ödənişli təyin edin. Satışın 80%-i sizə hesablanır və ondan vergi tutulur, 20%-i platformanındır — aylıq abunə haqqı yoxdur.',
  },
];
