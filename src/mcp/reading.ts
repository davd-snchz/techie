import type { StandardSchemaWithJSON } from '@modelcontextprotocol/server';
import * as z from 'zod';
import type { ToolProblem } from './results';

/** What an AI has written, without what has another shape, and what to say about that. */
export type Read<Written> = { written: Written; misshapen: ToolProblem[] };

/**
 * Lets a tool say by itself what is wrong in what it is given. If the SDK did, it would stop at the shape and the
 * rules would never see the rest. A schema for this has nothing that is compulsory: see `described`.
 *
 * `null` is the same as nothing, as many AIs write it, unless `nullRemoves`: then each field says whether it takes it.
 */
export function readable<Schema extends z.ZodObject>(
  schema: Schema,
  { nullRemoves = false } = {},
): StandardSchemaWithJSON<z.input<Schema>, Read<z.output<Schema>>> {
  const { jsonSchema, vendor } = schema['~standard'];
  const validate = (given: unknown) => ({ value: read(schema, nullRemoves ? structuredClone(given) : withoutNulls(given)) });
  return { '~standard': { version: 1, vendor, jsonSchema, validate } };
}

/** An object that tells the AI which fields it needs, but does not refuse it without them: that is for the rules. */
export const described = <Fields extends z.ZodRawShape>(needed: (keyof Fields & string)[], fields: Fields) =>
  z.strictObject(fields).meta({ required: needed });

/** `kept` is a copy, and loses what has another shape. */
function read<Schema extends z.ZodObject>(schema: Schema, kept: unknown): Read<z.output<Schema>> {
  const first = schema.safeParse(kept);
  if (first.success) return { written: first.data, misshapen: [] };

  const misshapen = first.error.issues.flatMap((issue) => {
    const path = issue.path.map(String);
    if (issue.code !== 'unrecognized_keys') return [{ path, ...(at(kept, path) === null ? cannotBeRemoved : whatIsWrong(issue)) }];
    return issue.keys.map((key) => ({ path: [...path, key], code: 'unknown_field', what_to_do: 'Leave it out: the tool has no such field.' }));
  });
  for (const { path } of misshapen) remove(kept, path);
  return {
    written: schema.parse(kept),
    misshapen: misshapen.map(({ path, code, what_to_do }) => ({ code, field: path.join('.'), what_to_do })),
  };
}

const cannotBeRemoved = { code: 'cannot_be_removed', what_to_do: 'It can be changed, but not removed. Leave it out to keep it as it is.' };

function whatIsWrong(issue: z.core.$ZodIssue): Omit<ToolProblem, 'field'> {
  if (issue.code === 'invalid_value') {
    const field = issue.path.findLast((key) => typeof key === 'string');
    return { code: `not_a_${field}`, what_to_do: `Send one of: ${issue.values.join(', ')}.` };
  }
  if (issue.code === 'too_big') {
    return { code: 'out_of_range', what_to_do: issue.origin === 'string' ? `Shorten it to ${issue.maximum} characters at most.` : `Send ${issue.maximum} or less.` };
  }
  if (issue.code === 'too_small') {
    return { code: 'out_of_range', what_to_do: issue.origin === 'array' ? 'Send at least one, or leave it out.' : `Send ${issue.minimum} or more.` };
  }
  // A check of the tool, which says both.
  if (issue.code === 'custom' && issue.params) return { code: String(issue.params.code), what_to_do: issue.message };
  const expected = issue.code === 'invalid_type' ? issue.expected : '';
  return { code: 'wrong_type', what_to_do: shapes[expected] ?? 'Send it as the tool describes.' };
}

const shapes: Record<string, string> = {
  string: 'Send it as text, in quotes.',
  number: 'Send it as a whole number, without quotes.',
  int: 'Send it as a whole number, without quotes.',
  array: 'Send it as a list.',
  boolean: 'Send true or false, without quotes.',
  object: 'Send it as an object with the fields that the tool describes.',
};

const at = (from: unknown, path: string[]): unknown => path.reduce((inside, key) => (isObject(inside) ? inside[key] : undefined), from);

/** A copy where `null` is the same as nothing. */
function withoutNulls(given: unknown): unknown {
  if (!isObject(given)) return given;
  return Object.fromEntries(Object.entries(given).flatMap(([key, value]) => (value === null ? [] : [[key, withoutNulls(value)]])));
}

/** From a list it takes all of it away: the rest would be another thing than what was asked. */
function remove(from: unknown, [key, ...rest]: string[]): void {
  if (!isObject(from) || key === undefined) return;
  if (rest.length > 0 && isObject(from[key])) remove(from[key], rest);
  else delete from[key];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
