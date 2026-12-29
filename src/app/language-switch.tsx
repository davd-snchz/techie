import { useLocale, useTranslations } from 'next-intl';
import { chooseLanguage } from '@/i18n/choose-language';
import { languages } from '@/rules/language';
import { Choice } from './ui/choice';

/** Each language is written in itself, for whoever cannot read the current one. */
const names = { en: 'English', es: 'Español' };

export function LanguageSwitch() {
  const t = useTranslations('LanguageSwitch');
  const options = languages.map((language) => ({ value: language, words: names[language], lang: language }));
  return <Choice label={t('label')} name="language" options={options} current={useLocale()} action={chooseLanguage} />;
}
