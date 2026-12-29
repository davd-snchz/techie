import { registerHooks } from 'node:module';

/**
 * Lets Node read the files of Techie as they are. In the app Next.js finds `@/clock` and `./steps`, but Node alone
 * wants the whole path and its extension.
 */
const src = new URL('../', import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    if (!context.parentURL?.startsWith(src) || !/^(@|\.\.?)\//.test(specifier)) return next(specifier, context);
    const { href } = new URL(specifier.replace(/^@\//, src), context.parentURL);
    return next(/\.\w+$/.test(href) ? href : `${href}.ts`, context);
  },
});
