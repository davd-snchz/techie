import { firstOptions, optionsFrom, written } from '@/rules/galaxy-options';
import { keptOptions } from '../use-kept-options';
import { optionsCookie } from './options-cookie';

/** The options of the Galaxy. */
export const useGalaxyOptions = keptOptions({ cookie: optionsCookie, first: firstOptions, written, optionsFrom });
