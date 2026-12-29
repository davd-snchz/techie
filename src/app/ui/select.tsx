import { useId } from 'react';
import fieldStyles from './field.module.css';
import styles from './select.module.css';

type Props = React.ComponentProps<'select'> & { label: string; note?: string };

/** A field to choose from a long list. For a few options there is `Choice`. */
export function Select({ label, note, ...select }: Props) {
  const id = useId();
  return (
    <div className={fieldStyles.field}>
      <label className={fieldStyles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.box}>
        <select {...select} id={id} className={`${fieldStyles.input} ${styles.select}`} aria-describedby={note && `${id}-note`} />
      </div>
      {note && (
        <p id={`${id}-note`} className={fieldStyles.note}>
          {note}
        </p>
      )}
    </div>
  );
}
