import { cimd, type CimdOptions } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { mcp } from '@better-auth/mcp';
import { jwt } from 'better-auth/plugins';
import { signInPath } from '@/rules/return-path';

const hour = 60 * 60;
const day = 24 * hour;

/** The one permission there is: to see, create and edit the Opportunities of the person. */
export const aiScope = 'opportunities';
/** With this one an AI renews its access by itself. It says nothing about the person. */
export const renewScope = 'offline_access';

/** Where the person is asked whether to connect an AI. */
export const connectPath = '/connect';
/** Where they are told that it cannot even be asked. */
export const failedPath = `${connectPath}/failed`;

/** How many days a connection lasts since the last time the AI used it. */
export const connectionDays = 90;

/** Part of the address that each Connected AI keeps. It can never change. */
export const mcpAddress = (publicUrl: string) => `${publicUrl}/mcp`;

/** Reads what a program publishes about itself. */
export type ReadProgram = CimdOptions['fetchClientMetadataResource'];

/** The OAuth server that lets an AI connect. Which of its addresses are open is up to the routes. */
export const connectedAis = (publicUrl: string, readProgram: ReadProgram = readPublicProgram) =>
  [
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      loginPage: signInPath,
      consentPage: connectPath,
      resource: mcpAddress(publicUrl),
      scopes: [aiScope, renewScope],
      grantTypes: ['authorization_code', 'refresh_token'],
      accessTokenExpiresIn: hour,
      // It is renewed an hour before the last use at most. When a connection ends is for `connectionOf` to say.
      refreshTokenExpiresIn: connectionDays * day + hour,
      // How long the question can stay open.
      signedQueryExpiresIn: hour,
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      // Many programs do not say that they are one.
      clientRegistrationDefaultApplicationType: 'infer',
      // By default any person can manage programs and resources.
      clientPrivileges: () => false,
      resourcePrivileges: () => false,
    }),
    cimd({ fetchClientMetadataResource: readProgram, metadataProfile: 'mcp-2026-07-28' }),
  ] as const;

/**
 * Whoever wants to connect gives the address to read, so it must not lead inside our network. This one looks the
 * name up once, refuses it if any answer is private, connects to that same answer and follows no redirect.
 */
const readPublicProgram: ReadProgram = fetchClientMetadataResource;
