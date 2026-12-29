import { headers } from 'next/headers';
import { addressHeader } from './address-header';
import { viewUnder, type View } from './view';

/** The view under the page being drawn, or under the one that an action was called from. */
export const viewAsked = async (): Promise<View> => viewUnder((await headers()).get(addressHeader) ?? '/');
