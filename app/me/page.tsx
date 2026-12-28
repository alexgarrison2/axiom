import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { PageHeading } from '@/components/ui/page-heading';
import { SESSION_COOKIE, pinIsNumeric, sessionValid } from '@/lib/bets/auth';
import { LoginForm, LogoutButton } from './LoginForm';

/** The owner's login: it puts the bet tracker on the home page's cards. Linked from the phone's More sheet only, and not indexed. */
export const metadata: Metadata = { title: 'Log in', robots: { index: false, follow: false } };

export default async function MePage() {
    const owner = sessionValid((await cookies()).get(SESSION_COOKIE)?.value);
    return (
        <main className="page flex flex-col gap-4 pt-4 md:pb-12 md:pt-7">
            <PageHeading title={owner ? 'Logged in' : 'Log in'} />
            {owner ? (
                <div>
                    <LogoutButton />
                </div>
            ) : (
                <LoginForm numeric={pinIsNumeric()} />
            )}
        </main>
    );
}
