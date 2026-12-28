'use client';

import { GLOSSARY, GLOSSARY_TERMS } from '@/lib/glossary';

/**
 * Every term of lib/glossary. A client component so the page's React payload does not repeat
 * 60 definitions that are already in the markup: it took the HTML over its 60 KB gzip budget.
 */
export function GlossaryList() {
    return (
        <dl className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {GLOSSARY_TERMS.map(key => {
                const e = GLOSSARY[key] as { label: string; title: string; short: string; detail?: string; anchors?: string[] };
                return (
                    <div
                        key={key}
                        id={`term-${key}`}
                        className="scroll-mt-[calc(var(--appbar-h)+16px)] border-t border-line/60 py-2 max-lg:scroll-mt-0 target:pl-2 target:shadow-[inset_2px_0_0_var(--brand)] has-[:target]:pl-2 has-[:target]:shadow-[inset_2px_0_0_var(--brand)]"
                    >
                        <dt className="flex items-baseline justify-between gap-3">
                            {e.anchors?.map(a => (
                                // Out of the flow so justify-between pairs the label with its title (in flow it centred the label).
                                <span key={a} id={`term-${a}`} aria-hidden="true" className="absolute w-0 scroll-mt-[calc(var(--appbar-h)+24px)] max-lg:scroll-mt-2" />
                            ))}
                            <span className="font-display text-body font-semibold text-fg-1 max-lg:shrink-0">{e.label}</span>
                            {e.title !== e.label ? <span className="text-right text-micro uppercase tracking-[0.1em] text-fg-3">{e.title}</span> : null}
                        </dt>
                        <dd className="mt-0.5 text-caption text-fg-2 max-md:text-body-sm max-md:leading-5">
                            {e.short}
                            {e.detail ? <span className="mt-0.5 block text-fg-3">{e.detail}</span> : null}
                        </dd>
                    </div>
                );
            })}
        </dl>
    );
}
