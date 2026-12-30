import {
  mdiAccountCircle,
  mdiAccountCircleOutline,
  mdiAccountGroupOutline,
  mdiArrowLeft,
  mdiBellOutline,
  mdiBookshelf,
  mdiBriefcaseOutline,
  mdiCameraDocument,
  mdiCartOutline,
  mdiCashMultiple,
  mdiCertificate,
  mdiCertificateOutline,
  mdiChartLine,
  mdiCheckDecagram,
  mdiChevronRight,
  mdiClipboardText,
  mdiClipboardTextOutline,
  mdiClockOutline,
  mdiClose,
  mdiCommentQuestionOutline,
  mdiEmailOutline,
  mdiFacebook,
  mdiFolder,
  mdiFolderOutline,
  mdiGooglePlay,
  mdiHome,
  mdiHomeOutline,
  mdiInboxOutline,
  mdiInformationOutline,
  mdiInstagram,
  mdiLightbulbOnOutline,
  mdiLockOutline,
  mdiLogout,
  mdiMagnify,
  mdiMinus,
  mdiNewspaperVariantOutline,
  mdiOpenInNew,
  mdiPhoneOutline,
  mdiPlus,
  mdiReceipt,
  mdiSchool,
  mdiSchoolOutline,
  mdiShieldAccountOutline,
  mdiShieldCheckOutline,
  mdiShoppingOutline,
  mdiSnowflake,
  mdiSnowflakeOff,
  mdiTextBoxSearchOutline,
  mdiTimerOutline,
  mdiTuneVariant,
  mdiUpload,
  mdiViewDashboardOutline,
  mdiWhatsapp,
  mdiYoutube,
} from '@mdi/js';

/**
 * Mobil tətbiqdəki `MaterialCommunityIcons` ilə eyni ikonlar (@mdi/js yolları).
 * Ad mobil koddakı kimi yazılır ki, ekranlar birə-bir köçürülə bilsin.
 */
const paths = {
  'account-circle': mdiAccountCircle,
  'account-circle-outline': mdiAccountCircleOutline,
  'account-group-outline': mdiAccountGroupOutline,
  'arrow-left': mdiArrowLeft,
  'bell-outline': mdiBellOutline,
  bookshelf: mdiBookshelf,
  'briefcase-outline': mdiBriefcaseOutline,
  'camera-document': mdiCameraDocument,
  'cart-outline': mdiCartOutline,
  'cash-multiple': mdiCashMultiple,
  certificate: mdiCertificate,
  'certificate-outline': mdiCertificateOutline,
  'chart-line': mdiChartLine,
  'check-decagram': mdiCheckDecagram,
  'chevron-right': mdiChevronRight,
  'clipboard-text': mdiClipboardText,
  'clipboard-text-outline': mdiClipboardTextOutline,
  'clock-outline': mdiClockOutline,
  close: mdiClose,
  'email-outline': mdiEmailOutline,
  facebook: mdiFacebook,
  instagram: mdiInstagram,
  'phone-outline': mdiPhoneOutline,
  whatsapp: mdiWhatsapp,
  youtube: mdiYoutube,
  'comment-question-outline': mdiCommentQuestionOutline,
  folder: mdiFolder,
  'folder-outline': mdiFolderOutline,
  'google-play': mdiGooglePlay,
  home: mdiHome,
  'home-outline': mdiHomeOutline,
  'inbox-outline': mdiInboxOutline,
  'information-outline': mdiInformationOutline,
  'lightbulb-on-outline': mdiLightbulbOnOutline,
  'lock-outline': mdiLockOutline,
  logout: mdiLogout,
  magnify: mdiMagnify,
  minus: mdiMinus,
  newspaper: mdiNewspaperVariantOutline,
  'open-in-new': mdiOpenInNew,
  plus: mdiPlus,
  receipt: mdiReceipt,
  school: mdiSchool,
  'school-outline': mdiSchoolOutline,
  'shield-account-outline': mdiShieldAccountOutline,
  'shield-check-outline': mdiShieldCheckOutline,
  'shopping-outline': mdiShoppingOutline,
  snowflake: mdiSnowflake,
  'snowflake-off': mdiSnowflakeOff,
  'text-box-search-outline': mdiTextBoxSearchOutline,
  'timer-outline': mdiTimerOutline,
  'tune-variant': mdiTuneVariant,
  upload: mdiUpload,
  'view-dashboard-outline': mdiViewDashboardOutline,
} as const;

export type IconName = keyof typeof paths;

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

/** Rəng `currentColor`-dur — `text-*` sinfi ilə verilir. */
export function Icon({ name, size = 24, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="currentColor"
    >
      <path d={paths[name]} />
    </svg>
  );
}
