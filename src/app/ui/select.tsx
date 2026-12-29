import { Frame, useParts } from './field';
import fieldStyles from './field.module.css';
import styles from './select.module.css';

type Props = React.ComponentProps<'select'> & {
  label: string;
  note?: string;
  /** What is wrong and how to fix it. */
  problem?: string | undefined;
};

/** A field to choose from a long list. For a few options there is `Choice`. */
export function Select(props: Props) {
  const [select, frame] = useParts(props);
  return (
    <Frame {...frame}>
      <div className={styles.box}>
        <select {...select} className={`${fieldStyles.input} ${styles.select}`} />
      </div>
    </Frame>
  );
}
