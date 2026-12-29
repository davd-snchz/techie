/** The address people open, such as `https://techie.example`. */
export function publicUrl(): string {
  const url = process.env.PUBLIC_URL;
  if (!url) throw new Error('PUBLIC_URL is not set');
  return new URL(url).origin;
}
