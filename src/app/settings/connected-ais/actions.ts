'use server';

import { revalidatePath } from 'next/cache';
import { appDatabase } from '@/database/app';
import { disconnect } from '@/operations/disconnect';
import { personOrSignIn } from '../../person';

export async function disconnectAi(_: 'disconnected' | null, form: FormData): Promise<'disconnected'> {
  await disconnect(appDatabase(), await personOrSignIn(), String(form.get('ai')));
  revalidatePath('/settings', 'layout');
  return 'disconnected';
}
