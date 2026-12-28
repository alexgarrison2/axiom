'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function LoginForm({ numeric }: { numeric: boolean }) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const pin = new FormData(e.currentTarget).get('pin');
        try {
            const res = await fetch('/api/bets/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) });
            if (res.ok) return router.push('/');
            setError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Login failed');
        } catch {
            setError('No connection');
        }
        setBusy(false);
    };

    return (
        <form onSubmit={submit} className="panel flex max-w-sm flex-col gap-3 p-4">
            <label htmlFor="pin" className="label">
                PIN
            </label>
            <Input id="pin" name="pin" type="password" inputMode={numeric ? 'numeric' : undefined} autoComplete="current-password" required aria-describedby={error ? 'login-error' : undefined} />
            {error ? (
                <p id="login-error" role="alert" className="text-caption text-neg">
                    {error}
                </p>
            ) : null}
            <Button type="submit" disabled={busy}>
                Log in
            </Button>
        </form>
    );
}

export function LogoutButton() {
    const router = useRouter();
    return (
        <Button
            variant="outline"
            onClick={async () => {
                await fetch('/api/bets/session', { method: 'DELETE' });
                router.refresh();
            }}
        >
            Log out
        </Button>
    );
}
