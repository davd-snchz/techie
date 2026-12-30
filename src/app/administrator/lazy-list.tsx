'use client';

import dynamic from 'next/dynamic';

/** Apart from the rest, so that only the browser of the Administrator downloads the code of the lists. */
export const ReportedPostList = dynamic(() => import('./list'));
export const BlockedAccountList = dynamic(() => import('./blocked-list'));
