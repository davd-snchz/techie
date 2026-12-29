/** For a link that a person wrote: search engines give it no credit, and the other site is not told where it was. */
export const writtenByPeople = 'nofollow ugc noreferrer';

export const domainOf = (link: string) => new URL(link).host;

/** A link that a person wrote, by its domain, so that it is known where it leads. */
export function WebLink({ href }: { href: string }) {
  return (
    <a href={href} rel={writtenByPeople}>
      {domainOf(href)}
    </a>
  );
}
