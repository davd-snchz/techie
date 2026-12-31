import { fadedOn } from '@/rules/contrast';
import source from '@brand/tokens.json';

type Token = { path: string[]; type: string | undefined; value: unknown };

const tokens = readTokens(source, []);

/**
 * Every token of `brand/tokens.json` as CSS variables, named after its path: `space.4` is `--space-4`.
 *
 * A role has the same name by day and at night, `--role-text`, and takes its value from the nearest
 * `data-surface`. The plain colours are left out: a style asks for a role, never for a colour.
 *
 * What steps back while something else is selected has its own, worked out over `softer`, because it can be pointed at.
 * On the background it stands out a little more:
 * `--role-faded-shape-…` and `--role-faded-words-…`, for `text`, `text-muted` and `urgent`.
 */
export const tokensCss = [
  rule(':root', tokens.filter(({ path }) => path[0] !== 'color' && path[0] !== 'role')),
  surface('day', 'light'),
  surface('night', 'dark'),
].join('\n');

function surface(name: string, colorScheme: string) {
  const roles = tokens
    .filter(({ path }) => path[0] === 'role' && path[1] === name)
    .map((token) => ({ ...token, path: ['role', ...token.path.slice(2)] }));
  const colour = (role: string) => String(roles.find(({ path }) => path[1] === role)!.value);
  const faded = fadedOn(colour('softer'), { text: colour('text'), 'text-muted': colour('text-muted'), urgent: colour('urgent') });
  const fadedRoles = Object.entries(faded).flatMap(([kind, colours]) =>
    Object.entries(colours).map(([role, value]) => ({ path: ['role', 'faded', kind, role], type: 'color', value })),
  );
  return rule(`[data-surface="${name}"]`, [...roles, ...fadedRoles], `color-scheme:${colorScheme};`);
}

function rule(selector: string, content: Token[], extra = '') {
  return `${selector}{${extra}${content.map((token) => `--${token.path.join('-')}:${css(token)};`).join('')}}`;
}

function css({ type, value }: Token): string {
  if (!Array.isArray(value)) return String(value);
  if (type === 'cubicBezier') return `cubic-bezier(${value.join(',')})`;
  return value.map((family) => (/\s/.test(family) ? `"${family}"` : family)).join(',');
}

/** A group can give its `$type` to everything inside it. */
function readTokens(node: object, path: string[], inheritedType?: string): Token[] {
  const type = '$type' in node ? String(node.$type) : inheritedType;
  if ('$value' in node) return [{ path, type, value: resolve(node.$value) }];
  return Object.entries(node)
    .filter(([key]) => !key.startsWith('$'))
    .flatMap(([key, child]) => readTokens(child, [...path, key], type));
}

/** Follows an alias such as `{color.ink}` to its value. */
function resolve(value: unknown): unknown {
  const alias = typeof value === 'string' && /^\{(.+)\}$/.exec(value)?.[1];
  if (!alias) return value;

  const target = alias.split('.').reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], source);
  if (!target || typeof target !== 'object' || !('$value' in target)) throw new Error(`Unknown token: ${value}`);
  return resolve(target.$value);
}
