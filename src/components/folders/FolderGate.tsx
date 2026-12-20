import { Link, useLocation } from 'react-router-dom';
import { SELLER_PHONE_HREF } from '../../data/legal';
import { whatsappLink } from '../../data/social';
import type { TeacherFolder } from '../../types';
import { buttonClasses } from '../ui/buttonStyles';

/** Qovluğa qoşula bilməyənə səbəbi və növbəti addımı deyir. Hüququ server yoxlayır. */
export function FolderGate({ folder }: { folder: TeacherFolder }) {
  const { pathname } = useLocation();
  const verify = (label: string) => (
    <Link to="/panel/tesdiq" className={buttonClasses('primary', 'md', true)}>
      {label}
    </Link>
  );
  const write = (text: string) => (
    <a
      href={whatsappLink(SELLER_PHONE_HREF, text)}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClasses('secondary', 'md', true)}
    >
      WhatsApp-da yazın
    </a>
  );

  let title = `Yalnız ${folder.subject} müəllimləri üçün`;
  let text = folder.eligibility === null
    ? 'Qovluq yalnız ixtisası təsdiqlənmiş müəllimlər üçündür. Daxil olandan sonra qoşulma qaydası sizə göstəriləcək.'
    : 'Qoşulmazdan əvvəl ixtisasınızı bir dəfə yoxlayırıq. Ödəniş yalnız yoxlamadan sonra açılır.';
  let action;

  switch (folder.eligibility) {
    case null:
      action = (
        <Link to="/giris" state={{ from: pathname }} className={buttonClasses('primary', 'md', true)}>
          Daxil ol və qoşul
        </Link>
      );
      break;
    case 'Pending':
      title = 'Diplomunuz yoxlanılır';
      text = 'Baxandan sonra sizinlə qısa video zəng edəcəyik. Nəticə saytda bildiriş kimi gələcək.';
      break;
    case 'VideoCallNeeded':
      title = 'Qısa video zəng qalıb';
      text = 'Diplomunuz təsdiqlənib. Sizinlə WhatsApp-da video zəng edəcəyik: diplomun əsli yanınızda olsun. Uyğun vaxtı özünüz də yaza bilərsiniz.';
      action = write(`Salam! «${folder.name}» qovluğuna qoşulmaq üçün video zəngə hazıram. Mənə uyğun vaxt: `);
      break;
    case 'Rejected':
      title = 'Müraciətiniz təsdiqlənmədi';
      text = `Səbəb: ${folder.rejectionReason ?? '—'}`;
      action = verify('Yenidən göndər');
      break;
    case 'WrongSubject':
      text = `Sizin təsdiqlənmiş fənniniz: ${folder.mySubjects.join(', ')}. Diplomunuzda ${folder.subject} ixtisası da varsa, bizə yazın.`;
      action = write(`Salam! Diplomumda ${folder.subject} ixtisası da var, «${folder.name}» qovluğuna qoşulmaq istəyirəm.`);
      break;
    default:
      action = verify('Müəllim təsdiqindən keç');
  }

  return (
    <div className="mt-4 rounded-xl bg-brand-chipBg p-4">
      <p className="font-heading font-semibold text-brand-navy">{title}</p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-brand-ink">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
