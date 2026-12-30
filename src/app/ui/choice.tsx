import Link from 'next/link';
import styles from './choice.module.css';

type Props<Value extends string> = {
  /** For a button outside it that sends the same form. */
  id?: string;
  label: string;
  /** The name with which the chosen value reaches the action. */
  name: string;
  options: { value: Value; words: string; lang?: string }[];
  /** None when what there is now is not one of the options. */
  current: Value | null;
  action: (form: FormData) => void | Promise<void>;
  /** What else the form says, in hidden fields. */
  children?: React.ReactNode;
};

/** A few options of which one is chosen. Pressing another changes it at once. */
export function Choice<Value extends string>({ id, label, name, options, current, action, children }: Props<Value>) {
  return (
    <form id={id} action={action} className={styles.choice} role="group" aria-label={label}>
      {children}
      {options.map(({ value, words, lang }) => (
        <button key={value} className={styles.option} name={name} value={value} lang={lang} aria-pressed={value === current}>
          {words}
        </button>
      ))}
    </form>
  );
}

type LinksProps = {
  label: string;
  options: { href: string; words: string; isCurrent: boolean }[];
};

/** The same for what an address says. Without JavaScript it works too. */
export function ChoiceLinks({ label, options }: LinksProps) {
  return (
    <nav aria-label={label} className={styles.choice}>
      {options.map(({ href, words, isCurrent }) => (
        <Link key={href} href={href} scroll={false} className={styles.option} aria-current={isCurrent ? 'true' : undefined}>
          {words}
        </Link>
      ))}
    </nav>
  );
}
