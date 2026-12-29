/**
 * Reduced-motion-aware scrolling. An explicit `behavior: 'smooth'` in JS
 * overrides the CSS `scroll-behavior: auto` that globals.css sets under
 * prefers-reduced-motion, so JS scrolls go through here instead.
 */
export function prefersReducedMotion(): boolean {
    try {
        return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    } catch {
        return false;
    }
}

/** 'smooth' unless the viewer asked for reduced motion. */
export function scrollBehavior(): ScrollBehavior {
    return prefersReducedMotion() ? 'auto' : 'smooth';
}

/** Where the app bar ends on screen, in px (`--appbar-end`, read off the scroll padding: 12px more). */
export const appBarEnd = (): number => (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 64) - 12;

/** The app bar and the tab bar as an IntersectionObserver margin: what is behind them is not on screen. */
export function clearOfBars(): string {
    const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
    return `-${parseFloat(scrollPaddingTop) || 0}px 0px -${parseFloat(scrollPaddingBottom) || 0}px`;
}

let holding = 0;
/**
 * Chrome shifts the page by itself when something above the reader changes size
 * (Safari does not). While we place the page ourselves it must stay out of it:
 * call the result once the change is on screen.
 */
export function holdPage(): () => void {
    const { style } = document.documentElement;
    holding++;
    style.overflowAnchor = 'none';
    return () => {
        if (!--holding) style.overflowAnchor = '';
    };
}

/** Element.scrollIntoView with smooth motion only when allowed. */
export function scrollIntoViewSafe(el: Element | null | undefined, opts: Omit<ScrollIntoViewOptions, 'behavior'> = {}): void {
    el?.scrollIntoView({ ...opts, behavior: scrollBehavior() });
}
