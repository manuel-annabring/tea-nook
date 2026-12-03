/**
 * iOS Safari zooms a page on a pinch through its own gesture events, whatever the viewport meta says. `touch-action:
 * none` (src/index.css) is the standard way to stop it; cancelling these events covers Safari versions that still send
 * them. Pointer events, which the orbit camera pinches with, are not affected. Other browsers never fire them.
 */
export function preventPageZoom(target: Document): void {
  const cancel = (e: Event) => e.preventDefault()
  for (const type of ['gesturestart', 'gesturechange']) target.addEventListener(type, cancel, { passive: false })
}
