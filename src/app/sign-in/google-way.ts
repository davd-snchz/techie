import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { emailToProve } from '@/operations/google';
import { read } from './cookies';

export type GoogleWay = {
  offered: boolean;
  /** The email of a Google account that needs a code the first time, if the person comes from there. */
  toProve: string | null;
  /** Whether Google is a way in without a code, for when the codes run out. */
  instead: boolean;
};

export async function googleWay(): Promise<GoogleWay> {
  const offered = appAuth().offersGoogle;
  const toProve = await emailToProve(appAuth(), await read('google'), now());
  return { offered, toProve, instead: offered && !toProve };
}
