import { builtinEnvironments } from 'vitest/runtime';

/**
 * A page (happy-dom) for a test that runs a part of the real server beside the screens. Vitest's own
 * happy-dom environment loads everything as a browser would, and there the server's database can't be.
 * Import it before anything that needs the page.
 */
await builtinEnvironments['happy-dom'].setup(globalThis, {});
