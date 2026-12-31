import { expect, it } from 'vitest';
import type { TvBroadcast } from '@/types/prediction';
import { tvBadges } from '../networks';

const on = (network: string, team: string | null = null): TvBroadcast => ({ network, market: team ? 'H' : 'N', team, country: 'US' });

it('gives each network its name and logo, and shows one brand once', () => {
    expect(tvBadges([on('SNP'), on('SN1')])).toMatchObject([{ network: 'SNP', label: 'Sportsnet Pacific', logo: { src: '/logos/networks/SN.svg' } }]);
    expect(tvBadges([on('FanDuel SN Detroit', 'DET')])[0].logo?.src).toBe('/logos/networks/FDSN.svg');
    expect(tvBadges([on('OILERS+', 'EDM')])[0].logo).toMatchObject({ src: '/logos/EDM.svg', crest: true, width: 16, height: 16 });
    const [plain] = tvBadges([on('WXYZ', 'BOS')]);
    expect(plain).toMatchObject({ label: 'WXYZ', team: 'BOS' });
    expect(plain.logo).toBeUndefined();
});
