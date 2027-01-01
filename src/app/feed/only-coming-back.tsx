'use client';

import { useEffect } from 'react';
import { forgetAsVisitor } from './open-in-tab';

/**
 * In every page of someone with an account, after what is in it. The first one after signing in is where they come back
 * to: if it is the list, it has already taken what they had open, and from any other they go to the Feed afresh.
 */
export function OnlyComingBack() {
  useEffect(forgetAsVisitor, []);
  return null;
}
