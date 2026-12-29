import type { Purpose } from '@/operations/proof';

/** Where each change to the ways in is made. Its code is typed at `/code` inside it. */
export const pathOf: Record<Purpose, string> = { 'change-email': '/settings/email', 'link-google': '/settings/google' };

/** Where the code to the new address is typed. */
export const newEmailPath = `${pathOf['change-email']}/new`;
