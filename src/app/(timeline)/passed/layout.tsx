import { WhatHasPassed } from './what-has-passed';

/** The list stays in its place, over the Timeline, under the details of one that is opened from it. */
export default function PassedLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WhatHasPassed under="/" />
      {children}
    </>
  );
}
