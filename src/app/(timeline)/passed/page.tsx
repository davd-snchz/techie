import { viewAsked } from '../../view-asked';
import { WhatHasPassed } from './what-has-passed';

export default async function PassedPage() {
  return <WhatHasPassed under={await viewAsked()} />;
}
