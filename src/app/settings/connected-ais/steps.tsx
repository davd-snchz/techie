import { useTranslations } from 'next-intl';
import { Icon } from '../../ui/icons';
import { Copy } from './copy';
import styles from './page.module.css';

/**
 * How to connect each AI. Checked in December 2026 against what each one says:
 * https://support.claude.com/en/articles/11175166 for Claude, https://code.claude.com/docs/en/mcp for Claude Code
 * and https://developers.openai.com/apps-sdk/deploy/connect-chatgpt for ChatGPT.
 */
export function Steps({ address }: { address: string }) {
  const t = useTranslations('ConnectedAis');
  const to = (href: string) => ({
    link: (words: React.ReactNode) => (
      <a href={href} target="_blank" rel="noreferrer">
        {words}
      </a>
    ),
  });
  const code = (words: React.ReactNode) => <code>{words}</code>;

  return (
    <div className={styles.steps}>
      <Way name={t('claude.name')} note={t('claude.note')}>
        <li>{t.rich('claude.open', to('https://claude.ai/customize/connectors'))}</li>
        <li>{t('claude.add')}</li>
        <li>{t('claude.paste')}</li>
        <li>{t('claude.start')}</li>
        <li>{t('accept')}</li>
      </Way>
      <Way name={t('claudeCode.name')} note={t('claudeCode.note')}>
        <li>
          {t('claudeCode.run')}
          <Copy text={`claude mcp add --transport http --scope user techie ${address}`} label={t('copyCommand')} />
        </li>
        <li>{t.rich('claudeCode.start', { code })}</li>
        <li>{t('accept')}</li>
      </Way>
      <Way name={t('chatgpt.name')} note={t('chatgpt.note')}>
        <li>{t.rich('chatgpt.open', to('https://chatgpt.com/plugins'))}</li>
        <li>{t('chatgpt.add')}</li>
        <li>{t('chatgpt.paste')}</li>
        <li>{t('chatgpt.create')}</li>
        <li>{t('accept')}</li>
        <li>{t('chatgpt.start')}</li>
      </Way>
      <Way name={t('other.name')} note={t('other.note')}>
        <li>{t('other.open')}</li>
        <li>{t('other.paste')}</li>
        <li>{t('accept')}</li>
      </Way>
    </div>
  );
}

/** One of the AIs. Only one is open at a time. */
function Way({ name, note, children }: { name: string; note: string; children: React.ReactNode }) {
  return (
    <details name="ai">
      <summary>
        <Icon name="next" />
        {name}
      </summary>
      <ol>{children}</ol>
      <p className={styles.note}>{note}</p>
    </details>
  );
}
