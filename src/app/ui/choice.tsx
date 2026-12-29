import styles from './choice.module.css';

type Props<Value extends string> = {
  label: string;
  /** The name with which the chosen value reaches the action. */
  name: string;
  options: { value: Value; words: string; lang?: string }[];
  current: Value;
  action: (form: FormData) => Promise<void>;
};

/** A few options of which one is always chosen. Pressing another changes it at once. */
export function Choice<Value extends string>({ label, name, options, current, action }: Props<Value>) {
  return (
    <form action={action} className={styles.choice} role="group" aria-label={label}>
      {options.map(({ value, words, lang }) => (
        <button key={value} className={styles.option} name={name} value={value} lang={lang} aria-pressed={value === current}>
          {words}
        </button>
      ))}
    </form>
  );
}
