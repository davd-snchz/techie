/** Everything the lab reads from outside, in one place. */
const day = 60 * 60 * 24;

export const lab = {
  publicUrl: (process.env.PUBLIC_URL || 'http://localhost:3210').replace(/\/+$/, ''),
  secret: process.env.AUTH_SECRET || 'only-for-building-the-lab-not-a-real-secret',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  /** The browser's address of the pretend Google. Empty with the real one. */
  fakeGoogleUrl: process.env.FAKE_GOOGLE_URL || '',
  /** The header where the trusted proxy writes the visitor's address. */
  ipHeader: process.env.IP_HEADER || 'cf-connecting-ip',
  codeSeconds: 10 * 60,
  codeAttempts: 3,
  sessionSeconds: 30 * day,
  connectionSeconds: 90 * day,
};

export const mcpAddress = `${lab.publicUrl}/mcp`;
export const accessScope = 'techie';
