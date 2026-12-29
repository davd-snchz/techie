import { useId } from 'react';
import { Problem } from './field';
import fieldStyles from './field.module.css';
import styles from './select.module.css';

type Props = React.ComponentProps<'select'> & {
  label: string;
  note?: string;
  /** What is wrong and how to fix it. */
  problem?: string | undefined;
};

/** A field to choose from a long list. For a few options there is `Choice`. */
export function Select({ label, note, problem, ...select }: Props) {
  const id = useId();
  const described = [problem && `${id}-problem`, note && `${id}-note`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={fieldStyles.field}>
      <label className={fieldStyles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.box}>
        <select {...select} id={id} className={`${fieldStyles.input} ${styles.select}`} aria-invalid={!!problem} aria-describedby={described} />
      </div>
      {problem && <Problem id={`${id}-problem`}>{problem}</Problem>}
      {note && (
        <p id={`${id}-note`} className={fieldStyles.note}>
          {note}
        </p>
      )}
    </div>
  );
}
