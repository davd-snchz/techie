import { useId } from 'react';
import styles from './field.module.css';
import { Icon } from './icons';

/** Something that looks odd and may be right, with the button or the link that helps with it. */
export type FieldWarning = { words: string; help?: React.ReactNode };

type Words = {
  label: string;
  note?: string | undefined;
  /** What is wrong and how to fix it. */
  problem?: string | undefined;
  /** Only for a field that can have them: an empty list is a place where they will be heard when they come. */
  warnings?: FieldWarning[] | undefined;
};

export function Field({ className = '', ...props }: React.ComponentProps<'input'> & Words) {
  const [input, frame] = useParts(props);
  return (
    <Frame {...frame}>
      <input {...input} className={`${styles.input} ${className}`} />
    </Frame>
  );
}

/** A field for several lines. */
export function LongField(props: React.ComponentProps<'textarea'> & Words) {
  const [textarea, frame] = useParts(props);
  return (
    <Frame {...frame}>
      <textarea {...textarea} className={`${styles.input} ${styles.long}`} />
    </Frame>
  );
}

/** Separates what goes to the element itself from the words around it, and joins them for screen readers. */
function useParts<Props extends Words>({ label, note, problem, warnings, ...element }: Props) {
  const id = useId();
  const warned = warnings?.map((_, index) => `${id}-warning-${index}`) ?? [];
  const described = [problem && `${id}-problem`, ...warned, note && `${id}-note`].filter(Boolean).join(' ') || undefined;
  return [
    { ...element, id, 'aria-invalid': !!problem, 'aria-describedby': described },
    { id, label, note, problem, warnings },
  ] as const;
}

function Frame({ id, label, note, problem, warnings, children }: Words & { id: string; children: React.ReactNode }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children}
      {problem && <Problem id={`${id}-problem`}>{problem}</Problem>}
      {warnings && (
        <div role="status" className={styles.warnings}>
          {warnings.map(({ words, help }, index) => (
            <div key={words} className={styles.warning}>
              <Icon name="date" />
              <div>
                <p id={`${id}-warning-${index}`}>{words}</p>
                {help}
              </div>
            </div>
          ))}
        </div>
      )}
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
