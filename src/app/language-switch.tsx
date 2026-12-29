import { useLocale, useTranslations } from 'next-intl';
import { chooseLanguage } from '@/i18n/choose-language';
import { languages } from '@/rules/language';
import styles from './language-switch.module.css';

/** Each language is written in itself, for whoever cannot read the current one. */
const names = { en: 'English', es: 'Español' };

export function LanguageSwitch() {
  const t = useTranslations('LanguageSwitch');
  const current = useLocale();

  return (
    <form action={chooseLanguage} className={styles.switch} role="group" aria-label={t('label')}>
      {languages.map((language) => (
        <button
          key={language}
          className={styles.language}
          name="language"
          value={language}
          lang={language}
          aria-pressed={language === current}
        >
          {names[language]}
        </button>
      ))}
    </form>
  );
}
