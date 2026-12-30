import { WhatHasPassed } from '../../(timeline)/passed/what-has-passed';

/** The same list as over the Timeline, over the Galaxy. */
export default function PassedLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WhatHasPassed under="/galaxy" />
      {children}
    </>
  );
}
