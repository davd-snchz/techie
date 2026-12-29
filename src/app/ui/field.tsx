import { useId } from 'react';
import styles from './field.module.css';

type Props = React.ComponentProps<'input'> & {
  label: string;
  note?: string | undefined;
  /** What is wrong and how to fix it. */
  problem?: string | undefined;
};

export function Field({ label, note, problem, className = '', ...input }: Props) {
  const id = useId();
  const described = [problem && `${id}-problem`, note && `${id}-note`].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input {...input} id={id} className={`${styles.input} ${className}`} aria-invalid={!!problem} aria-describedby={described} />
      {problem && <Problem id={`${id}-problem`}>{problem}</Problem>}
      {note && (
        <p id={`${id}-note`} className={styles.note}>
          {note}
        </p>
      )}
    </div>
  );
}

/** `quiet` is for what a screen reader has already been told somewhere else. */
export function Problem({ id, quiet = false, children }: { id?: string; quiet?: boolean; children: React.ReactNode }) {
  return (
    <p id={id} className={styles.problem} role={quiet ? undefined : 'alert'}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M12 1L23 12L12 23L1 12ZM10.6 6L11.2 14H12.8L13.4 6ZM12 15.4L10.6 17L12 18.6L13.4 17Z"
        />
      </svg>
      <span>{children}</span>
    </p>
  );
}
