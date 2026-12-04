import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

/**
 * Switches tabs from the bottom nav without a slide animation.
 *
 * From a screen pushed over the tabs, `goToTab` briefly turns stack animations off
 * (`animationsOff`), dismisses the pushed screens and switches tab, then turns them back on.
 */
export function useInstantTabSwitch() {
  const pathname = usePathname();
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);

  const goToTab = (href: string) => {
    if (router.canDismiss()) setJumpTarget(href);
    else router.replace(href as Href);
  };

  // Runs after the render that turned animations off has been committed, so the pop is instant.
  useEffect(() => {
    if (!jumpTarget) return;
    router.dismissAll();
    router.replace(jumpTarget as Href);
    // Safety net so animations can't stay disabled if the navigation never lands.
    const timeout = setTimeout(() => setJumpTarget(null), 1000);
    return () => clearTimeout(timeout);
  }, [jumpTarget]);

  // Once the tab is showing, turn animations back on (next frame, after the pop is committed).
  useEffect(() => {
    if (!jumpTarget || pathname !== jumpTarget) return;
    const frame = requestAnimationFrame(() => setJumpTarget(null));
    return () => cancelAnimationFrame(frame);
  }, [pathname, jumpTarget]);

  return { animationsOff: jumpTarget !== null, goToTab };
}
