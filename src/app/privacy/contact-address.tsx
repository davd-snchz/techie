import { controller } from './controller';

/** Where to write to whoever runs Techie. */
export function ContactAddress() {
  const { email } = controller();
  return <a href={`mailto:${email}`}>{email}</a>;
}
