/**
 * Screen history for App.tsx. The visible screen is the last entry; Home is
 * always the root. Pure so it can be unit-tested without rendering.
 */

export const HOME = 'home';

/** Open `target`. Home resets the history; re-opening the top screen is a no-op. */
export function pushScreen<S extends string>(stack: readonly S[], target: S): S[] {
  if (target === HOME) return [target];
  if (stack[stack.length - 1] === target) return stack as S[];
  return [...stack, target];
}

/** Go back one level, never below Home. */
export function popScreen<S extends string>(stack: readonly S[]): S[] {
  if (stack.length <= 1) return [HOME as S];
  return stack.slice(0, -1);
}
