import { cache } from 'react';
import { appDatabase } from '@/database/app';
import { openPost } from '@/operations/feed';
import { currentPerson } from '../../person';

/** The Post of an address, for whoever looks, if it exists. */
export const postAt = cache(async (id: string) => openPost(appDatabase(), await currentPerson(), id));
