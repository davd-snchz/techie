/** What Google says about the address of one of its accounts. `workspace` is the domain of its organization, if any. */
export type GoogleAddress = { email: string; verified: boolean; workspace?: string | undefined };

/**
 * Whether the address surely belongs to whoever has the Google account. Google only knows it of the ones
 * it gives, Gmail and Workspace: any other may have changed hands since Google verified it.
 * https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
 */
export function googleVouchesFor({ email, verified, workspace }: GoogleAddress): boolean {
  return verified && (email.toLowerCase().endsWith('@gmail.com') || Boolean(workspace));
}
