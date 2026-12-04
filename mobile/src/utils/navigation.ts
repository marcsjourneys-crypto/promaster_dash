/**
 * Screen history for App.tsx. The visible screen is the last entry; Home is
 * always the root. Pure so it can be unit-tested without rendering.
 */

export const HOME = 'home';

/** Every screen App.tsx can show. Shared so callers can't name one that doesn't exist. */
export type Screen =
  | typeof HOME | 'dashboard' | 'trips' | 'ble' | 'settings' | 'alerts' | 'debug'
  | 'maintenance' | 'codes' | 'shops' | 'videos';

/** Open `target`. Home resets the history; re-opening the top screen is a no-op. */
export function pushScreen<S extends string>(stack: readonly S[], target: S): S[] {
  if (target === HOME) return [target];
  if (stack[stack.length - 1] === target) return stack as S[];
  return [...stack, target];
}

/**
 * Go back one level, never below Home. The return type includes Home, so a
 * caller whose screen type lacks it gets a type error rather than an unknown screen.
 */
export function popScreen<S extends string>(stack: readonly S[]): (S | typeof HOME)[] {
  if (stack.length <= 1) return [HOME];
  return stack.slice(0, -1);
}
