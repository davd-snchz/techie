import { Icon, type IconName } from './symbol';
import styles from './options.module.css';

type Props = {
  label: string;
  /** The name with which the chosen value reaches the form. */
  name: string;
  options: { value: string; words: string; icon?: IconName }[];
  /** The value chosen at the beginning. */
  chosen: string;
};

/** A field with a few options, all in sight, of which one is chosen. It is saved with the rest of its form. */
export function Options({ label, name, options, chosen }: Props) {
  return (
    <fieldset className={styles.options}>
      <legend>{label}</legend>
      {options.map(({ value, words, icon }) => (
        <label key={value} className={styles.option}>
          <input type="radio" name={name} value={value} defaultChecked={value === chosen} />
          {icon && <Icon name={icon} />}
          {words}
        </label>
      ))}
    </fieldset>
  );
}
