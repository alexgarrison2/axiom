/** A Preview section's heading, with what qualifies its numbers on the right. */
export function Heading({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
    return (
        <div className="flex items-baseline justify-between gap-3 border-b border-line pb-1">
            <h3 className="label text-fg-2">{children}</h3>
            {aside ? <span className="min-w-0 truncate text-right text-micro text-fg-3">{aside}</span> : null}
        </div>
    );
}

export default Heading;
