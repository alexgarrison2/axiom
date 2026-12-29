'use client';

import * as React from 'react';
import { appBarEnd, holdPage, prefersReducedMotion } from '@/lib/scroll';

const MS = 220;

/**
 * What a heading opens, right under that heading. It folds open and shut so the
 * eye can follow, and only what is below the heading moves: the heading stays
 * under the finger. When it is shut from further down, with some of it scrolled
 * away behind a pinned heading or the heading itself out of sight, the page
 * goes back to the heading in the same frame.
 */
export function Fold({ id, open, children }: { id?: string; open: boolean; children: React.ReactNode }) {
    const ref = React.useRef<HTMLDivElement>(null);
    const was = React.useRef(open);
    const halfway = React.useRef<number | null>(null);
    const [shown, setShown] = React.useState(open);
    if (open && !shown) setShown(true);

    React.useLayoutEffect(() => {
        const el = ref.current;
        const above = el?.previousElementSibling;
        if (!el || !above || was.current === open) return;
        was.current = open;
        const release = holdPage();
        // Shut, it was left at no height.
        el.removeAttribute('style');

        const heading = above.getBoundingClientRect();
        const { top, bottom } = el.getBoundingClientRect();
        const bar = appBarEnd();
        const start = heading.top < bar - 1 ? bar + 12 + heading.height : heading.bottom;
        // Only the part on screen moves; the rest comes and goes out of sight.
        const seen = Math.max(0, Math.min(bottom, window.innerHeight) - Math.max(top, start));
        const [from, to] = open ? [halfway.current ?? 0, seen] : [Math.min(halfway.current ?? seen, seen), 0];
        halfway.current = null;

        el.style.overflow = 'hidden';
        if (!open) {
            el.style.height = `${from}px`;
            el.scrollTop = start - top;
            window.scrollBy({ top: top - start, behavior: 'instant' });
        }
        const move = el.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: prefersReducedMotion() ? 0 : MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        if (!open) el.style.height = '0';
        move.onfinish = () => {
            if (open) el.removeAttribute('style');
            else setShown(false);
            release();
        };
        return () => {
            if (move.playState === 'finished') return;
            // Tapped again before it was done: the next move carries on from here.
            halfway.current = el.offsetHeight;
            move.cancel();
            release();
        };
    }, [open]);

    return (
        <div ref={ref} id={id} hidden={!shown} inert={!open}>
            {shown ? children : null}
        </div>
    );
}
