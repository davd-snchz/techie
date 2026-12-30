import { firstOptions, optionsFrom, written } from '@/rules/timeline-options';
import { keptOptions } from '../use-kept-options';
import { optionsCookie } from './options-cookie';

/** The options of the Timeline. */
export const useTimelineOptions = keptOptions({ cookie: optionsCookie, first: firstOptions, written, optionsFrom });
