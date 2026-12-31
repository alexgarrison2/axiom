# Logo sources

Logos used as small visual aids next to team and league names on the player page career tables (`lib/players/logos.ts`, `lib/players/logo-registry.json`). All files are trademarks of their owners. Rasters were trimmed, fitted to 72 px and re-encoded as WebP; dark-on-transparent marks were given a light ink for the dark theme. SVGs were run through SVGO with a tight viewBox.

- NHL: era crests from the NHL standings feed (`api-web.nhle.com/v1/standings/{date}` -> `teamLogo`), dark-background variants from `assets.nhle.com`. Current crests are the existing `/logos/{TRI}.svg`.
- AHL, OHL, WHL, QMJHL, USHL, ECHL, BCHL: per-season team logos from the HockeyTech/LeagueStat feeds those leagues publish (`lscluster.hockeytech.com`, `assets.leaguestat.com`).
- Special-jersey nights (game cards, not career tables): see [nights](#nights).
- NCAA: ESPN team logo CDN (`a.espncdn.com/i/teamlogos/ncaa/500-dark/`).
- Flags: [flag-icons](https://github.com/lipis/flag-icons) 7.2.3 (MIT).
- Leagues, European clubs, junior A, prep schools: the logo in each club's or league's Wikipedia infobox (English, Russian or Finnish Wikipedia / Wikimedia Commons).

## flags

| File | Source | Note |
|---|---|---|
| `flags/at.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/at.svg | flag-icons (MIT) |
| `flags/au.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/au.svg | flag-icons (MIT) |
| `flags/by.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/by.svg | flag-icons (MIT) |
| `flags/ca.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/ca.svg | flag-icons (MIT) |
| `flags/ch.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/ch.svg | flag-icons (MIT) |
| `flags/cn.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/cn.svg | flag-icons (MIT) |
| `flags/cz.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/cz.svg | flag-icons (MIT) |
| `flags/de.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/de.svg | flag-icons (MIT) |
| `flags/dk.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/dk.svg | flag-icons (MIT) |
| `flags/ee.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/ee.svg | flag-icons (MIT) |
| `flags/fi.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/fi.svg | flag-icons (MIT) |
| `flags/fr.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/fr.svg | flag-icons (MIT) |
| `flags/gb.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/gb.svg | flag-icons (MIT) |
| `flags/hr.webp` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/hr.svg | flag-icons (MIT) |
| `flags/hu.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/hu.svg | flag-icons (MIT) |
| `flags/it.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/it.svg | flag-icons (MIT) |
| `flags/jp.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/jp.svg | flag-icons (MIT) |
| `flags/kr.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/kr.svg | flag-icons (MIT) |
| `flags/kz.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/kz.svg | flag-icons (MIT) |
| `flags/lt.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/lt.svg | flag-icons (MIT) |
| `flags/lv.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/lv.svg | flag-icons (MIT) |
| `flags/nl.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/nl.svg | flag-icons (MIT) |
| `flags/no.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/no.svg | flag-icons (MIT) |
| `flags/pl.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/pl.svg | flag-icons (MIT) |
| `flags/ro.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/ro.svg | flag-icons (MIT) |
| `flags/ru.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/ru.svg | flag-icons (MIT) |
| `flags/se.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/se.svg | flag-icons (MIT) |
| `flags/si.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/si.svg | flag-icons (MIT) |
| `flags/sk.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/sk.svg | flag-icons (MIT) |
| `flags/ua.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/ua.svg | flag-icons (MIT) |
| `flags/us.svg` | https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/us.svg | flag-icons (MIT) |

## leagues

| File | Source | Note |
|---|---|---|
| `leagues/ahl.webp` | https://en.wikipedia.org/wiki/File:AmericanHockeyLeaguelogo.svg | Wikipedia/Wikimedia File:AmericanHockeyLeaguelogo.svg |
| `leagues/ajhl.webp` | https://en.wikipedia.org/wiki/File:AJHL_Logo.svg | Wikipedia/Wikimedia File:AJHL Logo.svg |
| `leagues/allsvenskan.webp` | https://en.wikipedia.org/wiki/File:HockeyAllsvenskan_logo.svg | Wikipedia/Wikimedia File:HockeyAllsvenskan logo.svg |
| `leagues/alps-hl.webp` | https://en.wikipedia.org/wiki/File:Alps_Hockey_League_logo.png | Wikipedia/Wikimedia File:Alps Hockey League logo.png |
| `leagues/bchl.webp` | https://en.wikipedia.org/wiki/File:BCHL_Logo.svg | Wikipedia/Wikimedia File:BCHL Logo.svg |
| `leagues/belarus-extraleague.webp` | https://en.wikipedia.org/wiki/File:BLRextraleague-logo.png | Wikipedia/Wikimedia File:BLRextraleague-logo.png |
| `leagues/ccha.webp` | https://en.wikipedia.org/wiki/File:Central_Collegiate_Hockey_Association_logo.svg | Wikipedia/Wikimedia File:Central Collegiate Hockey Association logo.svg |
| `leagues/cchl.webp` | https://en.wikipedia.org/wiki/File:CCHL_Logo.svg | Wikipedia/Wikimedia File:CCHL Logo.svg |
| `leagues/champions-hl.webp` | https://commons.wikimedia.org/wiki/File:Champions_Hockey_League_logo_(2).svg | Wikipedia/Wikimedia File:Champions Hockey League logo (2).svg |
| `leagues/chl.webp` | https://en.wikipedia.org/wiki/File:Canadian_Hockey_League_Logo.svg | Wikipedia/Wikimedia File:Canadian Hockey League Logo.svg |
| `leagues/czech-extraliga.webp` | https://en.wikipedia.org/wiki/File:Czech_Extraliga_logo.png | Wikipedia/Wikimedia File:Czech Extraliga logo.png |
| `leagues/czech-federation.webp` | https://en.wikipedia.org/wiki/File:Czech_Ice_Hockey_Association_logo.svg | Wikipedia/Wikimedia File:Czech Ice Hockey Association logo.svg |
| `leagues/deb.webp` | https://commons.wikimedia.org/wiki/File:Deutscher_Eishockey_Bund_Logo.svg | Wikipedia/Wikimedia File:Deutscher Eishockey Bund Logo.svg |
| `leagues/del.webp` | https://commons.wikimedia.org/wiki/File:PENNY_DEL_Logo.svg | Wikipedia/Wikimedia File:PENNY DEL Logo.svg |
| `leagues/del2.webp` | https://en.wikipedia.org/wiki/File:Deutsche_Eishockey_Liga2.svg | Wikipedia/Wikimedia File:Deutsche Eishockey Liga2.svg |
| `leagues/ecac.webp` | https://commons.wikimedia.org/wiki/File:ECAC_hockey_conf_logo.svg | Wikipedia/Wikimedia File:ECAC hockey conf logo.svg |
| `leagues/echl.webp` | https://en.wikipedia.org/wiki/File:ECHL_logo.svg | Wikipedia/Wikimedia File:ECHL logo.svg |
| `leagues/eliteserien-nor.webp` | https://en.wikipedia.org/wiki/File:EliteHockey_Ligaen_logo.svg | Wikipedia/Wikimedia File:EliteHockey Ligaen logo.svg |
| `leagues/fin-federation.webp` | https://en.wikipedia.org/wiki/File:Suomen_J%C3%A4%C3%A4kiekkoliito_logo.svg | Wikipedia/Wikimedia File:Suomen Jääkiekkoliito logo.svg |
| `leagues/four-nations.webp` | https://en.wikipedia.org/wiki/File:4_Nations_Face-Off_Logo.png | Wikipedia/Wikimedia File:4 Nations Face-Off Logo.png |
| `leagues/gojhl.webp` | https://en.wikipedia.org/wiki/File:Greater_Ontario_Hockey_League_new_logo_for_2025-26_season.jpg | Wikipedia/Wikimedia File:Greater Ontario Hockey League new logo for 2025-26 season.jpg |
| `leagues/gthl.webp` | https://commons.wikimedia.org/wiki/File:GTHL_logo.svg | Wikipedia/Wikimedia File:GTHL logo.svg |
| `leagues/hockey-canada.webp` | https://en.wikipedia.org/wiki/File:Hockey_Canada.svg | Wikipedia/Wikimedia File:Hockey Canada.svg |
| `leagues/hockey-east.webp` | https://en.wikipedia.org/wiki/File:Hockey_East_Association_logo.svg | Wikipedia/Wikimedia File:Hockey East Association logo.svg |
| `leagues/hockeyettan.webp` | https://en.wikipedia.org/wiki/File:Hockeyettan_logo.svg | Wikipedia/Wikimedia File:Hockeyettan logo.svg |
| `leagues/ice-hl.webp` | https://en.wikipedia.org/wiki/File:ICE_Hockey_League_logo.png | Wikipedia/Wikimedia File:ICE Hockey League logo.png |
| `leagues/iihf.webp` | https://en.wikipedia.org/wiki/File:IIHF_logo_(2025).png | Wikipedia File:IIHF logo (2025).png, emblem cropped from the wordmark |
| `leagues/khl.webp` | https://en.wikipedia.org/wiki/File:KHL_logo_shield_2016.svg | Wikipedia/Wikimedia File:KHL logo shield 2016.svg |
| `leagues/latvia-league.webp` | https://en.wikipedia.org/wiki/File:Optibet_Hockey_League_logo.png | Wikipedia/Wikimedia File:Optibet Hockey League logo.png |
| `leagues/ligue-magnus.webp` | https://en.wikipedia.org/wiki/File:Ligue_Magnus_logo.png | Wikipedia/Wikimedia File:Ligue Magnus logo.png |
| `leagues/liiga.webp` | https://en.wikipedia.org/wiki/File:Liiga_logo.svg | Wikipedia/Wikimedia File:Liiga logo.svg |
| `leagues/mestis.webp` | https://en.wikipedia.org/wiki/File:Mestis_badge.png | Wikipedia/Wikimedia File:Mestis badge.png |
| `leagues/metal-ligaen.webp` | https://en.wikipedia.org/wiki/File:Metaligaen_logo.png | Wikipedia/Wikimedia File:Metaligaen logo.png |
| `leagues/mhl-maritime.webp` | https://en.wikipedia.org/wiki/File:Maritime_Junior_A_Hockey_League_Logo.svg | Wikipedia/Wikimedia File:Maritime Junior A Hockey League Logo.svg |
| `leagues/mhl.webp` | https://en.wikipedia.org/wiki/File:Junior_Hockey_League_(Russia)_logo.png | Wikipedia/Wikimedia File:Junior Hockey League (Russia) logo.png |
| `leagues/mjhl.webp` | https://en.wikipedia.org/wiki/File:Manitoba_Junior_Hockey_League_logo.svg | Wikipedia/Wikimedia File:Manitoba Junior Hockey League logo.svg |
| `leagues/nahl.webp` | https://commons.wikimedia.org/wiki/File:North_American_Hockey_League_Logo.svg | Wikipedia/Wikimedia File:North American Hockey League Logo.svg |
| `leagues/ncaa-big-ten.webp` | https://commons.wikimedia.org/wiki/File:Big_Ten_Conference_logo.svg | Wikipedia/Wikimedia File:Big Ten Conference logo.svg |
| `leagues/ncaa.webp` | https://commons.wikimedia.org/wiki/File:NCAA_logo.svg | Wikipedia/Wikimedia File:NCAA logo.svg |
| `leagues/nchc.webp` | https://en.wikipedia.org/wiki/File:National_Collegiate_Hockey_Conference_logo.svg | Wikipedia/Wikimedia File:National Collegiate Hockey Conference logo.svg |
| `leagues/nl.webp` | https://en.wikipedia.org/wiki/File:National_League.png | Wikipedia/Wikimedia File:National League.png |
| `leagues/nojhl.webp` | https://en.wikipedia.org/wiki/File:NOJHL_logo_2025.png | Wikipedia/Wikimedia File:NOJHL logo 2025.png |
| `leagues/ntdp.webp` | https://en.wikipedia.org/wiki/File:USA_Hockey_NTDP_logo.svg | Wikipedia/Wikimedia File:USA Hockey NTDP logo.svg |
| `leagues/ohl.webp` | https://commons.wikimedia.org/wiki/File:OHL_Logo.png | Wikipedia/Wikimedia File:OHL Logo.png |
| `leagues/ojhl.webp` | https://en.wikipedia.org/wiki/File:OJHL_Logo.svg | Wikipedia/Wikimedia File:OJHL Logo.svg |
| `leagues/olympics.webp` | https://commons.wikimedia.org/wiki/File:Olympic_rings_without_rims.svg | Wikipedia/Wikimedia File:Olympic rings without rims.svg |
| `leagues/qjhl.webp` | https://commons.wikimedia.org/wiki/File:Quebec_Junior_Hockey_League_logo.svg | Wikipedia/Wikimedia File:Quebec Junior Hockey League logo.svg |
| `leagues/qmjhl.webp` | https://en.wikipedia.org/wiki/File:Quebec_Major_Junior_Hockey_League.svg | Wikipedia/Wikimedia File:Quebec Major Junior Hockey League.svg |
| `leagues/quebec-peewee.webp` | https://en.wikipedia.org/wiki/File:Quebec_International_Pee-Wee_Hockey_Tournament_logo.png | Wikipedia/Wikimedia File:Quebec International Pee-Wee Hockey Tournament logo.png |
| `leagues/rus-federation.webp` | https://en.wikipedia.org/wiki/File:Hockeyrussia.PNG | Wikipedia/Wikimedia File:Hockeyrussia.PNG |
| `leagues/shl.webp` | https://commons.wikimedia.org/wiki/File:Swedish_Hockey_League_logo.svg | Wikipedia/Wikimedia File:Swedish Hockey League logo.svg |
| `leagues/sjhl.webp` | https://en.wikipedia.org/wiki/File:SJHL_Logo.svg | Wikipedia/Wikimedia File:SJHL Logo.svg |
| `leagues/slovak-extraliga.webp` | https://en.wikipedia.org/wiki/File:Slovak_Extraliga_logo.png | Wikipedia/Wikimedia File:Slovak Extraliga logo.png |
| `leagues/slovak-federation.webp` | https://en.wikipedia.org/wiki/File:Slovak_Ice_Hockey_Federation_logo.svg | Wikipedia/Wikimedia File:Slovak Ice Hockey Federation logo.svg |
| `leagues/swe-federation.webp` | https://en.wikipedia.org/wiki/File:Swedish_Ice_Hockey_Association_logo.svg | Wikipedia/Wikimedia File:Swedish Ice Hockey Association logo.svg |
| `leagues/swiss-federation.webp` | https://commons.wikimedia.org/wiki/File:Logo_Swiss_Ice_Hockey.svg | Wikipedia/Wikimedia File:Logo Swiss Ice Hockey.svg |
| `leagues/swiss-league.webp` | https://en.wikipedia.org/wiki/File:Swiss_League_logo.png | Wikipedia/Wikimedia File:Swiss League logo.png |
| `leagues/t1ehl.webp` | https://en.wikipedia.org/wiki/File:Tier_1_Elite_Hockey_League_logo.png | Wikipedia/Wikimedia File:Tier 1 Elite Hockey League logo.png |
| `leagues/usa-hockey.webp` | https://commons.wikimedia.org/wiki/File:USA_hockey_logo.svg | Wikipedia/Wikimedia File:USA hockey logo.svg |
| `leagues/ushl.webp` | https://en.wikipedia.org/wiki/File:United_States_Hockey_League_logo.svg | Wikipedia/Wikimedia File:United States Hockey League logo.svg |
| `leagues/usphl.webp` | https://en.wikipedia.org/wiki/File:United_States_Premier_Hockey_League.png | Wikipedia/Wikimedia File:United States Premier Hockey League.png |
| `leagues/usports.webp` | https://commons.wikimedia.org/wiki/File:U_Sports_Logo.svg | Wikipedia/Wikimedia File:U Sports Logo.svg |
| `leagues/vhl.webp` | https://en.wikipedia.org/wiki/File:Supreme_Hockey_League.svg | Wikipedia/Wikimedia File:Supreme Hockey League.svg |
| `leagues/wcha.webp` | https://en.wikipedia.org/wiki/File:Western_Collegiate_Hockey_Association_logo.svg | Wikipedia/Wikimedia File:Western Collegiate Hockey Association logo.svg |
| `leagues/whl.webp` | https://en.wikipedia.org/wiki/File:Western_Hockey_League.svg | Wikipedia/Wikimedia File:Western Hockey League.svg |
| `leagues/world-cup-2004.webp` | https://en.wikipedia.org/wiki/File:2004_World_Cup_of_Hockey_logo.svg | Wikipedia File:2004 World Cup of Hockey logo.svg |
| `leagues/world-cup-2016.webp` | https://en.wikipedia.org/wiki/File:World_Cup_of_Hockey_2016_logo.png | Wikipedia File:World Cup of Hockey 2016 logo.png |

## nhl

| File | Source | Note |
|---|---|---|
| `nhl/ANA_19961997-20052006.svg` | https://assets.nhle.com/logos/nhl/svg/ANA_19961997-20052006_dark.svg | NHL era logo, dark-background variant |
| `nhl/ANA_20062007-20122013.svg` | https://assets.nhle.com/logos/nhl/svg/ANA_20062007-20122013_dark.svg | NHL era logo, dark-background variant |
| `nhl/ANA_20132014-20232024.svg` | https://assets.nhle.com/logos/nhl/svg/ANA_20132014-20232024_dark.svg | NHL era logo, dark-background variant |
| `nhl/ARI_20142015-20202021.svg` | https://assets.nhle.com/logos/nhl/svg/ARI_20142015-20202021_dark.svg | NHL era logo, dark-background variant |
| `nhl/ARI_20202021-20232024.svg` | https://assets.nhle.com/logos/nhl/svg/ARI_20202021-20232024_dark.svg | NHL era logo, dark-background variant |
| `nhl/ATL_19992000-20102011.svg` | https://assets.nhle.com/logos/nhl/svg/ATL_19992000-20102011_dark.svg | NHL era logo, dark-background variant |
| `nhl/BOS_19951996-20062007.svg` | https://assets.nhle.com/logos/nhl/svg/BOS_19951996-20062007_dark.svg | NHL era logo, dark-background variant |
| `nhl/BOS_20072008.svg` | https://assets.nhle.com/logos/nhl/svg/BOS_20072008_dark.svg | NHL era logo, dark-background variant |
| `nhl/BOS_20082009-20222023.svg` | https://assets.nhle.com/logos/nhl/svg/BOS_20082009-20222023_dark.svg | NHL era logo, dark-background variant |
| `nhl/BOS_20232024.svg` | https://assets.nhle.com/logos/nhl/svg/BOS_20232024_dark.svg | NHL era logo, dark-background variant |
| `nhl/BUF_19992000-20052006.webp` | https://assets.nhle.com/logos/nhl/svg/BUF_19992000-20052006_dark.svg | NHL era logo, dark-background variant |
| `nhl/BUF_20062007-20092010.svg` | https://assets.nhle.com/logos/nhl/svg/BUF_20062007-20092010_dark.svg | NHL era logo, dark-background variant |
| `nhl/BUF_20102011-20192020.svg` | https://assets.nhle.com/logos/nhl/svg/BUF_20102011-20192020_dark.svg | NHL era logo, dark-background variant |
| `nhl/CAR_19992000-20122013.svg` | https://assets.nhle.com/logos/nhl/svg/CAR_19992000-20122013_dark.svg | NHL era logo, dark-background variant |
| `nhl/CBJ_20002001-20062007.svg` | https://assets.nhle.com/logos/nhl/svg/CBJ_20002001-20062007_dark.svg | NHL era logo, dark-background variant |
| `nhl/CGY_19941995-20192020.svg` | https://assets.nhle.com/logos/nhl/svg/CGY_19941995-20192020_dark.svg | NHL era logo, dark-background variant |
| `nhl/CHI_19981999-20242025.svg` | https://assets.nhle.com/logos/nhl/svg/CHI_19981999-20242025_dark.svg | NHL era logo, dark-background variant |
| `nhl/DAL_19941995-20122013.svg` | https://assets.nhle.com/logos/nhl/svg/DAL_19941995-20122013_dark.svg | NHL era logo, dark-background variant |
| `nhl/DAL_20122013-20202021.svg` | https://assets.nhle.com/logos/nhl/svg/DAL_20122013-20202021_dark.svg | NHL era logo, dark-background variant |
| `nhl/EDM_19971998-20102011.svg` | https://assets.nhle.com/logos/nhl/svg/EDM_19971998-20102011_dark.svg | NHL era logo, dark-background variant |
| `nhl/EDM_20112012-20162017.svg` | https://assets.nhle.com/logos/nhl/svg/EDM_20112012-20162017_dark.svg | NHL era logo, dark-background variant |
| `nhl/EDM_20172018-20212022.svg` | https://assets.nhle.com/logos/nhl/svg/EDM_20172018-20212022_dark.svg | NHL era logo, dark-background variant |
| `nhl/FLA_19992000-20152016.webp` | https://assets.nhle.com/logos/nhl/svg/FLA_19992000-20152016_dark.svg | NHL era logo, dark-background variant |
| `nhl/LAK_19981999-20012002.svg` | https://assets.nhle.com/logos/nhl/svg/LAK_19981999-20012002_dark.svg | NHL era logo, dark-background variant |
| `nhl/LAK_20022003-20092010.svg` | https://assets.nhle.com/logos/nhl/svg/LAK_20022003-20092010_dark.svg | NHL era logo, dark-background variant |
| `nhl/LAK_20102011.svg` | https://assets.nhle.com/logos/nhl/svg/LAK_20102011_dark.svg | NHL era logo, dark-background variant |
| `nhl/LAK_20112012-20182019.svg` | https://assets.nhle.com/logos/nhl/svg/LAK_20112012-20182019_dark.svg | NHL era logo, dark-background variant |
| `nhl/LAK_20192020-20232024.svg` | https://assets.nhle.com/logos/nhl/svg/LAK_20192020-20232024_dark.svg | NHL era logo, dark-background variant |
| `nhl/MIN_20002001-20122013.svg` | https://assets.nhle.com/logos/nhl/svg/MIN_20002001-20122013_dark.svg | NHL era logo, dark-background variant |
| `nhl/NSH_19981999-20102011.svg` | https://assets.nhle.com/logos/nhl/svg/NSH_19981999-20102011_dark.svg | NHL era logo, dark-background variant |
| `nhl/NYI_19971998-20092010.svg` | https://assets.nhle.com/logos/nhl/svg/NYI_19971998-20092010_dark.svg | NHL era logo, dark-background variant |
| `nhl/NYI_20102011-20162017.svg` | https://assets.nhle.com/logos/nhl/svg/NYI_20102011-20162017_dark.svg | NHL era logo, dark-background variant |
| `nhl/OTT_19971998-20062007.svg` | https://assets.nhle.com/logos/nhl/svg/OTT_19971998-20062007_dark.svg | NHL era logo, dark-background variant |
| `nhl/OTT_20072008-20192020.svg` | https://assets.nhle.com/logos/nhl/svg/OTT_20072008-20192020_dark.svg | NHL era logo, dark-background variant |
| `nhl/PHI_19992000-20222023.svg` | https://assets.nhle.com/logos/nhl/svg/PHI_19992000-20222023_dark.svg | NHL era logo, dark-background variant |
| `nhl/PHX_19992000.svg` | https://assets.nhle.com/logos/nhl/svg/PHX_19992000_dark.svg | NHL era logo, dark-background variant |
| `nhl/PHX_20002001-20022003.svg` | https://assets.nhle.com/logos/nhl/svg/PHX_20002001-20022003_dark.svg | NHL era logo, dark-background variant |
| `nhl/PHX_20032004-20132014.svg` | https://assets.nhle.com/logos/nhl/svg/PHX_20032004-20132014_dark.svg | NHL era logo, dark-background variant |
| `nhl/PIT_19992000-20012002.svg` | https://assets.nhle.com/logos/nhl/svg/PIT_19992000-20012002_dark.svg | NHL era logo, dark-background variant |
| `nhl/PIT_20022003-20052006.svg` | https://assets.nhle.com/logos/nhl/svg/PIT_20022003-20052006_dark.svg | NHL era logo, dark-background variant |
| `nhl/PIT_20062007-20152016.svg` | https://assets.nhle.com/logos/nhl/svg/PIT_20062007-20152016_dark.svg | NHL era logo, dark-background variant |
| `nhl/SJS_19981999-20062007.svg` | https://assets.nhle.com/logos/nhl/svg/SJS_19981999-20062007_dark.svg | NHL era logo, dark-background variant |
| `nhl/SJS_20072008.svg` | https://assets.nhle.com/logos/nhl/svg/SJS_20072008_dark.svg | NHL era logo, dark-background variant |
| `nhl/SJS_20082009-20232024.svg` | https://assets.nhle.com/logos/nhl/svg/SJS_20082009-20232024_dark.svg | NHL era logo, dark-background variant |
| `nhl/STL_19992000.svg` | https://assets.nhle.com/logos/nhl/svg/STL_19992000_dark.svg | NHL era logo, dark-background variant |
| `nhl/STL_20002001-20072008.svg` | https://assets.nhle.com/logos/nhl/svg/STL_20002001-20072008_dark.svg | NHL era logo, dark-background variant |
| `nhl/STL_20082009-20242025.svg` | https://assets.nhle.com/logos/nhl/svg/STL_20082009-20242025_dark.svg | NHL era logo, dark-background variant |
| `nhl/TBL_19921993-20002001.webp` | https://assets.nhle.com/logos/nhl/svg/TBL_19921993-20002001_dark.svg | NHL era logo, dark-background variant |
| `nhl/TBL_20012002-20062007.webp` | https://assets.nhle.com/logos/nhl/svg/TBL_20012002-20062007_dark.svg | NHL era logo, dark-background variant |
| `nhl/TBL_20072008-20102011.svg` | https://assets.nhle.com/logos/nhl/svg/TBL_20072008-20102011_dark.svg | NHL era logo, dark-background variant |
| `nhl/TOR_19871988-20152016.svg` | https://assets.nhle.com/logos/nhl/svg/TOR_19871988-20152016_dark.svg | NHL era logo, dark-background variant |
| `nhl/UTA_20242025-20242025.svg` | https://assets.nhle.com/logos/nhl/svg/UTA_20242025-20242025_dark.svg | NHL era logo, dark-background variant |
| `nhl/VAN_19971998-20062007.svg` | https://assets.nhle.com/logos/nhl/svg/VAN_19971998-20062007_dark.svg | NHL era logo, dark-background variant |
| `nhl/VAN_20072008-20182019.svg` | https://assets.nhle.com/logos/nhl/svg/VAN_20072008-20182019_dark.svg | NHL era logo, dark-background variant |
| `nhl/WSH_19951996-20062007.svg` | https://assets.nhle.com/logos/nhl/svg/WSH_19951996-20062007_dark.svg | NHL era logo, dark-background variant |

## nights

Crests for special-jersey nights, shown on the home page's game cards on the dates in `lib/matchup/jersey-nights.json`. Lifted off their flat background, trimmed, fitted to 264 px (the largest card crest at 3x) and encoded as WebP.

Dates: each club's uniform schedule as logged by The ColorWay (`colorwaysports.com/stories/{team}-uniform-schedule-2026-27`), read 2026-12-31 and matched to the NHL schedule game by game; ten clubs also checked against their own NHL.com page. Ottawa and the Rangers had not posted dates after New Year's. The Stadium Series sweaters (DAL v VGK, 2027-02-20) were not out yet.

| File | Source | Note |
|---|---|---|
| `nights/ANA-remix.webp` | https://content.sportslogos.net/logos/1/1736/full/anaheim-ducks-jersey-2027-173692522027.png | Hometown Remix crest |
| `nights/BOS-remix.webp` | https://content.sportslogos.net/logos/1/3/full/boston-bruins-jersey-2027-374022027.png | Hometown Remix crest, number under the wordmark left off |
| `nights/BUF-remix.webp` | https://content.sportslogos.net/logos/1/4/full/buffalo-sabres-jersey-2027-420822027.png | Hometown Remix crest |
| `nights/CAR-remix.webp` | https://content.sportslogos.net/logos/1/6/full/carolina-hurricanes-jersey-2027-632462027.png | Hometown Remix crest |
| `nights/CBJ-remix.webp` | https://content.sportslogos.net/logos/1/9/full/columbus-blue-jackets-jersey-2027-920522027.png | Hometown Remix crest |
| `nights/CGY-remix.webp` | https://assets.nhle.com/logos/nhl/svg/CGY_dark.svg | recoloured to the Hometown Remix sweater (gold, the Saddledome roof grid) |
| `nights/CHI-remix.webp` | https://content.sportslogos.net/logos/1/7/full/chicago-blackhawks-jersey-2027-710732027.png | Hometown Remix crest |
| `nights/COL-remix.webp` | https://content.sportslogos.net/logos/1/8/full/colorado-avalanche-jersey-2027-893722027.png | Hometown Remix crest |
| `nights/COL-winter-classic.webp` | https://assets.nhle.com/special_event_season/20262027/svg/wc-20262027-matchup-en-light.svg | 2027 Winter Classic crest, in the sweater's cream |
| `nights/DAL-remix.webp` | https://content.sportslogos.net/logos/1/10/full/dallas-stars-jersey-2027-1051312027.png | Hometown Remix crest, thin white edge, the sweater it sits on |
| `nights/DET-remix.webp` | https://content.sportslogos.net/logos/1/11/full/detroit-red-wings-jersey-2027-1169522027.png | Hometown Remix crest, open letters |
| `nights/EDM-remix.webp` | https://content.sportslogos.net/logos/1/12/full/edmonton-oilers-jersey-2027-1210972027.png | Hometown Remix crest |
| `nights/FLA-remix.webp` | https://content.sportslogos.net/logos/1/13/full/florida-panthers-jersey-2027-1315822027.png | Hometown Remix crest |
| `nights/LAK-remix.webp` | https://content.sportslogos.net/logos/1/14/full/los-angeles-kings-jersey-2027-1497772027.png | Hometown Remix crest |
| `nights/MIN-remix.webp` | https://content.sportslogos.net/logos/1/15/full/minnesota-wild-jersey-2027-1548282027.png | Hometown Remix crest |
| `nights/MTL-remix.webp` | https://content.sportslogos.net/logos/1/16/full/montreal-canadiens-jersey-2027-1672552027.png | Hometown Remix crest |
| `nights/NJD-remix.webp` | https://content.sportslogos.net/logos/1/18/full/new-jersey-devils-jersey-2027-1882602027.png | Hometown Remix crest |
| `nights/NSH-remix.webp` | https://content.sportslogos.net/logos/1/17/full/nashville-predators-jersey-2027-1774542027.png | Hometown Remix crest |
| `nights/NYI-remix.webp` | https://content.sportslogos.net/logos/1/19/full/new-york-islanders-jersey-2027-1980642027.png | Hometown Remix crest |
| `nights/NYR-remix.webp` | https://content.sportslogos.net/logos/1/20/full/new-york-rangers-jersey-2027-2034002027.png | Hometown Remix crest, shoulder mark left off |
| `nights/OTT-remix.webp` | https://assets.nhle.com/logos/nhl/svg/OTT_dark.svg | recoloured to the Hometown Remix sweater (gold, red ribs in the plume) |
| `nights/PHI-remix.webp` | https://content.sportslogos.net/logos/1/22/full/philadelphia-flyers-jersey-2027-2220262027.png | Hometown Remix crest |
| `nights/PIT-remix.webp` | https://content.sportslogos.net/logos/1/24/full/pittsburgh-penguins-jersey-2027-2467012027.png | Hometown Remix crest |
| `nights/SEA-remix.webp` | https://content.sportslogos.net/logos/1/6740/full/seattle-kraken-jersey-2027-674096722027.png | Hometown Remix crest |
| `nights/SJS-remix.webp` | https://content.sportslogos.net/logos/1/26/full/san-jose-sharks-jersey-2027-2637512027.png | Hometown Remix crest |
| `nights/STL-remix.webp` | https://content.sportslogos.net/logos/1/25/full/st-louis-blues-jersey-2027-2543492027.png | Hometown Remix crest |
| `nights/TBL-remix.webp` | https://content.sportslogos.net/logos/1/27/full/tampa-bay-lightning-jersey-2027-2770162027.png | Hometown Remix crest |
| `nights/TOR-remix.webp` | https://content.sportslogos.net/logos/1/28/full/toronto-maple-leafs-jersey-2027-2889182027.png | Hometown Remix crest, cream edge, the sweater it sits on |
| `nights/UTA-remix.webp` | https://content.sportslogos.net/logos/1/6944/full/utah-mammoth-jersey-2027-694476402027.png | Hometown Remix crest |
| `nights/UTA-winter-classic.webp` | https://assets.nhle.com/special_event_season/20262027/svg/wc-20262027-matchup-en-light.svg | 2027 Winter Classic crest, in the sweater's cream |
| `nights/VAN-remix.webp` | https://assets.nhle.com/logos/nhl/svg/VAN_dark.svg | recoloured to the Hometown Remix sweater (navy, bright blue lines) |
| `nights/VGK-remix.webp` | https://content.sportslogos.net/logos/1/6114/full/vegas-golden-knights-jersey-2027-611427622027.png | Hometown Remix crest |
| `nights/WPG-remix.webp` | https://content.sportslogos.net/logos/1/3050/full/winnipeg-jets-jersey-2027-305012012027.png | Hometown Remix crest |
| `nights/WSH-remix.webp` | https://content.sportslogos.net/logos/1/30/full/washington-capitals-jersey-2027-3018392027.png | Hometown Remix crest |

## teams/ahl

| File | Source | Note |
|---|---|---|
| `teams/ahl/abbotsford-canucks-2021.webp` | https://assets.leaguestat.com/ahl/logos/440.png | HockeyTech/LeagueStat AHL team 440 logo, seasons 20212022-20262027 |
| `teams/ahl/abbotsford-heat-2009.webp` | https://assets.leaguestat.com/ahl/logos/379.jpg | HockeyTech/LeagueStat AHL team 379 logo, seasons 20092010-20132014 |
| `teams/ahl/adirondack-flames-2014.webp` | https://assets.leaguestat.com/ahl/logos/400.jpg | HockeyTech/LeagueStat AHL team 400 logo, seasons 20142015-20142015 |
| `teams/ahl/adirondack-phantoms-2011.webp` | https://assets.leaguestat.com/ahl/logos/313_37.jpg | HockeyTech/LeagueStat AHL team 313 logo, seasons 20112012-20112012 |
| `teams/ahl/adirondack-phantoms-2012.webp` | https://assets.leaguestat.com/ahl/logos/313.png | HockeyTech/LeagueStat AHL team 313 logo, seasons 20122013-20122013 |
| `teams/ahl/adirondack-phantoms-2013.webp` | https://assets.leaguestat.com/ahl/logos/313_43.jpg | HockeyTech/LeagueStat AHL team 313 logo, seasons 20132014-20132014 |
| `teams/ahl/albany-devils-2010.webp` | https://assets.leaguestat.com/ahl/logos/414_34.jpg | HockeyTech/LeagueStat AHL team 414 logo, seasons 20102011-20162017 |
| `teams/ahl/bakersfield-condors-2015.webp` | https://assets.leaguestat.com/ahl/logos/402.jpg | HockeyTech/LeagueStat AHL team 402 logo, seasons 20152016-20222023 |
| `teams/ahl/bakersfield-condors-2023.webp` | https://assets.leaguestat.com/ahl/logos/402_81.png | HockeyTech/LeagueStat AHL team 402 logo, seasons 20232024-20262027 |
| `teams/ahl/belleville-senators-2017.webp` | https://assets.leaguestat.com/ahl/logos/413_57.jpg | HockeyTech/LeagueStat AHL team 413 logo, seasons 20172018-20172018 |
| `teams/ahl/belleville-senators-2018.webp` | https://assets.leaguestat.com/ahl/logos/413.png | HockeyTech/LeagueStat AHL team 413 logo, seasons 20182019-20262027 |
| `teams/ahl/binghamton-devils-2017.webp` | https://assets.leaguestat.com/ahl/logos/414_57.jpg | HockeyTech/LeagueStat AHL team 414 logo, seasons 20172018-20202021 |
| `teams/ahl/binghamton-senators-2004.webp` | https://assets.leaguestat.com/ahl/logos/315.jpg | HockeyTech/LeagueStat AHL team 315 logo, seasons 20042005-20162017 |
| `teams/ahl/bridgeport-islanders-2021.webp` | https://assets.leaguestat.com/ahl/logos/317_73.jpg | HockeyTech/LeagueStat AHL team 317 logo, seasons 20212022-20232024 |
| `teams/ahl/bridgeport-islanders-2024.webp` | https://assets.leaguestat.com/ahl/logos/317_86.png | HockeyTech/LeagueStat AHL team 317 logo, seasons 20242025-20252026 |
| `teams/ahl/bridgeport-sound-tigers-2008.webp` | https://assets.leaguestat.com/ahl/logos/317.jpg | HockeyTech/LeagueStat AHL team 317 logo, seasons 20082009-20202021 |
| `teams/ahl/calgary-wranglers-2022.webp` | https://assets.leaguestat.com/ahl/logos/444.png | HockeyTech/LeagueStat AHL team 444 logo, seasons 20222023-20262027 |
| `teams/ahl/charlotte-checkers-2010.webp` | https://assets.leaguestat.com/ahl/logos/384.png | HockeyTech/LeagueStat AHL team 384 logo, seasons 20102011-20262027 |
| `teams/ahl/chicago-wolves-2004.webp` | https://assets.leaguestat.com/ahl/logos/330.png | HockeyTech/LeagueStat AHL team 330 logo, seasons 20042005-20152016 |
| `teams/ahl/chicago-wolves-2016.webp` | https://assets.leaguestat.com/ahl/logos/330_54.jpg | HockeyTech/LeagueStat AHL team 330 logo, seasons 20162017-20162017 |
| `teams/ahl/chicago-wolves-2017.webp` | https://assets.leaguestat.com/ahl/logos/330.png | HockeyTech/LeagueStat AHL team 330 logo, seasons 20172018-20262027 |
| `teams/ahl/cleveland-monsters-2023.webp` | https://assets.leaguestat.com/ahl/logos/373_81.png | HockeyTech/LeagueStat AHL team 373 logo, seasons 20232024-20262027 |
| `teams/ahl/coachella-valley-firebirds-2022.webp` | https://assets.leaguestat.com/ahl/logos/445.png | HockeyTech/LeagueStat AHL team 445 logo, seasons 20222023-20262027 |
| `teams/ahl/colorado-eagles-2018.webp` | https://assets.leaguestat.com/ahl/logos/419.png | HockeyTech/LeagueStat AHL team 419 logo, seasons 20182019-20262027 |
| `teams/ahl/connecticut-whale-2010.webp` | https://assets.leaguestat.com/ahl/logos/307_34.jpg | HockeyTech/LeagueStat AHL team 307 logo, seasons 20102011-20122013 |
| `teams/ahl/grand-rapids-griffins-2004.webp` | https://assets.leaguestat.com/ahl/logos/328.jpg | HockeyTech/LeagueStat AHL team 328 logo, seasons 20042005-20142015 |
| `teams/ahl/grand-rapids-griffins-2015.webp` | https://assets.leaguestat.com/ahl/logos/328_51.jpg | HockeyTech/LeagueStat AHL team 328 logo, seasons 20152016-20222023 |
| `teams/ahl/grand-rapids-griffins-2023.webp` | https://assets.leaguestat.com/ahl/logos/328_81.png | HockeyTech/LeagueStat AHL team 328 logo, seasons 20232024-20262027 |
| `teams/ahl/hamilton-bulldogs-2004.webp` | https://assets.leaguestat.com/ahl/logos/326.jpg | HockeyTech/LeagueStat AHL team 326 logo, seasons 20042005-20142015 |
| `teams/ahl/hamilton-hammers-2026.webp` | https://assets.leaguestat.com/ahl/logos/457.png | HockeyTech/LeagueStat AHL team 457 logo, seasons 20262027-20262027 |
| `teams/ahl/hartford-wolf-pack-2005.webp` | https://assets.leaguestat.com/ahl/logos/307_1.jpg | HockeyTech/LeagueStat AHL team 307 logo, seasons 20052006-20092010 |
| `teams/ahl/hartford-wolf-pack-2013.webp` | https://assets.leaguestat.com/ahl/logos/307.png | HockeyTech/LeagueStat AHL team 307 logo, seasons 20132014-20152016 |
| `teams/ahl/hartford-wolf-pack-2016.webp` | https://assets.leaguestat.com/ahl/logos/307_54.jpg | HockeyTech/LeagueStat AHL team 307 logo, seasons 20162017-20162017 |
| `teams/ahl/hartford-wolf-pack-2017.webp` | https://assets.leaguestat.com/ahl/logos/307.png | HockeyTech/LeagueStat AHL team 307 logo, seasons 20172018-20262027 |
| `teams/ahl/henderson-silver-knights-2020.webp` | https://assets.leaguestat.com/ahl/logos/437.png | HockeyTech/LeagueStat AHL team 437 logo, seasons 20202021-20262027 |
| `teams/ahl/hershey-bears-2005.webp` | https://assets.leaguestat.com/ahl/logos/319_1.jpg | HockeyTech/LeagueStat AHL team 319 logo, seasons 20052006-20112012 |
| `teams/ahl/hershey-bears-2012.webp` | https://assets.leaguestat.com/ahl/logos/319_40.jpg | HockeyTech/LeagueStat AHL team 319 logo, seasons 20122013-20262027 |
| `teams/ahl/houston-aeros-2004.webp` | https://assets.leaguestat.com/ahl/logos/329_46.jpg | HockeyTech/LeagueStat AHL team 329 logo, seasons 20042005-20052006 |
| `teams/ahl/houston-aeros-2006.webp` | https://assets.leaguestat.com/ahl/logos/329.jpg | HockeyTech/LeagueStat AHL team 329 logo, seasons 20062007-20122013 |
| `teams/ahl/iowa-wild-2013.webp` | https://assets.leaguestat.com/ahl/logos/389.png | HockeyTech/LeagueStat AHL team 389 logo, seasons 20132014-20262027 |
| `teams/ahl/lake-erie-monsters-2007.webp` | https://assets.leaguestat.com/ahl/logos/373.jpg | HockeyTech/LeagueStat AHL team 373 logo, seasons 20072008-20222023 |
| `teams/ahl/laval-rocket-2017.webp` | https://assets.leaguestat.com/ahl/logos/415.png | HockeyTech/LeagueStat AHL team 415 logo, seasons 20172018-20262027 |
| `teams/ahl/lehigh-valley-phantoms-2014.webp` | https://assets.leaguestat.com/ahl/logos/313_48.jpg | HockeyTech/LeagueStat AHL team 313 logo, seasons 20142015-20262027 |
| `teams/ahl/manchester-monarchs-2004.webp` | https://assets.leaguestat.com/ahl/logos/344.jpg | HockeyTech/LeagueStat AHL team 344 logo, seasons 20042005-20132014 |
| `teams/ahl/manchester-monarchs-2014.webp` | https://assets.leaguestat.com/ahl/logos/344_48.jpg | HockeyTech/LeagueStat AHL team 344 logo, seasons 20142015-20142015 |
| `teams/ahl/manitoba-moose-2005.webp` | https://assets.leaguestat.com/ahl/logos/321.jpg | HockeyTech/LeagueStat AHL team 321 logo, seasons 20052006-20102011 |
| `teams/ahl/manitoba-moose-2015.webp` | https://assets.leaguestat.com/ahl/logos/321_51.jpg | HockeyTech/LeagueStat AHL team 321 logo, seasons 20152016-20222023 |
| `teams/ahl/manitoba-moose-2023.webp` | https://assets.leaguestat.com/ahl/logos/321_81.png | HockeyTech/LeagueStat AHL team 321 logo, seasons 20232024-20262027 |
| `teams/ahl/milwaukee-admirals-2006.webp` | https://assets.leaguestat.com/ahl/logos/327_8.jpg | HockeyTech/LeagueStat AHL team 327 logo, seasons 20062007-20142015 |
| `teams/ahl/milwaukee-admirals-2015.webp` | https://assets.leaguestat.com/ahl/logos/327_51.jpg | HockeyTech/LeagueStat AHL team 327 logo, seasons 20152016-20262027 |
| `teams/ahl/norfolk-admirals-2004.webp` | https://assets.leaguestat.com/ahl/logos/314.jpg | HockeyTech/LeagueStat AHL team 314 logo, seasons 20042005-20142015 |
| `teams/ahl/oklahoma-city-barons-2010.webp` | https://assets.leaguestat.com/ahl/logos/383.jpg | HockeyTech/LeagueStat AHL team 383 logo, seasons 20102011-20142015 |
| `teams/ahl/ontario-reign-2015.webp` | https://assets.leaguestat.com/ahl/logos/403.png | HockeyTech/LeagueStat AHL team 403 logo, seasons 20152016-20252026 |
| `teams/ahl/ontario-reign-2026.webp` | https://assets.leaguestat.com/ahl/logos/403_94.png | HockeyTech/LeagueStat AHL team 403 logo, seasons 20262027-20262027 |
| `teams/ahl/peoria-rivermen-2005.webp` | https://assets.leaguestat.com/ahl/logos/334.jpg | HockeyTech/LeagueStat AHL team 334 logo, seasons 20052006-20122013 |
| `teams/ahl/philadelphia-phantoms-2004.webp` | https://assets.leaguestat.com/ahl/logos/313_46.jpg | HockeyTech/LeagueStat AHL team 313 logo, seasons 20042005-20102011 |
| `teams/ahl/portland-pirates-2004.webp` | https://assets.leaguestat.com/ahl/logos/310.jpg | HockeyTech/LeagueStat AHL team 310 logo, seasons 20042005-20142015 |
| `teams/ahl/portland-pirates-2015.webp` | https://assets.leaguestat.com/ahl/logos/310_51.jpg | HockeyTech/LeagueStat AHL team 310 logo, seasons 20152016-20152016 |
| `teams/ahl/providence-bruins-2006.webp` | https://assets.leaguestat.com/ahl/logos/309_8.jpg | HockeyTech/LeagueStat AHL team 309 logo, seasons 20062007-20112012 |
| `teams/ahl/providence-bruins-2013.webp` | https://assets.leaguestat.com/ahl/logos/309.png | HockeyTech/LeagueStat AHL team 309 logo, seasons 20132014-20152016 |
| `teams/ahl/providence-bruins-2016.webp` | https://assets.leaguestat.com/ahl/logos/309_54.jpg | HockeyTech/LeagueStat AHL team 309 logo, seasons 20162017-20162017 |
| `teams/ahl/providence-bruins-2017.webp` | https://assets.leaguestat.com/ahl/logos/309.png | HockeyTech/LeagueStat AHL team 309 logo, seasons 20172018-20262027 |
| `teams/ahl/rochester-americans-2004.webp` | https://assets.leaguestat.com/ahl/logos/323.png | HockeyTech/LeagueStat AHL team 323 logo, seasons 20042005-20152016 |
| `teams/ahl/rochester-americans-2016.webp` | https://assets.leaguestat.com/ahl/logos/323_54.jpg | HockeyTech/LeagueStat AHL team 323 logo, seasons 20162017-20162017 |
| `teams/ahl/rochester-americans-2017.webp` | https://assets.leaguestat.com/ahl/logos/323.png | HockeyTech/LeagueStat AHL team 323 logo, seasons 20172018-20182019 |
| `teams/ahl/rochester-americans-2019.webp` | https://assets.leaguestat.com/ahl/logos/323_65.jpg | HockeyTech/LeagueStat AHL team 323 logo, seasons 20192020-20232024 |
| `teams/ahl/rochester-americans-2024.webp` | https://assets.leaguestat.com/ahl/logos/323.png | HockeyTech/LeagueStat AHL team 323 logo, seasons 20242025-20262027 |
| `teams/ahl/rockford-icehogs-2007.webp` | https://assets.leaguestat.com/ahl/logos/372.jpg | HockeyTech/LeagueStat AHL team 372 logo, seasons 20072008-20212022 |
| `teams/ahl/rockford-icehogs-2022.webp` | https://assets.leaguestat.com/ahl/logos/372_77.jpg | HockeyTech/LeagueStat AHL team 372 logo, seasons 20222023-20222023 |
| `teams/ahl/rockford-icehogs-2023.webp` | https://assets.leaguestat.com/ahl/logos/372_81.png | HockeyTech/LeagueStat AHL team 372 logo, seasons 20232024-20262027 |
| `teams/ahl/san-antonio-rampage-2006.webp` | https://assets.leaguestat.com/ahl/logos/331.jpg | HockeyTech/LeagueStat AHL team 331 logo, seasons 20062007-20182019 |
| `teams/ahl/san-antonio-rampage-2019.webp` | https://assets.leaguestat.com/ahl/logos/331_65.jpg | HockeyTech/LeagueStat AHL team 331 logo, seasons 20192020-20192020 |
| `teams/ahl/san-diego-gulls-2015.webp` | https://assets.leaguestat.com/ahl/logos/404.png | HockeyTech/LeagueStat AHL team 404 logo, seasons 20152016-20262027 |
| `teams/ahl/san-jose-barracuda-2015.webp` | https://assets.leaguestat.com/ahl/logos/405_51.png | HockeyTech/LeagueStat AHL team 405 logo, seasons 20152016-20172018 |
| `teams/ahl/san-jose-barracuda-2018.webp` | https://assets.leaguestat.com/ahl/logos/405_61.jpg | HockeyTech/LeagueStat AHL team 405 logo, seasons 20182019-20222023 |
| `teams/ahl/san-jose-barracuda-2023.webp` | https://assets.leaguestat.com/ahl/logos/405_81.png | HockeyTech/LeagueStat AHL team 405 logo, seasons 20232024-20232024 |
| `teams/ahl/san-jose-barracuda-2024.webp` | https://assets.leaguestat.com/ahl/logos/405_86.png | HockeyTech/LeagueStat AHL team 405 logo, seasons 20242025-20262027 |
| `teams/ahl/springfield-falcons-2004.webp` | https://assets.leaguestat.com/ahl/logos/312_46.jpg | HockeyTech/LeagueStat AHL team 312 logo, seasons 20042005-20092010 |
| `teams/ahl/springfield-falcons-2010.webp` | https://assets.leaguestat.com/ahl/logos/312.jpg | HockeyTech/LeagueStat AHL team 312 logo, seasons 20102011-20152016 |
| `teams/ahl/springfield-thunderbirds-2016.webp` | https://assets.leaguestat.com/ahl/logos/411_54.jpg | HockeyTech/LeagueStat AHL team 411 logo, seasons 20162017-20192020 |
| `teams/ahl/springfield-thunderbirds-2021.webp` | https://assets.leaguestat.com/ahl/logos/411_73.jpg | HockeyTech/LeagueStat AHL team 411 logo, seasons 20212022-20232024 |
| `teams/ahl/springfield-thunderbirds-2024.webp` | https://assets.leaguestat.com/ahl/logos/411_86.png | HockeyTech/LeagueStat AHL team 411 logo, seasons 20242025-20262027 |
| `teams/ahl/st-johns-icecaps-2011.webp` | https://assets.leaguestat.com/ahl/logos/387_37.jpg | HockeyTech/LeagueStat AHL team 387 logo, seasons 20112012-20142015 |
| `teams/ahl/st-johns-icecaps-2015.webp` | https://assets.leaguestat.com/ahl/logos/387_51.jpg | HockeyTech/LeagueStat AHL team 387 logo, seasons 20152016-20162017 |
| `teams/ahl/stockton-heat-2015.webp` | https://assets.leaguestat.com/ahl/logos/406.jpg | HockeyTech/LeagueStat AHL team 406 logo, seasons 20152016-20212022 |
| `teams/ahl/syracuse-crunch-2010.webp` | https://assets.leaguestat.com/ahl/logos/324_34.jpg | HockeyTech/LeagueStat AHL team 324 logo, seasons 20102011-20112012 |
| `teams/ahl/syracuse-crunch-2012.webp` | https://assets.leaguestat.com/ahl/logos/324_40.jpg | HockeyTech/LeagueStat AHL team 324 logo, seasons 20122013-20262027 |
| `teams/ahl/texas-stars-2009.webp` | https://assets.leaguestat.com/ahl/logos/380.png | HockeyTech/LeagueStat AHL team 380 logo, seasons 20092010-20262027 |
| `teams/ahl/toronto-marlies-2005.webp` | https://assets.leaguestat.com/ahl/logos/335.jpg | HockeyTech/LeagueStat AHL team 335 logo, seasons 20052006-20152016 |
| `teams/ahl/toronto-marlies-2016.webp` | https://assets.leaguestat.com/ahl/logos/335_54.jpg | HockeyTech/LeagueStat AHL team 335 logo, seasons 20162017-20222023 |
| `teams/ahl/toronto-marlies-2023.webp` | https://assets.leaguestat.com/ahl/logos/335_81.png | HockeyTech/LeagueStat AHL team 335 logo, seasons 20232024-20262027 |
| `teams/ahl/tucson-roadrunners-2016.webp` | https://assets.leaguestat.com/ahl/logos/412_54.jpg | HockeyTech/LeagueStat AHL team 412 logo, seasons 20162017-20242025 |
| `teams/ahl/tucson-roadrunners-2025.webp` | https://assets.leaguestat.com/ahl/logos/412_90.png | HockeyTech/LeagueStat AHL team 412 logo, seasons 20252026-20252026 |
| `teams/ahl/tucson-roadrunners-2026.webp` | https://assets.leaguestat.com/ahl/logos/412_94.png | HockeyTech/LeagueStat AHL team 412 logo, seasons 20262027-20262027 |
| `teams/ahl/utica-comets-2013.webp` | https://assets.leaguestat.com/ahl/logos/390.jpg | HockeyTech/LeagueStat AHL team 390 logo, seasons 20132014-20202021 |
| `teams/ahl/utica-comets-2021.webp` | https://assets.leaguestat.com/ahl/logos/390_73.jpg | HockeyTech/LeagueStat AHL team 390 logo, seasons 20212022-20222023 |
| `teams/ahl/utica-comets-2023.webp` | https://assets.leaguestat.com/ahl/logos/390_81.png | HockeyTech/LeagueStat AHL team 390 logo, seasons 20232024-20262027 |
| `teams/ahl/wilkes-barre-scranton-penguins-2004.webp` | https://assets.leaguestat.com/ahl/logos/316.jpg | HockeyTech/LeagueStat AHL team 316 logo, seasons 20042005-20162017 |
| `teams/ahl/wilkes-barre-scranton-penguins-2017.webp` | https://assets.leaguestat.com/ahl/logos/316_57.jpg | HockeyTech/LeagueStat AHL team 316 logo, seasons 20172018-20222023 |
| `teams/ahl/wilkes-barre-scranton-penguins-2023.webp` | https://assets.leaguestat.com/ahl/logos/316_81.png | HockeyTech/LeagueStat AHL team 316 logo, seasons 20232024-20262027 |
| `teams/ahl/worcester-sharks-2006.webp` | https://assets.leaguestat.com/ahl/logos/370.jpg | HockeyTech/LeagueStat AHL team 370 logo, seasons 20062007-20142015 |

## teams/aut

| File | Source | Note |
|---|---|---|
| `teams/aut/black-wings-linz.webp` | https://en.wikipedia.org/wiki/File:Steinbach_Black_Wings.png | Wikipedia: Black Wings Linz |
| `teams/aut/ec-kac.webp` | https://en.wikipedia.org/wiki/File:EC_KAC_Logo1.svg | Wikipedia: EC KAC |
| `teams/aut/ec-red-bull-salzburg.webp` | https://en.wikipedia.org/wiki/File:EC_Red_Bull_Salzburg.svg | Wikipedia: EC Red Bull Salzburg |
| `teams/aut/graz99ers.webp` | https://en.wikipedia.org/wiki/File:Moser_Medical_Graz99ers.png | Wikipedia: Graz99ers |
| `teams/aut/vienna-capitals.webp` | https://en.wikipedia.org/wiki/File:Vienna_Capitals_logo.svg | Wikipedia: Vienna Capitals |

## teams/bchl

| File | Source | Note |
|---|---|---|
| `teams/bchl/alberni-valley-bulldogs-2003.webp` | https://assets.leaguestat.com/bchl/logos/16.png | HockeyTech/LeagueStat BCHL team 16 logo, seasons 20032004-20262027 |
| `teams/bchl/blackfalds-bulldogs-2023.webp` | https://assets.leaguestat.com/bchl/logos/82_58.png | HockeyTech/LeagueStat BCHL team 82 logo, seasons 20232024-20262027 |
| `teams/bchl/brooks-bandits-2023.webp` | https://assets.leaguestat.com/bchl/logos/81_58.png | HockeyTech/LeagueStat BCHL team 81 logo, seasons 20232024-20262027 |
| `teams/bchl/chilliwack-chiefs-2003.webp` | https://assets.leaguestat.com/bchl/logos/13.png | HockeyTech/LeagueStat BCHL team 13 logo, seasons 20032004-20262027 |
| `teams/bchl/coquitlam-express-2003.webp` | https://assets.leaguestat.com/bchl/logos/9.png | HockeyTech/LeagueStat BCHL team 9 logo, seasons 20032004-20262027 |
| `teams/bchl/cowichan-valley-capitals-2003.webp` | https://assets.leaguestat.com/bchl/logos/10.png | HockeyTech/LeagueStat BCHL team 10 logo, seasons 20032004-20262027 |
| `teams/bchl/cranbrook-bucks-2021.webp` | https://assets.leaguestat.com/bchl/logos/39.png | HockeyTech/LeagueStat BCHL team 39 logo, seasons 20212022-20262027 |
| `teams/bchl/langley-rivermen-2011.webp` | https://assets.leaguestat.com/bchl/logos/17.png | HockeyTech/LeagueStat BCHL team 17 logo, seasons 20112012-20262027 |
| `teams/bchl/merritt-centennials-2003.webp` | https://assets.leaguestat.com/bchl/logos/15.png | HockeyTech/LeagueStat BCHL team 15 logo, seasons 20032004-20232024 |
| `teams/bchl/nanaimo-clippers-2003.webp` | https://assets.leaguestat.com/bchl/logos/23.png | HockeyTech/LeagueStat BCHL team 23 logo, seasons 20032004-20262027 |
| `teams/bchl/okotoks-oilers-2023.webp` | https://assets.leaguestat.com/bchl/logos/87_58.png | HockeyTech/LeagueStat BCHL team 87 logo, seasons 20232024-20262027 |
| `teams/bchl/penticton-vees-2004.webp` | https://assets.leaguestat.com/bchl/logos/12.png | HockeyTech/LeagueStat BCHL team 12 logo, seasons 20042005-20242025 |
| `teams/bchl/powell-river-kings-2003.webp` | https://assets.leaguestat.com/bchl/logos/8.png | HockeyTech/LeagueStat BCHL team 8 logo, seasons 20032004-20262027 |
| `teams/bchl/prince-george-spruce-kings-2003.webp` | https://assets.leaguestat.com/bchl/logos/14.png | HockeyTech/LeagueStat BCHL team 14 logo, seasons 20032004-20262027 |
| `teams/bchl/salmon-arm-silverbacks-2003.webp` | https://assets.leaguestat.com/bchl/logos/20.png | HockeyTech/LeagueStat BCHL team 20 logo, seasons 20032004-20172018 |
| `teams/bchl/salmon-arm-silverbacks-2018.webp` | https://assets.leaguestat.com/bchl/logos/20_36.jpg | HockeyTech/LeagueStat BCHL team 20 logo, seasons 20182019-20192020 |
| `teams/bchl/salmon-arm-silverbacks-2021.webp` | https://assets.leaguestat.com/bchl/logos/20.png | HockeyTech/LeagueStat BCHL team 20 logo, seasons 20212022-20262027 |
| `teams/bchl/sherwood-park-crusaders-2024.webp` | https://assets.leaguestat.com/bchl/logos/88.png | HockeyTech/LeagueStat BCHL team 88 logo, seasons 20242025-20262027 |
| `teams/bchl/spruce-grove-saints-2024.webp` | https://assets.leaguestat.com/bchl/logos/89.png | HockeyTech/LeagueStat BCHL team 89 logo, seasons 20242025-20262027 |
| `teams/bchl/surrey-eagles-2003.webp` | https://assets.leaguestat.com/bchl/logos/11.png | HockeyTech/LeagueStat BCHL team 11 logo, seasons 20032004-20262027 |
| `teams/bchl/trail-smoke-eaters-2003.webp` | https://assets.leaguestat.com/bchl/logos/22.png | HockeyTech/LeagueStat BCHL team 22 logo, seasons 20032004-20262027 |
| `teams/bchl/vernon-vipers-2003.webp` | https://assets.leaguestat.com/bchl/logos/21.png | HockeyTech/LeagueStat BCHL team 21 logo, seasons 20032004-20262027 |
| `teams/bchl/victoria-grizzlies-2006.webp` | https://assets.leaguestat.com/bchl/logos/18.png | HockeyTech/LeagueStat BCHL team 18 logo, seasons 20062007-20262027 |
| `teams/bchl/wenatchee-wild-2015.webp` | https://assets.leaguestat.com/bchl/logos/35.jpg | HockeyTech/LeagueStat BCHL team 35 logo, seasons 20152016-20222023 |
| `teams/bchl/west-kelowna-warriors-2012.webp` | https://assets.leaguestat.com/bchl/logos/19.png | HockeyTech/LeagueStat BCHL team 19 logo, seasons 20122013-20262027 |

## teams/blr

| File | Source | Note |
|---|---|---|
| `teams/blr/metallurg-zhlobin.webp` | https://en.wikipedia.org/wiki/File:Metallurg_Zhlobin_logo.png | Wikipedia: Metallurg Zhlobin |

## teams/cjr

| File | Source | Note |
|---|---|---|
| `teams/cjr/amherst-ramblers.webp` | https://commons.wikimedia.org/wiki/File:Amherst_Ramblers.svg | Wikipedia: Amherst Ramblers |
| `teams/cjr/aurora-tigers.webp` | https://en.wikipedia.org/wiki/File:Aurora_Tigers.png | Wikipedia: Aurora Tigers |
| `teams/cjr/ayr-centennials.webp` | https://en.wikipedia.org/wiki/File:Ayr_Centennials.png | Wikipedia: Ayr Centennials |
| `teams/cjr/bonnyville-pontiacs.webp` | https://en.wikipedia.org/wiki/File:Bonnyville_Pontiacs_logo.png | Wikipedia: Bonnyville Pontiacs |
| `teams/cjr/brockville-braves.webp` | https://en.wikipedia.org/wiki/File:Brockville_Braves_Official.png | Wikipedia: Brockville Braves |
| `teams/cjr/brooks-bandits.webp` | https://en.wikipedia.org/wiki/File:Brooks_Bandits_logo.png | Wikipedia: Brooks Bandits |
| `teams/cjr/calgary-canucks.webp` | https://en.wikipedia.org/wiki/File:Calgary_Canucks_logo.png | Wikipedia: Calgary Canucks |
| `teams/cjr/cobourg-cougars.webp` | https://en.wikipedia.org/wiki/File:Cobourg_Cougars.png | Wikipedia: Cobourg Cougars |
| `teams/cjr/drayton-valley-thunder.webp` | https://en.wikipedia.org/wiki/File:Drayton_Valley_Thunder_logo.png | Wikipedia: Drayton Valley Thunder |
| `teams/cjr/drumheller-dragons.webp` | https://en.wikipedia.org/wiki/File:Drumheller_Dragons_Logo.svg | Wikipedia: Drumheller Dragons |
| `teams/cjr/flin-flon-bombers.webp` | https://en.wikipedia.org/wiki/File:Flin_Flon_Bombers_Logo.svg | Wikipedia: Flin Flon Bombers |
| `teams/cjr/fort-mcmurray-oil-barons.webp` | https://en.wikipedia.org/wiki/File:Fort_McMurray_Oil_Barons_Logo.svg | Wikipedia: Fort McMurray Oil Barons |
| `teams/cjr/georgetown-raiders.webp` | https://en.wikipedia.org/wiki/File:Georgetown_Raiders.png | Wikipedia: Georgetown Raiders |
| `teams/cjr/grande-prairie-storm.webp` | https://en.wikipedia.org/wiki/File:Grande_Prairie_Storm_Logo.svg | Wikipedia: Grande Prairie Storm |
| `teams/cjr/leamington-flyers.webp` | https://commons.wikimedia.org/wiki/File:LeamingtonFlyersLogo.png | Wikipedia: Leamington Flyers |
| `teams/cjr/milton-menace.webp` | https://en.wikipedia.org/wiki/File:Milton_Menace_logo.jpg | Wikipedia: Milton Menace |
| `teams/cjr/newmarket-hurricanes.webp` | https://en.wikipedia.org/wiki/File:Newmarket_Hurricanes.png | Wikipedia: Newmarket Hurricanes |
| `teams/cjr/oakville-blades.webp` | https://commons.wikimedia.org/wiki/File:Blades_Logo_2017-18.png | Wikipedia: Oakville Blades |
| `teams/cjr/okotoks-oilers.webp` | https://en.wikipedia.org/wiki/File:Okotoks_Oilers_Logo.svg | Wikipedia: Okotoks Oilers |
| `teams/cjr/renfrew-wolves.webp` | https://en.wikipedia.org/wiki/File:Renfrew_Wolves.png | Wikipedia: Renfrew Wolves |
| `teams/cjr/sherwood-park-crusaders.webp` | https://commons.wikimedia.org/wiki/File:Sherwood_Park_Crusaders_Logo.svg | Wikipedia: Sherwood Park Crusaders |
| `teams/cjr/spruce-grove-saints.webp` | https://commons.wikimedia.org/wiki/File:Spruce_Grove_Saints_Logo_2025.png | Wikipedia: Spruce Grove Saints |
| `teams/cjr/st-michaels-buzzers.webp` | https://en.wikipedia.org/wiki/File:St_Michael%27s_Buzzers.png | Wikipedia: St. Michael's Buzzers |
| `teams/cjr/steinbach-pistons.webp` | https://en.wikipedia.org/wiki/File:Logo_of_Steinbach_Pistons_hockey_club_(2020).png | Wikipedia: Steinbach Pistons |
| `teams/cjr/toronto-jr-canadiens.webp` | https://en.wikipedia.org/wiki/File:Toronto_Jr._Canadiens.png | Wikipedia: Toronto Jr. Canadiens |
| `teams/cjr/toronto-patriots.webp` | https://en.wikipedia.org/wiki/File:OJHL-Toronto.png | Wikipedia: Toronto Patriots |
| `teams/cjr/virden-oil-capitals.webp` | https://en.wikipedia.org/wiki/File:Virden_Oil_Capitals.svg | Wikipedia: Virden Oil Capitals |
| `teams/cjr/wellington-dukes.webp` | https://en.wikipedia.org/wiki/File:Wellington_Dukes.png | Wikipedia: Wellington Dukes |

## teams/cze

| File | Source | Note |
|---|---|---|
| `teams/cze/bk-havlickuv-brod.webp` | https://en.wikipedia.org/wiki/File:BK_Havl%C3%AD%C4%8Dk%C5%AFv_Brod_logo.png | Wikipedia: BK Havlíčkův Brod |
| `teams/cze/bk-mlada-boleslav.webp` | https://en.wikipedia.org/wiki/File:BK_Mlad%C3%A1_Boleslav_logo.png | Wikipedia: BK Mladá Boleslav |
| `teams/cze/draci-sumperk.webp` | https://en.wikipedia.org/wiki/File:DRACI_PARS_%C5%A0UMPERK_logo.png | Wikipedia: Draci Šumperk |
| `teams/cze/hc-benatky-nad-jizerou.webp` | https://en.wikipedia.org/wiki/File:HC_Ben%C3%A1tky_nad_Jizerou_logo.png | Wikipedia: HC Benátky nad Jizerou |
| `teams/cze/hc-bili-tygri-liberec.webp` | https://en.wikipedia.org/wiki/File:HC_B%C3%ADl%C3%AD_Tyg%C5%99i_Liberec_logo.png | Wikipedia: HC Bílí Tygři Liberec |
| `teams/cze/hc-dukla-jihlava.webp` | https://en.wikipedia.org/wiki/File:HC_Dukla_Jihlava_logo.png | Wikipedia: HC Dukla Jihlava |
| `teams/cze/hc-dynamo-pardubice.webp` | https://en.wikipedia.org/wiki/File:HC_Dynamo_Pardubice_logo.svg | Wikipedia: HC Dynamo Pardubice |
| `teams/cze/hc-energie-karlovy-vary.webp` | https://commons.wikimedia.org/wiki/File:ENERGIE-logo-bez-textu-black.png | Wikipedia: HC Energie Karlovy Vary |
| `teams/cze/hc-kometa-brno.webp` | https://en.wikipedia.org/wiki/File:HC_Kometa_Brno_logo_(2012).svg | Wikipedia: HC Kometa Brno |
| `teams/cze/hc-litvinov.webp` | https://commons.wikimedia.org/wiki/File:Logo_HC_VERVA_Litv%C3%ADnov.svg | Wikipedia: HC Litvínov |
| `teams/cze/hc-motor-ceske-budejovice.webp` | https://en.wikipedia.org/wiki/File:Motor_%C4%8Cesk%C3%A9_Bud%C4%9Bjovice_logo.png | Wikipedia: HC Motor České Budějovice |
| `teams/cze/hc-ocelari-trinec.webp` | https://en.wikipedia.org/wiki/File:HC_Ocel%C3%A1%C5%99i_T%C5%99inec_logo.svg | Wikipedia: HC Oceláři Třinec |
| `teams/cze/hc-olomouc.webp` | https://en.wikipedia.org/wiki/File:HC_Olomouc_logo.png | Wikipedia: HC Olomouc |
| `teams/cze/hc-skoda-plzen.webp` | https://en.wikipedia.org/wiki/File:HC_Plze%C5%88_logo.svg | Wikipedia: HC Škoda Plzeň |
| `teams/cze/hc-slavia-praha.webp` | https://en.wikipedia.org/wiki/File:HC_Slavia_Praha_logo.png | Wikipedia: HC Slavia Praha |
| `teams/cze/hc-sparta-praha.webp` | https://commons.wikimedia.org/wiki/File:HC_Sparta_Praha_logo.svg | Wikipedia: HC Sparta Praha |
| `teams/cze/hc-stadion-litomerice.webp` | https://en.wikipedia.org/wiki/File:HC_Stadion_Litom%C4%9B%C5%99ice_logo.svg | Wikipedia: HC Stadion Litoměřice |
| `teams/cze/hc-vitkovice-ridera.webp` | https://en.wikipedia.org/wiki/File:V%C3%ADtkovice_Ridera_hockey_club.png | Wikipedia: HC Vítkovice Ridera |
| `teams/cze/hc-zubr-prerov.webp` | https://en.wikipedia.org/wiki/File:HC_ZUBR_P%C5%99erov_logo.png | Wikipedia: HC ZUBR Přerov |
| `teams/cze/lhk-jestrabi-prostejov.webp` | https://en.wikipedia.org/wiki/File:LHK_Jest%C5%99%C3%A1bi_Prost%C4%9Bjov_logo.png | Wikipedia: LHK Jestřábi Prostějov |
| `teams/cze/motor-ceske-budejovice.webp` | https://en.wikipedia.org/wiki/File:Motor_%C4%8Cesk%C3%A9_Bud%C4%9Bjovice_logo.png | Wikipedia: Motor České Budějovice |
| `teams/cze/mountfield-hk.webp` | https://en.wikipedia.org/wiki/File:Mountfield_HK_logo.svg | Wikipedia: Mountfield HK |
| `teams/cze/pirati-chomutov.webp` | https://en.wikipedia.org/wiki/File:Pir%C3%A1ti_Chomutov_logo.svg | Wikipedia: Piráti Chomutov |
| `teams/cze/psg-berani-zlin.webp` | https://en.wikipedia.org/wiki/File:PSG_Berani_Zl%C3%ADn_logo.png | Wikipedia: PSG Berani Zlín |
| `teams/cze/rytiri-kladno.webp` | https://en.wikipedia.org/wiki/File:Ryt%C3%AD%C5%99i_Kladno_logo.png | Wikipedia: Rytíři Kladno |
| `teams/cze/sk-horacka-slavia-trebic.webp` | https://en.wikipedia.org/wiki/File:SK_Hor%C3%A1ck%C3%A1_Slavia_T%C5%99eb%C3%AD%C4%8D_logo.png | Wikipedia: SK Horácká Slavia Třebíč |
| `teams/cze/sk-trhaci-kadan.webp` | https://en.wikipedia.org/wiki/File:SK_Trha%C4%8Di_Kada%C5%88_logo.png | Wikipedia: SK Trhači Kadaň |
| `teams/cze/sklh-zdar-nad-sazavou.webp` | https://en.wikipedia.org/wiki/File:SKLH_Zdar_nad_Sazavou_logo.png | Wikipedia: SKLH Žďár nad Sázavou |

## teams/den

| File | Source | Note |
|---|---|---|
| `teams/den/esbjerg-energy.webp` | https://en.wikipedia.org/wiki/File:Esbjerg_Energy_logo.svg | Wikipedia: Esbjerg Energy |
| `teams/den/frederikshavn-white-hawks.webp` | https://en.wikipedia.org/wiki/File:Frederikshavn_White_Hawks_logo.png | Wikipedia: Frederikshavn White Hawks |
| `teams/den/gladsaxe-sf.webp` | https://en.wikipedia.org/wiki/File:Gladsaxe_SF_logo.png | Wikipedia: Gladsaxe SF |
| `teams/den/rodovre-mighty-bulls.webp` | https://en.wikipedia.org/wiki/File:R%C3%B8dovre_Mighty_Bulls_logo.png | Wikipedia: Rødovre Mighty Bulls |
| `teams/den/rungsted-seier-capital.webp` | https://en.wikipedia.org/wiki/File:Rungsted_Seier_Capital_logo.svg | Wikipedia: Rungsted Seier Capital |

## teams/echl

| File | Source | Note |
|---|---|---|
| `teams/echl/adirondack-thunder-2015.webp` | https://assets.leaguestat.com/echl/logos/74.png | HockeyTech/LeagueStat ECHL team 74 logo, seasons 20152016-20262027 |
| `teams/echl/alaska-aces-2006.webp` | https://assets.leaguestat.com/echl/logos/1.jpg | HockeyTech/LeagueStat ECHL team 1 logo, seasons 20062007-20162017 |
| `teams/echl/allen-americans-2015.webp` | https://assets.leaguestat.com/echl/logos/66.png | HockeyTech/LeagueStat ECHL team 66 logo, seasons 20152016-20262027 |
| `teams/echl/bakersfield-condors-2011.webp` | https://assets.leaguestat.com/echl/logos/3.jpg | HockeyTech/LeagueStat ECHL team 3 logo, seasons 20112012-20142015 |
| `teams/echl/bloomington-bison-2024.webp` | https://assets.leaguestat.com/echl/logos/107_70.png | HockeyTech/LeagueStat ECHL team 107 logo, seasons 20242025-20262027 |
| `teams/echl/brampton-beast-2015.webp` | https://assets.leaguestat.com/echl/logos/67.png | HockeyTech/LeagueStat ECHL team 67 logo, seasons 20152016-20192020 |
| `teams/echl/cincinnati-cyclones-2006.webp` | https://assets.leaguestat.com/echl/logos/5.png | HockeyTech/LeagueStat ECHL team 5 logo, seasons 20062007-20132014 |
| `teams/echl/cincinnati-cyclones-2014.webp` | https://assets.leaguestat.com/echl/logos/5_33.jpg | HockeyTech/LeagueStat ECHL team 5 logo, seasons 20142015-20142015 |
| `teams/echl/cincinnati-cyclones-2015.webp` | https://assets.leaguestat.com/echl/logos/5.png | HockeyTech/LeagueStat ECHL team 5 logo, seasons 20152016-20262027 |
| `teams/echl/colorado-eagles-2011.webp` | https://assets.leaguestat.com/echl/logos/56.jpg | HockeyTech/LeagueStat ECHL team 56 logo, seasons 20112012-20172018 |
| `teams/echl/florida-everblades-2006.webp` | https://assets.leaguestat.com/echl/logos/8.png | HockeyTech/LeagueStat ECHL team 8 logo, seasons 20062007-20262027 |
| `teams/echl/fort-wayne-komets-2012.webp` | https://assets.leaguestat.com/echl/logos/60.png | HockeyTech/LeagueStat ECHL team 60 logo, seasons 20122013-20262027 |
| `teams/echl/greensboro-gargoyles-2025.webp` | https://assets.leaguestat.com/echl/logos/108.png | HockeyTech/LeagueStat ECHL team 108 logo, seasons 20252026-20262027 |
| `teams/echl/greenville-swamp-rabbits-2010.webp` | https://assets.leaguestat.com/echl/logos/52.png | HockeyTech/LeagueStat ECHL team 52 logo, seasons 20102011-20262027 |
| `teams/echl/gwinnett-gladiators-2006.webp` | https://assets.leaguestat.com/echl/logos/10.png | HockeyTech/LeagueStat ECHL team 10 logo, seasons 20062007-20262027 |
| `teams/echl/idaho-steelheads-2006.webp` | https://assets.leaguestat.com/echl/logos/11.png | HockeyTech/LeagueStat ECHL team 11 logo, seasons 20062007-20262027 |
| `teams/echl/indy-fuel-2014.webp` | https://assets.leaguestat.com/echl/logos/65_33.jpg | HockeyTech/LeagueStat ECHL team 65 logo, seasons 20142015-20142015 |
| `teams/echl/indy-fuel-2015.webp` | https://assets.leaguestat.com/echl/logos/65.png | HockeyTech/LeagueStat ECHL team 65 logo, seasons 20152016-20262027 |
| `teams/echl/iowa-heartlanders-2021.webp` | https://assets.leaguestat.com/echl/logos/98_58.png | HockeyTech/LeagueStat ECHL team 98 logo, seasons 20212022-20252026 |
| `teams/echl/jacksonville-icemen-2017.webp` | https://assets.leaguestat.com/echl/logos/79.png | HockeyTech/LeagueStat ECHL team 79 logo, seasons 20172018-20262027 |
| `teams/echl/kalamazoo-wings-2009.webp` | https://assets.leaguestat.com/echl/logos/50.png | HockeyTech/LeagueStat ECHL team 50 logo, seasons 20092010-20262027 |
| `teams/echl/kansas-city-mavericks-2021.webp` | https://assets.leaguestat.com/echl/logos/68.png | HockeyTech/LeagueStat ECHL team 68 logo, seasons 20212022-20262027 |
| `teams/echl/maine-mariners-2018.webp` | https://assets.leaguestat.com/echl/logos/82.png | HockeyTech/LeagueStat ECHL team 82 logo, seasons 20182019-20262027 |
| `teams/echl/manchester-monarchs-2015.webp` | https://assets.leaguestat.com/echl/logos/75.jpg | HockeyTech/LeagueStat ECHL team 75 logo, seasons 20152016-20182019 |
| `teams/echl/missouri-mavericks-2014.webp` | https://assets.leaguestat.com/echl/logos/68.png | HockeyTech/LeagueStat ECHL team 68 logo, seasons 20142015-20192020 |
| `teams/echl/new-mexico-goatheads-2026.webp` | https://assets.leaguestat.com/echl/logos/114_78.png | HockeyTech/LeagueStat ECHL team 114 logo, seasons 20262027-20262027 |
| `teams/echl/newfoundland-growlers-2018.webp` | https://assets.leaguestat.com/echl/logos/89.png | HockeyTech/LeagueStat ECHL team 89 logo, seasons 20182019-20232024 |
| `teams/echl/norfolk-admirals-2015.webp` | https://assets.leaguestat.com/echl/logos/76.png | HockeyTech/LeagueStat ECHL team 76 logo, seasons 20152016-20262027 |
| `teams/echl/ontario-reign-2008.webp` | https://assets.leaguestat.com/echl/logos/49.jpg | HockeyTech/LeagueStat ECHL team 49 logo, seasons 20082009-20142015 |
| `teams/echl/orlando-solar-bears-2012.webp` | https://assets.leaguestat.com/echl/logos/61.png | HockeyTech/LeagueStat ECHL team 61 logo, seasons 20122013-20262027 |
| `teams/echl/quad-city-mallards-2014.webp` | https://assets.leaguestat.com/echl/logos/69_33.jpg | HockeyTech/LeagueStat ECHL team 69 logo, seasons 20142015-20142015 |
| `teams/echl/quad-city-mallards-2015.webp` | https://assets.leaguestat.com/echl/logos/69.jpg | HockeyTech/LeagueStat ECHL team 69 logo, seasons 20152016-20172018 |
| `teams/echl/rapid-city-rush-2015.webp` | https://assets.leaguestat.com/echl/logos/70.png | HockeyTech/LeagueStat ECHL team 70 logo, seasons 20152016-20262027 |
| `teams/echl/reading-royals-2006.webp` | https://assets.leaguestat.com/echl/logos/17.png | HockeyTech/LeagueStat ECHL team 17 logo, seasons 20062007-20262027 |
| `teams/echl/san-francisco-bulls-2012.webp` | https://assets.leaguestat.com/echl/logos/62.jpg | HockeyTech/LeagueStat ECHL team 62 logo, seasons 20122013-20132014 |
| `teams/echl/savannah-ghost-pirates-2022.webp` | https://assets.leaguestat.com/echl/logos/102.png | HockeyTech/LeagueStat ECHL team 102 logo, seasons 20222023-20262027 |
| `teams/echl/south-carolina-stingrays-2006.webp` | https://assets.leaguestat.com/echl/logos/18.png | HockeyTech/LeagueStat ECHL team 18 logo, seasons 20062007-20262027 |
| `teams/echl/stockton-thunder-2006.webp` | https://assets.leaguestat.com/echl/logos/19.jpg | HockeyTech/LeagueStat ECHL team 19 logo, seasons 20062007-20142015 |
| `teams/echl/tahoe-knight-monsters-2024.webp` | https://assets.leaguestat.com/echl/logos/106.png | HockeyTech/LeagueStat ECHL team 106 logo, seasons 20242025-20262027 |
| `teams/echl/toledo-walleye-2006.webp` | https://assets.leaguestat.com/echl/logos/21.png | HockeyTech/LeagueStat ECHL team 21 logo, seasons 20062007-20262027 |
| `teams/echl/trenton-ironhawks-2026.webp` | https://assets.leaguestat.com/echl/logos/113_78.png | HockeyTech/LeagueStat ECHL team 113 logo, seasons 20262027-20262027 |
| `teams/echl/trenton-titans-2011.webp` | https://assets.leaguestat.com/echl/logos/22_22.jpg | HockeyTech/LeagueStat ECHL team 22 logo, seasons 20112012-20122013 |
| `teams/echl/trois-rivieres-lions-2021.webp` | https://assets.leaguestat.com/echl/logos/99_58.png | HockeyTech/LeagueStat ECHL team 99 logo, seasons 20212022-20262027 |
| `teams/echl/tulsa-oilers-2015.webp` | https://assets.leaguestat.com/echl/logos/71.png | HockeyTech/LeagueStat ECHL team 71 logo, seasons 20152016-20262027 |
| `teams/echl/utah-grizzlies-2006.webp` | https://assets.leaguestat.com/echl/logos/23.png | HockeyTech/LeagueStat ECHL team 23 logo, seasons 20062007-20252026 |
| `teams/echl/wheeling-nailers-2015.webp` | https://assets.leaguestat.com/echl/logos/25.png | HockeyTech/LeagueStat ECHL team 25 logo, seasons 20152016-20262027 |
| `teams/echl/wichita-thunder-2015.webp` | https://assets.leaguestat.com/echl/logos/72.png | HockeyTech/LeagueStat ECHL team 72 logo, seasons 20152016-20262027 |
| `teams/echl/worcester-railers-2017.webp` | https://assets.leaguestat.com/echl/logos/77.png | HockeyTech/LeagueStat ECHL team 77 logo, seasons 20172018-20262027 |

## teams/euro

| File | Source | Note |
|---|---|---|
| `teams/euro/adler-mannheim.webp` | https://en.wikipedia.org/wiki/File:Adler_Mannheim_Logo.svg | Wikipedia: Adler Mannheim |
| `teams/euro/chicago-steel.webp` | https://commons.wikimedia.org/wiki/File:Chicago_Steel_Red_Primary_Logo.png | Wikipedia: Chicago Steel |
| `teams/euro/djurgardens-if-mens-ice-hockey.webp` | https://en.wikipedia.org/wiki/File:Djurg%C3%A5rdens_IF_Hockey_Logo.svg | Wikipedia: Djurgårdens IF (men's ice hockey) |
| `teams/euro/ehc-biel-bienne.webp` | https://en.wikipedia.org/wiki/File:EHC_Biel_logo.svg | Wikipedia: EHC Biel-Bienne |
| `teams/euro/ehc-red-bull-munchen.webp` | https://en.wikipedia.org/wiki/File:EHC_M%C3%BCnchen_logo.svg | Wikipedia: EHC Red Bull München |
| `teams/euro/farjestad-bk.webp` | https://en.wikipedia.org/wiki/File:F%C3%A4rjestads_BK_Logo.svg | Wikipedia: Färjestad BK |
| `teams/euro/frolunda-hc.webp` | https://en.wikipedia.org/wiki/File:Fr%C3%B6lunda_HC_logo.svg | Wikipedia: Frölunda HC |
| `teams/euro/hc-ambri-piotta.webp` | https://commons.wikimedia.org/wiki/File:HC_Ambr%C3%AC-Piotta_svg_logo.svg | Wikipedia: HC Ambrì-Piotta |
| `teams/euro/hc-dynamo-pardubice.webp` | https://en.wikipedia.org/wiki/File:HC_Dynamo_Pardubice_logo.svg | Wikipedia: HC Dynamo Pardubice |
| `teams/euro/hc-kometa-brno.webp` | https://en.wikipedia.org/wiki/File:HC_Kometa_Brno_logo_(2012).svg | Wikipedia: HC Kometa Brno |
| `teams/euro/hc-sparta-praha.webp` | https://commons.wikimedia.org/wiki/File:HC_Sparta_Praha_logo.svg | Wikipedia: HC Sparta Praha |
| `teams/euro/hc-tps.webp` | https://en.wikipedia.org/wiki/File:HC_TPS_logo.svg | Wikipedia: HC TPS |
| `teams/euro/hifk-hockey.webp` | https://commons.wikimedia.org/wiki/File:HIFK-J%C3%A4%C3%A4kiekko.svg | Wikipedia: HIFK Hockey |
| `teams/euro/hk-riga.webp` | https://en.wikipedia.org/wiki/File:HK_R%C4%ABga_logo.svg | Wikipedia: HK Riga |
| `teams/euro/hv71.webp` | https://en.wikipedia.org/wiki/File:HV71_Logo.svg | Wikipedia: HV71 |
| `teams/euro/ilves.webp` | https://en.wikipedia.org/wiki/File:Ilves_logo.svg | Wikipedia: Ilves |
| `teams/euro/jyp-jyvaskyla.webp` | https://en.wikipedia.org/wiki/File:JYP_Jyv%C3%A4skyl%C3%A4_logo.svg | Wikipedia: JYP Jyväskylä |
| `teams/euro/kalpa.webp` | https://en.wikipedia.org/wiki/File:KalPa_logo.svg | Wikipedia: KalPa |
| `teams/euro/leksands-if.webp` | https://en.wikipedia.org/wiki/File:Leksands_IF_logo.svg | Wikipedia: Leksands IF |
| `teams/euro/linkoping-hc.webp` | https://en.wikipedia.org/wiki/File:Link%C3%B6pings_HC_Logo.svg | Wikipedia: Linköping HC |
| `teams/euro/lulea-hf.webp` | https://en.wikipedia.org/wiki/File:Lulea_Hockey_logo.svg | Wikipedia: Luleå HF |
| `teams/euro/metallurg-magnitogorsk.webp` | https://en.wikipedia.org/wiki/File:HC_Metallurg_Magnitogorsk.png | Wikipedia: Metallurg Magnitogorsk |
| `teams/euro/mikkelin-jukurit.webp` | https://en.wikipedia.org/wiki/File:Mikkelin_Jukurit_logo.svg | Wikipedia: Mikkelin Jukurit |
| `teams/euro/modo-hockey.webp` | https://en.wikipedia.org/wiki/File:Modo_Hockey_Logo.svg | Wikipedia: Modo Hockey |
| `teams/euro/new-hampshire-avalanche.webp` | https://en.wikipedia.org/wiki/File:New_Hampshire_Avalanche.png | Wikipedia: New Hampshire Avalanche |
| `teams/euro/new-hampshire-junior-monarchs.webp` | https://en.wikipedia.org/wiki/File:Newhampshire.png | Wikipedia: New Hampshire Junior Monarchs |
| `teams/euro/orebro-hk.webp` | https://en.wikipedia.org/wiki/File:Orebro_HK_logo.svg | Wikipedia: Örebro HK |
| `teams/euro/oulun-karpat.webp` | https://en.wikipedia.org/wiki/File:K%C3%A4rp%C3%A4t_logo.svg | Wikipedia: Oulun Kärpät |
| `teams/euro/philadelphia-revolution.webp` | https://en.wikipedia.org/wiki/File:Revlogo.PNG | Wikipedia: Philadelphia Revolution |
| `teams/euro/rogle-bk.webp` | https://en.wikipedia.org/wiki/File:Rogle_BK_logo.svg | Wikipedia: Rögle BK |
| `teams/euro/salavat-yulaev-ufa.webp` | https://en.wikipedia.org/wiki/File:Salavat_Yulaev_Ufa_logo.svg | Wikipedia: Salavat Yulaev Ufa |
| `teams/euro/sioux-city-musketeers.webp` | https://en.wikipedia.org/wiki/File:Sioux_City_Musketeers.svg | Wikipedia: Sioux City Musketeers |
| `teams/euro/straubing-tigers.webp` | https://en.wikipedia.org/wiki/File:Straubing_Tigers_logo.svg | Wikipedia: Straubing Tigers |
| `teams/euro/tappara.webp` | https://en.wikipedia.org/wiki/File:Logo_of_Tappara.svg | Wikipedia: Tappara |
| `teams/euro/vaxjo-lakers.webp` | https://en.wikipedia.org/wiki/File:V%C3%A4xj%C3%B6_Lakers_logo.svg | Wikipedia: Växjö Lakers |
| `teams/euro/vermont-lumberjacks.webp` | https://en.wikipedia.org/wiki/File:Vermont_Lumberjacks_logo.png | Wikipedia: Vermont Lumberjacks |
| `teams/euro/zsc-lions.webp` | https://en.wikipedia.org/wiki/File:ZSC_Lions_logo.svg | Wikipedia: ZSC Lions |

## teams/fin

| File | Source | Note |
|---|---|---|
| `teams/fin/assat.webp` | https://fi.wikipedia.org/wiki/Porin_Ässät | Wikipedia infobox logo |
| `teams/fin/espoo-blues.webp` | https://en.wikipedia.org/wiki/File:Kiekko-Espoo_logo_2021.png | Wikipedia: Espoo Blues |
| `teams/fin/hc-tps.webp` | https://en.wikipedia.org/wiki/File:HC_TPS_logo.svg | Wikipedia: HC TPS |
| `teams/fin/hifk-ice-hockey.webp` | https://commons.wikimedia.org/wiki/File:HIFK-J%C3%A4%C3%A4kiekko.svg | Wikipedia: HIFK (ice hockey) |
| `teams/fin/hpk.webp` | https://en.wikipedia.org/wiki/File:H%C3%A4meenlinnan_Pallokerho_logo.svg | Wikipedia: HPK |
| `teams/fin/ilves.webp` | https://en.wikipedia.org/wiki/File:Ilves_logo.svg | Wikipedia: Ilves |
| `teams/fin/imatran-kettera.webp` | https://en.wikipedia.org/wiki/File:Imatran_Ketter%C3%A4_logo.png | Wikipedia: Imatran Ketterä |
| `teams/fin/jokerit.webp` | https://en.wikipedia.org/wiki/File:Jokerit_logo_2023.png | Wikipedia: Jokerit |
| `teams/fin/jyp-akatemia.webp` | https://en.wikipedia.org/wiki/File:JYP-Akatemia_logo.svg | Wikipedia: JYP-Akatemia |
| `teams/fin/jyp-jyvaskyla.webp` | https://en.wikipedia.org/wiki/File:JYP_Jyv%C3%A4skyl%C3%A4_logo.svg | Wikipedia: JYP Jyväskylä |
| `teams/fin/kajaanin-hokki.webp` | https://en.wikipedia.org/wiki/File:Kajaanin_Hokki_logo.svg | Wikipedia: Kajaanin Hokki |
| `teams/fin/kalpa.webp` | https://en.wikipedia.org/wiki/File:KalPa_logo.svg | Wikipedia: KalPa |
| `teams/fin/karhu-kissat.webp` | https://en.wikipedia.org/wiki/File:Karhu-Kissat_ice_hockey_club.png | Wikipedia: Karhu-Kissat |
| `teams/fin/keupa-ht.webp` | https://en.wikipedia.org/wiki/File:KeuPa_HT_logo.svg | Wikipedia: KeuPa HT |
| `teams/fin/kiekko-espoo.webp` | https://en.wikipedia.org/wiki/File:Kiekko-Espoo_logo_2021.png | Wikipedia: Kiekko-Espoo |
| `teams/fin/kiekko-vantaa.webp` | https://en.wikipedia.org/wiki/File:Kiekko-Vantaa_logo.svg | Wikipedia: Kiekko-Vantaa |
| `teams/fin/kokkolan-hermes.webp` | https://en.wikipedia.org/wiki/File:Kokkolan_Hermes_ice_hockey_logo.png | Wikipedia: Kokkolan Hermes |
| `teams/fin/koovee-ice-hockey.webp` | https://en.wikipedia.org/wiki/File:Koovee_(ice_hockey_logo).png | Wikipedia: Koovee (ice hockey) |
| `teams/fin/lahti-pelicans.webp` | https://en.wikipedia.org/wiki/File:Lahti_Pelicans_logo.svg | Wikipedia: Lahti Pelicans |
| `teams/fin/mikkelin-jukurit.webp` | https://en.wikipedia.org/wiki/File:Mikkelin_Jukurit_logo.svg | Wikipedia: Mikkelin Jukurit |
| `teams/fin/oulun-karpat.webp` | https://en.wikipedia.org/wiki/File:K%C3%A4rp%C3%A4t_logo.svg | Wikipedia: Oulun Kärpät |
| `teams/fin/peliitat-heinola.webp` | https://en.wikipedia.org/wiki/File:Peliitat_Heinola_logo.svg | Wikipedia: Peliitat Heinola |
| `teams/fin/rauman-lukko.webp` | https://en.wikipedia.org/wiki/File:Rauman_Lukko_logo.svg | Wikipedia: Rauman Lukko |
| `teams/fin/saipa.webp` | https://en.wikipedia.org/wiki/File:Saimaan_Pallo_(SaiPa)_logo.svg | Wikipedia: SaiPa |
| `teams/fin/tappara.webp` | https://en.wikipedia.org/wiki/File:Logo_of_Tappara.svg | Wikipedia: Tappara |
| `teams/fin/tuto-hockey.webp` | https://en.wikipedia.org/wiki/File:TuTo_Hockey_logo.svg | Wikipedia: TUTO Hockey |
| `teams/fin/vaasan-sport.webp` | https://en.wikipedia.org/wiki/File:Vaasan_Sport_logo.svg | Wikipedia: Vaasan Sport |

## teams/fra

| File | Source | Note |
|---|---|---|
| `teams/fra/bruleurs-de-loups.webp` | https://en.wikipedia.org/wiki/File:Br%C3%BBleurs_de_Loups_logo.png | Wikipedia: Brûleurs de Loups |

## teams/ger

| File | Source | Note |
|---|---|---|
| `teams/ger/adler-mannheim.webp` | https://en.wikipedia.org/wiki/File:Adler_Mannheim_Logo.svg | Wikipedia: Adler Mannheim |
| `teams/ger/augsburger-panther.webp` | https://en.wikipedia.org/wiki/File:Augsburger_Panther_logo.svg | Wikipedia: Augsburger Panther |
| `teams/ger/ehc-bayreuth-tigers.webp` | https://en.wikipedia.org/wiki/File:Onesto_Bayreuth_Tigers.png | Wikipedia: EHC Bayreuth Tigers |
| `teams/ger/ehc-red-bull-munchen.webp` | https://en.wikipedia.org/wiki/File:EHC_M%C3%BCnchen_logo.svg | Wikipedia: EHC Red Bull München |
| `teams/ger/eisbaren-berlin.webp` | https://en.wikipedia.org/wiki/File:Eisb%C3%A4ren_Berlin_Logo.svg | Wikipedia: Eisbären Berlin |
| `teams/ger/erc-ingolstadt.webp` | https://en.wikipedia.org/wiki/File:ERC_Ingolstadt.png | Wikipedia: ERC Ingolstadt |
| `teams/ger/ev-landshut.webp` | https://en.wikipedia.org/wiki/File:EVL_Landshut_Eishockey_logo.png | Wikipedia: EV Landshut |
| `teams/ger/kolner-haie.webp` | https://en.wikipedia.org/wiki/File:KEC_Haie.svg | Wikipedia: Kölner Haie |
| `teams/ger/krefeld-pinguine.webp` | https://en.wikipedia.org/wiki/File:Krefeld_Pinguine_logo.svg | Wikipedia: Krefeld Pinguine |
| `teams/ger/ravensburg-towerstars.webp` | https://commons.wikimedia.org/wiki/File:Logo_Ravensburg_Towerstars.svg | Wikipedia: Ravensburg Towerstars |
| `teams/ger/starbulls-rosenheim.webp` | https://en.wikipedia.org/wiki/File:Starbulls_Rosenheim.png | Wikipedia: Starbulls Rosenheim |
| `teams/ger/straubing-tigers.webp` | https://en.wikipedia.org/wiki/File:Straubing_Tigers_logo.svg | Wikipedia: Straubing Tigers |
| `teams/ger/tecart-black-dragons-erfurt.webp` | https://en.wikipedia.org/wiki/File:Black_Dragons_Erfurt_Logo.png | Wikipedia: TecArt Black Dragons Erfurt |

## teams/lat

| File | Source | Note |
|---|---|---|
| `teams/lat/dinamo-riga.webp` | https://en.wikipedia.org/wiki/File:Dinamo_Riga_(2020).svg | Wikipedia: Dinamo Riga |
| `teams/lat/hk-liepaja.webp` | https://en.wikipedia.org/wiki/File:HK_Liep%C4%81ja_logo.png | Wikipedia: HK Liepāja |
| `teams/lat/hk-mogo.webp` | https://en.wikipedia.org/wiki/File:HK_Mogo_Logo1.png | Wikipedia: HK Mogo |
| `teams/lat/hs-riga.webp` | https://en.wikipedia.org/wiki/File:HS_R%C4%ABga_logo.png | Wikipedia: HS Rīga |

## teams/ncaa

| File | Source | Note |
|---|---|---|
| `teams/ncaa/air-force.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2005.png | ESPN Air Force Falcons (dark variant) |
| `teams/ncaa/alaska-anchorage.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/1.png | ESPN Alaska Anchorage Seawolves (dark variant) |
| `teams/ncaa/alaska.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/298.png | ESPN Alaska Nanooks (dark variant) |
| `teams/ncaa/american-international.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2022.png | ESPN American International Yellow Jackets (dark variant) |
| `teams/ncaa/arizona-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/9.png | ESPN Arizona State Sun Devils (dark variant) |
| `teams/ncaa/arizona.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/12.png | ESPN Arizona Wildcats (dark variant) |
| `teams/ncaa/army.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/349.png | ESPN Army Black Knights (dark variant) |
| `teams/ncaa/assumption.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2038.png | ESPN Assumption Greyhounds (dark variant) |
| `teams/ncaa/augsburg.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/124.png | ESPN Augsburg Auggies (dark variant) |
| `teams/ncaa/augustana-sd.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2043.png | ESPN Augustana (SD) Vikings (dark variant) |
| `teams/ncaa/bemidji-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/132.png | ESPN Bemidji State Beavers (dark variant) |
| `teams/ncaa/bentley.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2060.png | ESPN Bentley Falcons (dark variant) |
| `teams/ncaa/bethel-college-minnesota.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2802.png | ESPN Bethel College Minnesota Falcons (dark variant) |
| `teams/ncaa/boston-college.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/103.png | ESPN Boston College Eagles (dark variant) |
| `teams/ncaa/boston-university.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/104.png | ESPN Boston University Terriers (dark variant) |
| `teams/ncaa/bowling-green.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/189.png | ESPN Bowling Green Falcons (dark variant) |
| `teams/ncaa/brockport.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2781.png | ESPN Brockport Golden Eagles (dark variant) |
| `teams/ncaa/brown.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/225.png | ESPN Brown Bears (dark variant) |
| `teams/ncaa/canisius.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2099.png | ESPN Canisius Golden Griffins (dark variant) |
| `teams/ncaa/clarkson.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2137.png | ESPN Clarkson Golden Knights (dark variant) |
| `teams/ncaa/colgate.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2142.png | ESPN Colgate Raiders (dark variant) |
| `teams/ncaa/colorado-college.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2144.png | ESPN Colorado College Tigers (dark variant) |
| `teams/ncaa/concordia-mn.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2152.png | ESPN Concordia (MN) Cobbers (dark variant) |
| `teams/ncaa/cornell.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/172.png | ESPN Cornell Big Red (dark variant) |
| `teams/ncaa/dartmouth.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/159.png | ESPN Dartmouth Big Green (dark variant) |
| `teams/ncaa/denver.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2172.png | ESPN Denver Pioneers (dark variant) |
| `teams/ncaa/fairfield.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2217.png | ESPN Fairfield Badgers (dark variant) |
| `teams/ncaa/ferris-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2222.png | ESPN Ferris State Bulldogs (dark variant) |
| `teams/ncaa/findlay.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2224.png | ESPN Findlay Falcons (dark variant) |
| `teams/ncaa/franklin-pierce.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/112334.png | ESPN FRANKLIN PIERCE (dark variant) |
| `teams/ncaa/harvard.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/108.png | ESPN Harvard Crimson (dark variant) |
| `teams/ncaa/holy-cross.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/107.png | ESPN Holy Cross Crusaders (dark variant) |
| `teams/ncaa/iona.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/314.png | ESPN Iona Gaels (dark variant) |
| `teams/ncaa/lake-superior-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/285.png | ESPN Lake Superior State Lakers (dark variant) |
| `teams/ncaa/liberty.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2335.png | ESPN Liberty Flames (dark variant) |
| `teams/ncaa/lindenwood.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2815.png | ESPN Lindenwood Lions (dark variant) |
| `teams/ncaa/long-island-university.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/110133.png | ESPN Long Island University Sharks (dark variant) |
| `teams/ncaa/maine.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/311.png | ESPN Maine Black Bears (dark variant) |
| `teams/ncaa/massachusetts.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/113.png | ESPN Massachusetts Minutemen (dark variant) |
| `teams/ncaa/mercyhurst.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2385.png | ESPN Mercyhurst Lakers (dark variant) |
| `teams/ncaa/merrimack.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2771.png | ESPN Merrimack Warriors (dark variant) |
| `teams/ncaa/miami-oh.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/193.png | ESPN Miami (OH) RedHawks (dark variant) |
| `teams/ncaa/michigan-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/127.png | ESPN Michigan State Spartans (dark variant) |
| `teams/ncaa/michigan-tech.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2392.png | ESPN Michigan Tech Huskies (dark variant) |
| `teams/ncaa/michigan.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/130.png | ESPN Michigan Wolverines (dark variant) |
| `teams/ncaa/middlebury.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2394.png | ESPN Middlebury Panthers (dark variant) |
| `teams/ncaa/minnesota-duluth.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/134.png | ESPN Minnesota Duluth Bulldogs (dark variant) |
| `teams/ncaa/minnesota-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2364.png | ESPN Minnesota State Mavericks (dark variant) |
| `teams/ncaa/minnesota.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/135.png | ESPN Minnesota Golden Gophers (dark variant) |
| `teams/ncaa/new-hampshire.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/160.png | ESPN New Hampshire Wildcats (dark variant) |
| `teams/ncaa/niagara.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/315.png | ESPN Niagara Purple Eagles (dark variant) |
| `teams/ncaa/north-dakota.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/155.png | ESPN North Dakota Fighting Hawks (dark variant) |
| `teams/ncaa/northeastern.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/111.png | ESPN Northeastern Huskies (dark variant) |
| `teams/ncaa/northern-michigan.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/128.png | ESPN Northern Michigan Wildcats (dark variant) |
| `teams/ncaa/notre-dame.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/87.png | ESPN Notre Dame Fighting Irish (dark variant) |
| `teams/ncaa/ohio-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/194.png | ESPN Ohio State Buckeyes (dark variant) |
| `teams/ncaa/ohio.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/195.png | ESPN Ohio Bobcats (dark variant) |
| `teams/ncaa/omaha.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2437.png | ESPN Omaha Mavericks (dark variant) |
| `teams/ncaa/penn-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/213.png | ESPN Penn State Nittany Lions (dark variant) |
| `teams/ncaa/post.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/430.png | ESPN Post Eagles (dark variant) |
| `teams/ncaa/princeton.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/163.png | ESPN Princeton Tigers (dark variant) |
| `teams/ncaa/providence.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2507.png | ESPN Providence Friars (dark variant) |
| `teams/ncaa/quinnipiac.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2514.png | ESPN Quinnipiac Bobcats (dark variant) |
| `teams/ncaa/rensselaer.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2528.png | ESPN Rensselaer Engineers (dark variant) |
| `teams/ncaa/rit.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/178.png | ESPN RIT Tigers (dark variant) |
| `teams/ncaa/robert-morris.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2523.png | ESPN Robert Morris Colonials (dark variant) |
| `teams/ncaa/sacred-heart.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2529.png | ESPN Sacred Heart Pioneers (dark variant) |
| `teams/ncaa/saint-anselm.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2830.png | ESPN Saint Anselm Hawks (dark variant) |
| `teams/ncaa/saint-michaels.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/260.png | ESPN Saint Michael's Purple Knights (dark variant) |
| `teams/ncaa/st-cloud-state.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2594.png | ESPN St. Cloud State Huskies (dark variant) |
| `teams/ncaa/st-lawrence.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2779.png | ESPN St. Lawrence Saints (dark variant) |
| `teams/ncaa/st-michaels-college.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/127963.png | ESPN St. Michael'S College Purple Knights (dark variant) |
| `teams/ncaa/st-thomas.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2900.png | ESPN St. Thomas Tommies (dark variant) |
| `teams/ncaa/stonehill.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/284.png | ESPN Stonehill Skyhawks (dark variant) |
| `teams/ncaa/suny-potsdam.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/182.png | ESPN SUNY Potsdam SUNY-POTSDAM (dark variant) |
| `teams/ncaa/trine.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2651.png | ESPN Trine Thunder (dark variant) |
| `teams/ncaa/uconn.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/41.png | ESPN UConn Huskies (dark variant) |
| `teams/ncaa/umass-dartmouth.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/379.png | ESPN UMASS DARTMOUTH (dark variant) |
| `teams/ncaa/umass-lowell.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2349.png | ESPN UMass Lowell River Hawks (dark variant) |
| `teams/ncaa/union.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2785.png | ESPN Union Garnet Chargers (dark variant) |
| `teams/ncaa/vermont.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/261.png | ESPN Vermont Catamounts (dark variant) |
| `teams/ncaa/wayne-st.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/131.png | ESPN Wayne St. Falcons (dark variant) |
| `teams/ncaa/western-michigan.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2711.png | ESPN Western Michigan Broncos (dark variant) |
| `teams/ncaa/williams.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2731.png | ESPN Williams Ephs (dark variant) |
| `teams/ncaa/wisconsin-eau-claire.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2738.png | ESPN Wisconsin Eau Claire Blugolds (dark variant) |
| `teams/ncaa/wisconsin-stout.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/2744.png | ESPN Wisconsin Stout Blue Devils (dark variant) |
| `teams/ncaa/wisconsin.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/275.png | ESPN Wisconsin Badgers (dark variant) |
| `teams/ncaa/yale.webp` | https://a.espncdn.com/i/teamlogos/ncaa/500-dark/43.png | ESPN Yale Bulldogs (dark variant) |

## teams/nor

| File | Source | Note |
|---|---|---|
| `teams/nor/frisk-asker.webp` | https://en.wikipedia.org/wiki/File:Frisk_Asker.PNG | Wikipedia: Frisk Asker |
| `teams/nor/manglerud-star-ishockey.webp` | https://en.wikipedia.org/wiki/File:Manglerud_Star_Ishockey.png | Wikipedia: Manglerud Star Ishockey |
| `teams/nor/sparta-warriors.webp` | https://en.wikipedia.org/wiki/File:Sparta_Warriors_logo.png | Wikipedia: Sparta Warriors |
| `teams/nor/valerenga-ishockey.webp` | https://en.wikipedia.org/wiki/File:VIFhockeylogo.png | Wikipedia: Vålerenga Ishockey |

## teams/ohl

| File | Source | Note |
|---|---|---|
| `teams/ohl/barrie-colts-2000.webp` | https://assets.leaguestat.com/ohl/logos/7.png | HockeyTech/LeagueStat OHL team 7 logo, seasons 20002001-20182019 |
| `teams/ohl/barrie-colts-2019.webp` | https://assets.leaguestat.com/ohl/logos/7_68.png | HockeyTech/LeagueStat OHL team 7 logo, seasons 20192020-20222023 |
| `teams/ohl/barrie-colts-2023.webp` | https://assets.leaguestat.com/ohl/logos/7.png | HockeyTech/LeagueStat OHL team 7 logo, seasons 20232024-20262027 |
| `teams/ohl/erie-otters-2000.webp` | https://assets.leaguestat.com/ohl/logos/8.png | HockeyTech/LeagueStat OHL team 8 logo, seasons 20002001-20262027 |
| `teams/ohl/guelph-storm-2000.webp` | https://assets.leaguestat.com/ohl/logos/9.png | HockeyTech/LeagueStat OHL team 9 logo, seasons 20002001-20262027 |
| `teams/ohl/hamilton-bulldogs-2000.webp` | https://assets.leaguestat.com/ohl/logos/1.png | HockeyTech/LeagueStat OHL team 1 logo, seasons 20002001-20262027 |
| `teams/ohl/kingston-frontenacs-2000.webp` | https://assets.leaguestat.com/ohl/logos/2.png | HockeyTech/LeagueStat OHL team 2 logo, seasons 20002001-20112012 |
| `teams/ohl/kingston-frontenacs-2012.webp` | https://assets.leaguestat.com/ohl/logos/2_46.jpg | HockeyTech/LeagueStat OHL team 2 logo, seasons 20122013-20122013 |
| `teams/ohl/kingston-frontenacs-2013.webp` | https://assets.leaguestat.com/ohl/logos/2.png | HockeyTech/LeagueStat OHL team 2 logo, seasons 20132014-20262027 |
| `teams/ohl/kitchener-rangers-2000.webp` | https://assets.leaguestat.com/ohl/logos/10.png | HockeyTech/LeagueStat OHL team 10 logo, seasons 20002001-20262027 |
| `teams/ohl/london-knights-2000.webp` | https://assets.leaguestat.com/ohl/logos/14.png | HockeyTech/LeagueStat OHL team 14 logo, seasons 20002001-20262027 |
| `teams/ohl/mississauga-steelheads-2012.webp` | https://assets.leaguestat.com/ohl/logos/18_46.jpg | HockeyTech/LeagueStat OHL team 18 logo, seasons 20122013-20122013 |
| `teams/ohl/mississauga-steelheads-2013.webp` | https://assets.leaguestat.com/ohl/logos/18.jpg | HockeyTech/LeagueStat OHL team 18 logo, seasons 20132014-20262027 |
| `teams/ohl/niagara-icedogs-2007.webp` | https://assets.leaguestat.com/ohl/logos/20_32.jpg | HockeyTech/LeagueStat OHL team 20 logo, seasons 20072008-20072008 |
| `teams/ohl/niagara-icedogs-2008.webp` | https://assets.leaguestat.com/ohl/logos/20.jpg | HockeyTech/LeagueStat OHL team 20 logo, seasons 20082009-20182019 |
| `teams/ohl/niagara-icedogs-2019.webp` | https://assets.leaguestat.com/ohl/logos/20_68.png | HockeyTech/LeagueStat OHL team 20 logo, seasons 20192020-20222023 |
| `teams/ohl/niagara-icedogs-2023.webp` | https://assets.leaguestat.com/ohl/logos/20.jpg | HockeyTech/LeagueStat OHL team 20 logo, seasons 20232024-20262027 |
| `teams/ohl/north-bay-battalion-2000.webp` | https://assets.leaguestat.com/ohl/logos/19.png | HockeyTech/LeagueStat OHL team 19 logo, seasons 20002001-20262027 |
| `teams/ohl/oshawa-generals-2000.webp` | https://assets.leaguestat.com/ohl/logos/4.png | HockeyTech/LeagueStat OHL team 4 logo, seasons 20002001-20262027 |
| `teams/ohl/ottawa-67s-2000.webp` | https://assets.leaguestat.com/ohl/logos/5.png | HockeyTech/LeagueStat OHL team 5 logo, seasons 20002001-20262027 |
| `teams/ohl/owen-sound-attack-2000.webp` | https://assets.leaguestat.com/ohl/logos/11_11.jpg | HockeyTech/LeagueStat OHL team 11 logo, seasons 20002001-20102011 |
| `teams/ohl/owen-sound-attack-2011.webp` | https://assets.leaguestat.com/ohl/logos/11_44.jpg | HockeyTech/LeagueStat OHL team 11 logo, seasons 20112012-20112012 |
| `teams/ohl/owen-sound-attack-2012.webp` | https://assets.leaguestat.com/ohl/logos/11.png | HockeyTech/LeagueStat OHL team 11 logo, seasons 20122013-20262027 |
| `teams/ohl/peterborough-petes-2000.webp` | https://assets.leaguestat.com/ohl/logos/6.png | HockeyTech/LeagueStat OHL team 6 logo, seasons 20002001-20262027 |
| `teams/ohl/plymouth-whalers-2000.webp` | https://assets.leaguestat.com/ohl/logos/13.png | HockeyTech/LeagueStat OHL team 13 logo, seasons 20002001-20262027 |
| `teams/ohl/saginaw-spirit-2002.webp` | https://assets.leaguestat.com/ohl/logos/34.png | HockeyTech/LeagueStat OHL team 34 logo, seasons 20022003-20262027 |
| `teams/ohl/sarnia-sting-2000.webp` | https://assets.leaguestat.com/ohl/logos/15.png | HockeyTech/LeagueStat OHL team 15 logo, seasons 20002001-20262027 |
| `teams/ohl/soo-greyhounds-2000.webp` | https://assets.leaguestat.com/ohl/logos/16.png | HockeyTech/LeagueStat OHL team 16 logo, seasons 20002001-20262027 |
| `teams/ohl/st-michaels-majors.webp` | https://en.wikipedia.org/wiki/Toronto_St._Michael%27s_Majors | Wikipedia infobox logo |
| `teams/ohl/sudbury-wolves-2000.webp` | https://assets.leaguestat.com/ohl/logos/12.png | HockeyTech/LeagueStat OHL team 12 logo, seasons 20002001-20262027 |
| `teams/ohl/windsor-spitfires-2000.webp` | https://assets.leaguestat.com/ohl/logos/17.png | HockeyTech/LeagueStat OHL team 17 logo, seasons 20002001-20262027 |

## teams/prep

| File | Source | Note |
|---|---|---|
| `teams/prep/berkshire-school.webp` | https://commons.wikimedia.org/wiki/File:Berkshire_School_seal_green.jpg | Wikipedia: Berkshire School |
| `teams/prep/berwick-academy-maine.webp` | https://commons.wikimedia.org/wiki/File:Berwick_Crest.jpg | Wikipedia: Berwick Academy (Maine) |
| `teams/prep/blaine-high-school-minnesota.webp` | https://en.wikipedia.org/wiki/File:Blaine_High_School_(Minnesota)_logo.jpg | Wikipedia: Blaine High School (Minnesota) |
| `teams/prep/brother-rice-high-school-chicago.webp` | https://en.wikipedia.org/wiki/File:Brother_Rice_logo.png | Wikipedia: Brother Rice High School (Chicago) |
| `teams/prep/burnsville-high-school.webp` | https://en.wikipedia.org/wiki/File:BurnsvilleBlaze.png | Wikipedia: Burnsville High School |
| `teams/prep/cathedral-high-school-st-cloud-minnesota.webp` | https://en.wikipedia.org/wiki/File:Cathedral_High_School_(St._Cloud,_Minnesota)_logo.png | Wikipedia: Cathedral High School (St. Cloud, Minnesota) |
| `teams/prep/cretin-derham-hall-high-school.webp` | https://en.wikipedia.org/wiki/File:Cretin-Derham_Hall_High_School_(emblem).png | Wikipedia: Cretin-Derham Hall High School |
| `teams/prep/cushing-academy.webp` | https://commons.wikimedia.org/wiki/File:Cushing_Academy_school_seal.jpg | Wikipedia: Cushing Academy |
| `teams/prep/deerfield-academy.webp` | https://en.wikipedia.org/wiki/File:Deerfield_Academy_seal.png | Wikipedia: Deerfield Academy |
| `teams/prep/eden-prairie-high-school.webp` | https://en.wikipedia.org/wiki/File:Eden_Prairie_Eagles_Logo.png | Wikipedia: Eden Prairie High School |
| `teams/prep/edina-high-school.webp` | https://en.wikipedia.org/wiki/File:Edina_High_School_logo.jpg | Wikipedia: Edina High School |
| `teams/prep/hershey-high-school.webp` | https://en.wikipedia.org/wiki/File:Hershey_High_School_logo.png | Wikipedia: Hershey High School |
| `teams/prep/lawrenceville-school.webp` | https://en.wikipedia.org/wiki/File:Lawrenceville_School_seal.png | Wikipedia: Lawrenceville School |
| `teams/prep/malvern-preparatory-school.webp` | https://commons.wikimedia.org/wiki/File:Malvern_Preparatory_School_seal.jpg | Wikipedia: Malvern Preparatory School |
| `teams/prep/minnetonka-high-school.webp` | https://commons.wikimedia.org/wiki/File:Minnetonka_M_Logo.jpg | Wikipedia: Minnetonka High School |
| `teams/prep/ridley-college-ontario.webp` | https://commons.wikimedia.org/wiki/File:RidleyCollegeCoatOfArms.png | Wikipedia: Ridley College (Ontario) |
| `teams/prep/roxbury-latin-school.webp` | https://en.wikipedia.org/wiki/File:Roxbury_Latin_School_coa.png | Wikipedia: Roxbury Latin School |
| `teams/prep/saint-sebastians-school.webp` | https://en.wikipedia.org/wiki/File:St._Sebastian%27S_School_Seal.png | Wikipedia: Saint Sebastian's School |
| `teams/prep/santa-margarita-catholic-high-school.webp` | https://commons.wikimedia.org/wiki/File:SMlogo.png | Wikipedia: Santa Margarita Catholic High School |
| `teams/prep/shattuck-saint-marys-school.webp` | https://en.wikipedia.org/wiki/File:Shattuck-Saint_Mary%27s_Logo.svg | Wikipedia: Shattuck-Saint Mary's School |
| `teams/prep/st-andrews-college-aurora.webp` | https://en.wikipedia.org/wiki/File:SAC_emblem.jpg | Wikipedia: St. Andrew's College, Aurora |
| `teams/prep/st-josephs-preparatory-school.webp` | https://en.wikipedia.org/wiki/File:SJPrepLogoSmall.PNG | Wikipedia: St. Joseph's Preparatory School |
| `teams/prep/thayer-academy.webp` | https://commons.wikimedia.org/wiki/File:Thayer_Academy_Seal.png | Wikipedia: Thayer Academy |
| `teams/prep/the-frederick-gunn-school.webp` | https://en.wikipedia.org/wiki/File:The_Frederick_Gunn_School_new_logo.png | Wikipedia: The Frederick Gunn School |

## teams/qmjhl

| File | Source | Note |
|---|---|---|
| `teams/qmjhl/acadie-bathurst-titan-2000.webp` | https://assets.leaguestat.com/lhjmq/logos/2_156.jpg | HockeyTech/LeagueStat LHJMQ team 2 logo, seasons 20002001-20132014 |
| `teams/qmjhl/acadie-bathurst-titan-2014.webp` | https://assets.leaguestat.com/lhjmq/logos/2_178.jpg | HockeyTech/LeagueStat LHJMQ team 2 logo, seasons 20142015-20152016 |
| `teams/qmjhl/acadie-bathurst-titan-2016.webp` | https://assets.leaguestat.com/lhjmq/logos/2_184.png | HockeyTech/LeagueStat LHJMQ team 2 logo, seasons 20162017-20242025 |
| `teams/qmjhl/baie-comeau-drakkar-2012.webp` | https://assets.leaguestat.com/lhjmq/logos/16.png | HockeyTech/LeagueStat LHJMQ team 16 logo, seasons 20122013-20262027 |
| `teams/qmjhl/blainville-boisbriand-armada-2011.webp` | https://assets.leaguestat.com/lhjmq/logos/19.png | HockeyTech/LeagueStat LHJMQ team 19 logo, seasons 20112012-20262027 |
| `teams/qmjhl/cape-breton-screaming-eagles-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/3.jpg | HockeyTech/LeagueStat LHJMQ team 3 logo, seasons 20102011-20102011 |
| `teams/qmjhl/cape-breton-screaming-eagles-2011.webp` | https://assets.leaguestat.com/lhjmq/logos/3_168.jpg | HockeyTech/LeagueStat LHJMQ team 3 logo, seasons 20112012-20112012 |
| `teams/qmjhl/cape-breton-screaming-eagles-2012.webp` | https://assets.leaguestat.com/lhjmq/logos/3.jpg | HockeyTech/LeagueStat LHJMQ team 3 logo, seasons 20122013-20262027 |
| `teams/qmjhl/charlottetown-islanders-2013.webp` | https://assets.leaguestat.com/lhjmq/logos/7_175.jpg | HockeyTech/LeagueStat LHJMQ team 7 logo, seasons 20132014-20132014 |
| `teams/qmjhl/charlottetown-islanders-2014.webp` | https://assets.leaguestat.com/lhjmq/logos/7.png | HockeyTech/LeagueStat LHJMQ team 7 logo, seasons 20142015-20262027 |
| `teams/qmjhl/chicoutimi-sagueneens-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/10.png | HockeyTech/LeagueStat LHJMQ team 10 logo, seasons 20102011-20262027 |
| `teams/qmjhl/drummondville-voltigeurs-2005.webp` | https://assets.leaguestat.com/lhjmq/logos/14_90.jpg | HockeyTech/LeagueStat LHJMQ team 14 logo, seasons 20052006-20092010 |
| `teams/qmjhl/drummondville-voltigeurs-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/14_82.png | HockeyTech/LeagueStat LHJMQ team 14 logo, seasons 20102011-20102011 |
| `teams/qmjhl/drummondville-voltigeurs-2011.webp` | https://assets.leaguestat.com/lhjmq/logos/14.png | HockeyTech/LeagueStat LHJMQ team 14 logo, seasons 20112012-20172018 |
| `teams/qmjhl/drummondville-voltigeurs-2018.webp` | https://assets.leaguestat.com/lhjmq/logos/14_190.png | HockeyTech/LeagueStat LHJMQ team 14 logo, seasons 20182019-20212022 |
| `teams/qmjhl/drummondville-voltigeurs-2022.webp` | https://assets.leaguestat.com/lhjmq/logos/14.png | HockeyTech/LeagueStat LHJMQ team 14 logo, seasons 20222023-20262027 |
| `teams/qmjhl/gatineau-olympiques-2003.webp` | https://assets.leaguestat.com/lhjmq/logos/12_86.jpg | HockeyTech/LeagueStat LHJMQ team 12 logo, seasons 20032004-20072008 |
| `teams/qmjhl/gatineau-olympiques-2008.webp` | https://assets.leaguestat.com/lhjmq/logos/12_162.jpg | HockeyTech/LeagueStat LHJMQ team 12 logo, seasons 20082009-20092010 |
| `teams/qmjhl/gatineau-olympiques-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/12.png | HockeyTech/LeagueStat LHJMQ team 12 logo, seasons 20102011-20102011 |
| `teams/qmjhl/gatineau-olympiques-2011.webp` | https://assets.leaguestat.com/lhjmq/logos/12_168.jpg | HockeyTech/LeagueStat LHJMQ team 12 logo, seasons 20112012-20112012 |
| `teams/qmjhl/gatineau-olympiques-2012.webp` | https://assets.leaguestat.com/lhjmq/logos/12.png | HockeyTech/LeagueStat LHJMQ team 12 logo, seasons 20122013-20152016 |
| `teams/qmjhl/gatineau-olympiques-2016.webp` | https://assets.leaguestat.com/lhjmq/logos/12_184.png | HockeyTech/LeagueStat LHJMQ team 12 logo, seasons 20162017-20162017 |
| `teams/qmjhl/gatineau-olympiques-2017.webp` | https://assets.leaguestat.com/lhjmq/logos/12.png | HockeyTech/LeagueStat LHJMQ team 12 logo, seasons 20172018-20262027 |
| `teams/qmjhl/halifax-mooseheads-2000.webp` | https://assets.leaguestat.com/lhjmq/logos/5_156.jpg | HockeyTech/LeagueStat LHJMQ team 5 logo, seasons 20002001-20092010 |
| `teams/qmjhl/halifax-mooseheads-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/5.png | HockeyTech/LeagueStat LHJMQ team 5 logo, seasons 20102011-20262027 |
| `teams/qmjhl/lewiston-maineiacs-2003.webp` | https://assets.leaguestat.com/lhjmq/logos/4_86.jpg | HockeyTech/LeagueStat LHJMQ team 4 logo, seasons 20032004-20102011 |
| `teams/qmjhl/moncton-wildcats-2000.webp` | https://assets.leaguestat.com/lhjmq/logos/1_156.jpg | HockeyTech/LeagueStat LHJMQ team 1 logo, seasons 20002001-20092010 |
| `teams/qmjhl/moncton-wildcats-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/1.png | HockeyTech/LeagueStat LHJMQ team 1 logo, seasons 20102011-20262027 |
| `teams/qmjhl/montreal-junior-2008.webp` | https://assets.leaguestat.com/lhjmq/logos/19_162.jpg | HockeyTech/LeagueStat LHJMQ team 19 logo, seasons 20082009-20082009 |
| `teams/qmjhl/montreal-junior-2009.webp` | https://assets.leaguestat.com/lhjmq/logos/19_164.jpg | HockeyTech/LeagueStat LHJMQ team 19 logo, seasons 20092010-20092010 |
| `teams/qmjhl/newfoundland-regiment-2025.webp` | https://assets.leaguestat.com/lhjmq/logos/2_211.png | HockeyTech/LeagueStat LHJMQ team 2 logo, seasons 20252026-20262027 |
| `teams/qmjhl/pei-rocket-2003.webp` | https://assets.leaguestat.com/lhjmq/logos/7_86.jpg | HockeyTech/LeagueStat LHJMQ team 7 logo, seasons 20032004-20122013 |
| `teams/qmjhl/quebec-remparts-2006.webp` | https://assets.leaguestat.com/lhjmq/logos/9_104.jpg | HockeyTech/LeagueStat LHJMQ team 9 logo, seasons 20062007-20072008 |
| `teams/qmjhl/quebec-remparts-2008.webp` | https://assets.leaguestat.com/lhjmq/logos/9_162.jpg | HockeyTech/LeagueStat LHJMQ team 9 logo, seasons 20082009-20092010 |
| `teams/qmjhl/quebec-remparts-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/9_82.jpg | HockeyTech/LeagueStat LHJMQ team 9 logo, seasons 20102011-20122013 |
| `teams/qmjhl/quebec-remparts-2013.webp` | https://assets.leaguestat.com/lhjmq/logos/9_175.jpg | HockeyTech/LeagueStat LHJMQ team 9 logo, seasons 20132014-20132014 |
| `teams/qmjhl/quebec-remparts-2014.webp` | https://assets.leaguestat.com/lhjmq/logos/9.png | HockeyTech/LeagueStat LHJMQ team 9 logo, seasons 20142015-20262027 |
| `teams/qmjhl/rimouski-oceanic-2000.webp` | https://assets.leaguestat.com/lhjmq/logos/18_156.jpg | HockeyTech/LeagueStat LHJMQ team 18 logo, seasons 20002001-20092010 |
| `teams/qmjhl/rimouski-oceanic-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/18.png | HockeyTech/LeagueStat LHJMQ team 18 logo, seasons 20102011-20122013 |
| `teams/qmjhl/rimouski-oceanic-2013.webp` | https://assets.leaguestat.com/lhjmq/logos/18_175.jpg | HockeyTech/LeagueStat LHJMQ team 18 logo, seasons 20132014-20152016 |
| `teams/qmjhl/rimouski-oceanic-2016.webp` | https://assets.leaguestat.com/lhjmq/logos/18.png | HockeyTech/LeagueStat LHJMQ team 18 logo, seasons 20162017-20262027 |
| `teams/qmjhl/rouyn-noranda-huskies-2006.webp` | https://assets.leaguestat.com/lhjmq/logos/11_104.jpg | HockeyTech/LeagueStat LHJMQ team 11 logo, seasons 20062007-20092010 |
| `teams/qmjhl/rouyn-noranda-huskies-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/11.png | HockeyTech/LeagueStat LHJMQ team 11 logo, seasons 20102011-20262027 |
| `teams/qmjhl/saint-john-sea-dogs-2005.webp` | https://assets.leaguestat.com/lhjmq/logos/8_90.jpg | HockeyTech/LeagueStat LHJMQ team 8 logo, seasons 20052006-20092010 |
| `teams/qmjhl/saint-john-sea-dogs-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/8.png | HockeyTech/LeagueStat LHJMQ team 8 logo, seasons 20102011-20262027 |
| `teams/qmjhl/shawinigan-cataractes-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/13.png | HockeyTech/LeagueStat LHJMQ team 13 logo, seasons 20102011-20262027 |
| `teams/qmjhl/sherbrooke-phoenix-2012.webp` | https://assets.leaguestat.com/lhjmq/logos/60.png | HockeyTech/LeagueStat LHJMQ team 60 logo, seasons 20122013-20262027 |
| `teams/qmjhl/val-dor-foreurs-2000.webp` | https://assets.leaguestat.com/lhjmq/logos/15_156.jpg | HockeyTech/LeagueStat LHJMQ team 15 logo, seasons 20002001-20072008 |
| `teams/qmjhl/val-dor-foreurs-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/15.png | HockeyTech/LeagueStat LHJMQ team 15 logo, seasons 20102011-20262027 |
| `teams/qmjhl/victoriaville-tigres-2000.webp` | https://assets.leaguestat.com/lhjmq/logos/17_156.jpg | HockeyTech/LeagueStat LHJMQ team 17 logo, seasons 20002001-20092010 |
| `teams/qmjhl/victoriaville-tigres-2010.webp` | https://assets.leaguestat.com/lhjmq/logos/17.png | HockeyTech/LeagueStat LHJMQ team 17 logo, seasons 20102011-20262027 |

## teams/rus

| File | Source | Note |
|---|---|---|
| `teams/rus/ak-bars-kazan.webp` | https://en.wikipedia.org/wiki/File:Ak_Bars_Kazan_logo.svg | Wikipedia: Ak Bars Kazan |
| `teams/rus/amur-khabarovsk.webp` | https://en.wikipedia.org/wiki/File:Amur_Khabarovsk_Logo.png | Wikipedia: Amur Khabarovsk |
| `teams/rus/amurskie-tigry.webp` | https://ru.wikipedia.org/wiki/Амурские_тигры | Wikipedia infobox logo |
| `teams/rus/avangard-omsk.webp` | https://en.wikipedia.org/wiki/File:Avangard_Omsk_logo.svg | Wikipedia: Avangard Omsk |
| `teams/rus/avto.webp` | https://ru.wikipedia.org/wiki/Авто_(хоккейный_клуб) | Wikipedia infobox logo |
| `teams/rus/avtomobilist-yekaterinburg.webp` | https://en.wikipedia.org/wiki/File:Avtomobilist_Yekaterinburg_Logo.png | Wikipedia: Avtomobilist Yekaterinburg |
| `teams/rus/barys-astana.webp` | https://en.wikipedia.org/wiki/File:Barys_Astana_official_logo.png | Wikipedia: Barys Astana |
| `teams/rus/belye-medvedi.webp` | https://ru.wikipedia.org/wiki/Белые_медведи_(хоккейный_клуб,_Челябинск) | Wikipedia infobox logo |
| `teams/rus/chaika.webp` | https://ru.wikipedia.org/wiki/Чайка_(хоккейный_клуб) | Wikipedia infobox logo |
| `teams/rus/dinamo-riga.webp` | https://en.wikipedia.org/wiki/File:Dinamo_Riga_(2020).svg | Wikipedia: Dinamo Riga |
| `teams/rus/dizel-penza.webp` | https://en.wikipedia.org/wiki/File:Dizel_Penza_logo.png | Wikipedia: Dizel Penza |
| `teams/rus/gornyak-ugmk.webp` | https://en.wikipedia.org/wiki/File:HC_Gornyak_Uchaly_logo_2019.png | Wikipedia: Gornyak-UGMK |
| `teams/rus/hc-cska-moscow.webp` | https://commons.wikimedia.org/wiki/File:CSKA_Moscow_logo.svg | Wikipedia: HC CSKA Moscow |
| `teams/rus/hc-dinamo-minsk.webp` | https://en.wikipedia.org/wiki/File:HC_Dinamo_Minsk_logo.png | Wikipedia: HC Dinamo Minsk |
| `teams/rus/hc-donbass.webp` | https://en.wikipedia.org/wiki/File:HC_Donbass.png | Wikipedia: HC Donbass |
| `teams/rus/hc-dynamo-moscow.webp` | https://commons.wikimedia.org/wiki/File:HC_Dynamo_Moscow_Logo_2019.svg | Wikipedia: HC Dynamo Moscow |
| `teams/rus/hc-lada-togliatti.webp` | https://en.wikipedia.org/wiki/File:HC_Lada_Togliatti_logo.png | Wikipedia: HC Lada Togliatti |
| `teams/rus/hc-neftekhimik-nizhnekamsk.webp` | https://en.wikipedia.org/wiki/File:HC_Neftekhimik_Nizhnekamsk_logo.svg | Wikipedia: HC Neftekhimik Nizhnekamsk |
| `teams/rus/hc-ryazan.webp` | https://en.wikipedia.org/wiki/File:Ryazan-VDV_logo.png | Wikipedia: HC Ryazan |
| `teams/rus/hc-sibir-novosibirsk.webp` | https://en.wikipedia.org/wiki/File:HC_Sibir_Novosibirsk_logo.png | Wikipedia: HC Sibir Novosibirsk |
| `teams/rus/hc-sochi.webp` | https://en.wikipedia.org/wiki/File:HC_Sochi_Logo_2024.png | Wikipedia: HC Sochi |
| `teams/rus/hc-spartak-moscow.webp` | https://en.wikipedia.org/wiki/File:HC_Spartak_Moscow_logo.svg | Wikipedia: HC Spartak Moscow |
| `teams/rus/hc-vityaz.webp` | https://en.wikipedia.org/wiki/File:Vityaz_Chekhov_Logo.svg | Wikipedia: HC Vityaz |
| `teams/rus/hc-yugra.webp` | https://en.wikipedia.org/wiki/File:HC_Yugra_logo.png | Wikipedia: HC Yugra |
| `teams/rus/irbis.webp` | https://ru.wikipedia.org/wiki/Ирбис_(хоккейный_клуб) | Wikipedia infobox logo |
| `teams/rus/jokerit.webp` | https://en.wikipedia.org/wiki/File:Jokerit_logo_2023.png | Wikipedia: Jokerit |
| `teams/rus/khimik-voskresensk-2005.webp` | https://en.wikipedia.org/wiki/File:Khimik_Voskresensk_logo.png | Wikipedia: Khimik Voskresensk (2005) |
| `teams/rus/khimik-voskresensk.webp` | https://en.wikipedia.org/wiki/File:Atlant_Moscow_Oblast.svg | Wikipedia: Khimik Voskresensk |
| `teams/rus/krasnaya-armiya.webp` | https://ru.wikipedia.org/wiki/Красная_армия_(хоккейный_клуб) | Wikipedia infobox logo |
| `teams/rus/kunlun-red-star.webp` | https://en.wikipedia.org/wiki/File:HC_Kunlun_Red_Star_logo.png | Wikipedia: Kunlun Red Star |
| `teams/rus/kuznetskie-medvedi.webp` | https://ru.wikipedia.org/wiki/Кузнецкие_медведи | Wikipedia infobox logo |
| `teams/rus/loko-76.webp` | https://ru.wikipedia.org/wiki/Локо-76 | Wikipedia infobox logo |
| `teams/rus/loko.webp` | https://ru.wikipedia.org/wiki/Локо_(хоккейный_клуб) | Wikipedia infobox logo |
| `teams/rus/lokomotiv-yaroslavl.webp` | https://en.wikipedia.org/wiki/File:Lokomotiv_Yaroslavl_Logo.svg | Wikipedia: Lokomotiv Yaroslavl |
| `teams/rus/mamonty-yugry.webp` | https://ru.wikipedia.org/wiki/Мамонты_Югры | Wikipedia infobox logo |
| `teams/rus/metallurg-magnitogorsk.webp` | https://en.wikipedia.org/wiki/File:HC_Metallurg_Magnitogorsk.png | Wikipedia: Metallurg Magnitogorsk |
| `teams/rus/metallurg-novokuznetsk.webp` | https://en.wikipedia.org/wiki/File:Metallurg_Novokuznetsk_logo.png | Wikipedia: Metallurg Novokuznetsk |
| `teams/rus/mhk-spartak.webp` | https://ru.wikipedia.org/wiki/Спартак_(молодёжный_хоккейный_клуб) | Wikipedia infobox logo |
| `teams/rus/omskie-krylia.webp` | https://ru.wikipedia.org/wiki/Омские_крылья | Wikipedia infobox logo |
| `teams/rus/omskie-yastreby.webp` | https://ru.wikipedia.org/wiki/Омские_ястребы | Wikipedia infobox logo |
| `teams/rus/reaktor.webp` | https://ru.wikipedia.org/wiki/Реактор_(хоккейный_клуб) | Wikipedia infobox logo |
| `teams/rus/salavat-yulaev-ufa.webp` | https://en.wikipedia.org/wiki/File:Salavat_Yulaev_Ufa_logo.svg | Wikipedia: Salavat Yulaev Ufa |
| `teams/rus/severstal-cherepovets.webp` | https://en.wikipedia.org/wiki/File:Severstal_Cherepovets_logo.svg | Wikipedia: Severstal Cherepovets |
| `teams/rus/ska-1946.webp` | https://ru.wikipedia.org/wiki/СКА-1946 | Wikipedia infobox logo |
| `teams/rus/ska-saint-petersburg.webp` | https://en.wikipedia.org/wiki/File:HC_SKA_logo_2025.svg | Wikipedia: SKA Saint Petersburg |
| `teams/rus/sokol-krasnoyarsk.webp` | https://en.wikipedia.org/wiki/File:Sokol_Krasnoyarsk_logo.png | Wikipedia: Sokol Krasnoyarsk |
| `teams/rus/stalnye-lisy.webp` | https://ru.wikipedia.org/wiki/Стальные_лисы | Wikipedia infobox logo |
| `teams/rus/tolpar.webp` | https://ru.wikipedia.org/wiki/Толпар | Wikipedia infobox logo |
| `teams/rus/toros-neftekamsk.webp` | https://en.wikipedia.org/wiki/File:Toros_Neftekamsk_logo.png | Wikipedia: Toros Neftekamsk |
| `teams/rus/torpedo-nizhny-novgorod.webp` | https://en.wikipedia.org/wiki/File:TorpedoNovgorodlogo.png | Wikipedia: Torpedo Nizhny Novgorod |
| `teams/rus/traktor-chelyabinsk.webp` | https://en.wikipedia.org/wiki/File:Traktor_Chelyabinsk_logo.svg | Wikipedia: Traktor Chelyabinsk |
| `teams/rus/yermak-angarsk.webp` | https://en.wikipedia.org/wiki/File:Ermak_Angarsk.png | Wikipedia: Yermak Angarsk |
| `teams/rus/yuzhny-ural-orsk.webp` | https://en.wikipedia.org/wiki/File:Yuzhny_Ural_Orsk_logo.png | Wikipedia: Yuzhny Ural Orsk |

## teams/sui

| File | Source | Note |
|---|---|---|
| `teams/sui/ehc-biel.webp` | https://en.wikipedia.org/wiki/File:EHC_Biel_logo.svg | Wikipedia: EHC Biel |
| `teams/sui/ehc-kloten.webp` | https://en.wikipedia.org/wiki/File:Kloten_Flyers_logo.svg | Wikipedia: EHC Kloten |
| `teams/sui/ehc-olten.webp` | https://en.wikipedia.org/wiki/File:EHC_Olten_logo.svg | Wikipedia: EHC Olten |
| `teams/sui/ev-zug.webp` | https://en.wikipedia.org/wiki/File:EV_Zug_logo.svg | Wikipedia: EV Zug |
| `teams/sui/gck-lions.webp` | https://en.wikipedia.org/wiki/File:GCK_Lions_logo.png | Wikipedia: GCK Lions |
| `teams/sui/hc-ambri-piotta.webp` | https://commons.wikimedia.org/wiki/File:HC_Ambr%C3%AC-Piotta_svg_logo.svg | Wikipedia: HC Ambrì-Piotta |
| `teams/sui/hc-davos.webp` | https://en.wikipedia.org/wiki/File:HC_Davos_logo.svg | Wikipedia: HC Davos |
| `teams/sui/hc-fribourg-gotteron.webp` | https://en.wikipedia.org/wiki/File:HC_Fribourg-Gott%C3%A9ron_logo.svg | Wikipedia: HC Fribourg-Gottéron |
| `teams/sui/hc-lugano.webp` | https://commons.wikimedia.org/wiki/File:HCL_Black_Logo_No_BG.png | Wikipedia: HC Lugano |
| `teams/sui/hc-thurgau.webp` | https://en.wikipedia.org/wiki/File:HC_Thurgau_logo.png | Wikipedia: HC Thurgau |
| `teams/sui/lausanne-hc.webp` | https://en.wikipedia.org/wiki/File:Lausanne_HC_logo.svg | Wikipedia: Lausanne HC |
| `teams/sui/neuchatel-hockey-academy.webp` | https://en.wikipedia.org/wiki/File:Neuch%C3%A2tel_Hockey_Academy_logo_2022.png | Wikipedia: Neuchâtel Hockey Academy |
| `teams/sui/sc-bern.webp` | https://en.wikipedia.org/wiki/File:SC_Bern_logo.svg | Wikipedia: SC Bern |
| `teams/sui/sc-herisau.webp` | https://en.wikipedia.org/wiki/File:SC_Herisau_logo.png | Wikipedia: SC Herisau |
| `teams/sui/sc-rapperswil-jona-lakers.webp` | https://commons.wikimedia.org/wiki/File:Logo_SC_Rapperswil-Jona_Lakers.svg | Wikipedia: SC Rapperswil-Jona Lakers |
| `teams/sui/scl-tigers.webp` | https://en.wikipedia.org/wiki/File:SCL_Tigers_logo.svg | Wikipedia: SCL Tigers |
| `teams/sui/zsc-lions.webp` | https://en.wikipedia.org/wiki/File:ZSC_Lions_logo.svg | Wikipedia: ZSC Lions |

## teams/svk

| File | Source | Note |
|---|---|---|
| `teams/svk/bratislava-capitals.webp` | https://en.wikipedia.org/wiki/File:Bratislava_Capitals_logo.png | Wikipedia: Bratislava Capitals |
| `teams/svk/hc-07-detva.webp` | https://en.wikipedia.org/wiki/File:HC_07_Detva_logo.png | Wikipedia: HC 07 Detva |
| `teams/svk/hc-kosice.webp` | https://en.wikipedia.org/wiki/File:HC_Ko%C5%A1ice_logo.svg | Wikipedia: HC Košice |
| `teams/svk/hc-monacobet-banska-bystrica.webp` | https://en.wikipedia.org/wiki/File:HC_%E2%80%9905_Bansk%C3%A1_Bystrica_logo.svg | Wikipedia: HC MONACObet Banská Bystrica |
| `teams/svk/hc-nove-zamky.webp` | https://en.wikipedia.org/wiki/File:HC_Nov%C3%A9_Z%C3%A1mky_logo.png | Wikipedia: HC Nové Zámky |
| `teams/svk/hk-dukla-michalovce.webp` | https://en.wikipedia.org/wiki/File:HK_Dukla_Michalovce_logo.png | Wikipedia: HK Dukla Michalovce |
| `teams/svk/hk-dukla-trencin.webp` | https://en.wikipedia.org/wiki/File:HK_Dukla_Tren%C4%8D%C3%ADn_logo.png | Wikipedia: HK Dukla Trenčín |
| `teams/svk/hk-levice.webp` | https://en.wikipedia.org/wiki/File:HK_Levice_logo.png | Wikipedia: HK Levice |
| `teams/svk/hk-nitra.webp` | https://en.wikipedia.org/wiki/File:HK_Nitra_logo.png | Wikipedia: HK Nitra |
| `teams/svk/hk-spartak-dubnica-nad-vahom.webp` | https://en.wikipedia.org/wiki/File:HK_Dubnica_logo.png | Wikipedia: HK Spartak Dubnica nad Váhom |
| `teams/svk/hk-spisska-nova-ves.webp` | https://en.wikipedia.org/wiki/File:HK_Spisska_Nova_Ves_Logo.png | Wikipedia: HK Spišská Nová Ves |

## teams/svn

| File | Source | Note |
|---|---|---|
| `teams/svn/hdd-jesenice.webp` | https://en.wikipedia.org/wiki/File:HDD_Jesenice_Logo.png | Wikipedia: HDD Jesenice |

## teams/swe

| File | Source | Note |
|---|---|---|
| `teams/swe/aik-if.webp` | https://en.wikipedia.org/wiki/File:AIK_Fotboll_(shield).svg | Wikipedia: AIK IF |
| `teams/swe/aker-strangnas-hc.webp` | https://en.wikipedia.org/wiki/File:Aker-Strangnas_HC_logo.png | Wikipedia: Åker/Strängnäs HC |
| `teams/swe/almtuna-is.webp` | https://en.wikipedia.org/wiki/File:Almtuna_IS_logo.svg | Wikipedia: Almtuna IS |
| `teams/swe/bik-karlskoga.webp` | https://en.wikipedia.org/wiki/File:BIK_Karlskoga_logo.svg | Wikipedia: BIK Karlskoga |
| `teams/swe/boras-hc.webp` | https://en.wikipedia.org/wiki/File:Boras_Hockey_logo.svg | Wikipedia: Borås HC |
| `teams/swe/botkyrka-hc.webp` | https://en.wikipedia.org/wiki/File:Botkyrka_HC.png | Wikipedia: Botkyrka HC |
| `teams/swe/brynas-if.webp` | https://en.wikipedia.org/wiki/File:Bryn%C3%A4s_IF_logo.svg | Wikipedia: Brynäs IF |
| `teams/swe/djurgardens-if-mens-ice-hockey.webp` | https://en.wikipedia.org/wiki/File:Djurg%C3%A5rdens_IF_Hockey_Logo.svg | Wikipedia: Djurgårdens IF (men's ice hockey) |
| `teams/swe/enkopings-sk-hk.webp` | https://en.wikipedia.org/wiki/File:Enkopings_SK_logo.svg | Wikipedia: Enköpings SK HK |
| `teams/swe/farjestad-bk.webp` | https://en.wikipedia.org/wiki/File:F%C3%A4rjestads_BK_Logo.svg | Wikipedia: Färjestad BK |
| `teams/swe/frolunda-hc.webp` | https://en.wikipedia.org/wiki/File:Fr%C3%B6lunda_HC_logo.svg | Wikipedia: Frölunda HC |
| `teams/swe/hc-vita-hasten.webp` | https://en.wikipedia.org/wiki/File:HC_Vita_Hasten_logo.svg | Wikipedia: HC Vita Hästen |
| `teams/swe/hedemora-sk.webp` | https://en.wikipedia.org/wiki/File:Hedemora_SK_logo.svg | Wikipedia: Hedemora SK |
| `teams/swe/huddinge-ik.webp` | https://en.wikipedia.org/wiki/File:Huddinge.png | Wikipedia: Huddinge IK |
| `teams/swe/hudiksvalls-hc.webp` | https://en.wikipedia.org/wiki/File:Hudiksvalls_HC_logo.svg | Wikipedia: Hudiksvalls HC |
| `teams/swe/hv71.webp` | https://en.wikipedia.org/wiki/File:HV71_Logo.svg | Wikipedia: HV71 |
| `teams/swe/if-bjorkloven.webp` | https://en.wikipedia.org/wiki/File:IF_Bjorkloven_logo.svg | Wikipedia: IF Björklöven |
| `teams/swe/if-troja-ljungby.webp` | https://en.wikipedia.org/wiki/File:IF_Troja-Ljungby_logo.svg | Wikipedia: IF Troja-Ljungby |
| `teams/swe/ik-oskarshamn.webp` | https://en.wikipedia.org/wiki/File:IK_Oskarshamn_logo.svg | Wikipedia: IK Oskarshamn |
| `teams/swe/karlskrona-hk.webp` | https://en.wikipedia.org/wiki/File:Karlskrona_HK_logo.svg | Wikipedia: Karlskrona HK |
| `teams/swe/kramfors-alliansen.webp` | https://en.wikipedia.org/wiki/File:Kramfors-Alliansen_logo.svg | Wikipedia: Kramfors-Alliansen |
| `teams/swe/leksands-if.webp` | https://en.wikipedia.org/wiki/File:Leksands_IF_logo.svg | Wikipedia: Leksands IF |
| `teams/swe/linkoping-hc.webp` | https://en.wikipedia.org/wiki/File:Link%C3%B6pings_HC_Logo.svg | Wikipedia: Linköping HC |
| `teams/swe/lulea-hf.webp` | https://en.wikipedia.org/wiki/File:Lulea_Hockey_logo.svg | Wikipedia: Luleå HF |
| `teams/swe/malmo-redhawks.webp` | https://en.wikipedia.org/wiki/File:Malm%C3%B6_Redhawks_Logo.svg | Wikipedia: Malmö Redhawks |
| `teams/swe/modo-hockey.webp` | https://en.wikipedia.org/wiki/File:Modo_Hockey_Logo.svg | Wikipedia: Modo Hockey |
| `teams/swe/mora-ik.webp` | https://en.wikipedia.org/wiki/File:Mora_IK_logo.svg | Wikipedia: Mora IK |
| `teams/swe/nacka-hk.webp` | https://en.wikipedia.org/wiki/File:Nacka_HK_logo.svg | Wikipedia: Nacka HK |
| `teams/swe/orebro-hk.webp` | https://en.wikipedia.org/wiki/File:Orebro_HK_logo.svg | Wikipedia: Örebro HK |
| `teams/swe/ornskoldsvik-hockey.webp` | https://en.wikipedia.org/wiki/File:Ornskoldsvik_Hockey_logo.svg | Wikipedia: Örnsköldsvik Hockey |
| `teams/swe/rogle-bk.webp` | https://en.wikipedia.org/wiki/File:Rogle_BK_logo.svg | Wikipedia: Rögle BK |
| `teams/swe/sde-hockey.webp` | https://en.wikipedia.org/wiki/File:SDE_Hockey_logo.png | Wikipedia: SDE Hockey |
| `teams/swe/sk-lejon.webp` | https://en.wikipedia.org/wiki/File:SK_Lejon_logo.gif | Wikipedia: SK Lejon |
| `teams/swe/skelleftea-aik.webp` | https://en.wikipedia.org/wiki/File:Skellefte%C3%A5_AIK_Logo.svg | Wikipedia: Skellefteå AIK |
| `teams/swe/sodertalje-sk.webp` | https://en.wikipedia.org/wiki/File:S%C3%B6dert%C3%A4lje_SK_Logo.svg | Wikipedia: Södertälje SK |
| `teams/swe/solleftea-hk.webp` | https://en.wikipedia.org/wiki/File:Solleftea_HK.png | Wikipedia: Sollefteå HK |
| `teams/swe/surahammars-if.webp` | https://en.wikipedia.org/wiki/File:Surahammars_IF.png | Wikipedia: Surahammars IF |
| `teams/swe/timra-ik.webp` | https://en.wikipedia.org/wiki/File:Timra_IK_logo.svg | Wikipedia: Timrå IK |
| `teams/swe/tingsryds-aif.webp` | https://en.wikipedia.org/wiki/File:Tingsryds_AIF_logo.svg | Wikipedia: Tingsryds AIF |
| `teams/swe/tranas-aif.webp` | https://en.wikipedia.org/wiki/File:Tranas_AIF_logo.svg | Wikipedia: Tranås AIF |
| `teams/swe/varmdo-hc.webp` | https://en.wikipedia.org/wiki/File:V%C3%A4rmd%C3%B6_HC_logo.png | Wikipedia: Värmdö HC |
| `teams/swe/vasteras-ik.webp` | https://en.wikipedia.org/wiki/File:Vasteras_IK_HK_logo_(black).svg | Wikipedia: Västerås IK |
| `teams/swe/vasterviks-ik.webp` | https://en.wikipedia.org/wiki/File:Vasterviks_IK_logo.svg | Wikipedia: Västerviks IK |
| `teams/swe/vaxjo-lakers.webp` | https://en.wikipedia.org/wiki/File:V%C3%A4xj%C3%B6_Lakers_logo.svg | Wikipedia: Växjö Lakers |
| `teams/swe/wings-hc-arlanda.webp` | https://en.wikipedia.org/wiki/File:Wings_HC_Arlanda_logo.svg | Wikipedia: Wings HC Arlanda |

## teams/ushl

| File | Source | Note |
|---|---|---|
| `teams/ushl/cedar-rapids-roughriders-2002.webp` | https://assets.leaguestat.com/ushl/logos/10.png | HockeyTech/LeagueStat USHL team 10 logo, seasons 20022003-20262027 |
| `teams/ushl/central-illinois-flying-aces-2014.webp` | https://assets.leaguestat.com/ushl/logos/9.jpg | HockeyTech/LeagueStat USHL team 9 logo, seasons 20142015-20182019 |
| `teams/ushl/chicago-steel-2002.webp` | https://assets.leaguestat.com/ushl/logos/11.png | HockeyTech/LeagueStat USHL team 11 logo, seasons 20022003-20212022 |
| `teams/ushl/chicago-steel-2022.webp` | https://assets.leaguestat.com/ushl/logos/11_79.png | HockeyTech/LeagueStat USHL team 11 logo, seasons 20222023-20242025 |
| `teams/ushl/chicago-steel-2025.webp` | https://assets.leaguestat.com/ushl/logos/11_88.png | HockeyTech/LeagueStat USHL team 11 logo, seasons 20252026-20262027 |
| `teams/ushl/des-moines-buccaneers-2002.webp` | https://assets.leaguestat.com/ushl/logos/12.png | HockeyTech/LeagueStat USHL team 12 logo, seasons 20022003-20172018 |
| `teams/ushl/des-moines-buccaneers-2018.webp` | https://assets.leaguestat.com/ushl/logos/12_67.jpg | HockeyTech/LeagueStat USHL team 12 logo, seasons 20182019-20182019 |
| `teams/ushl/des-moines-buccaneers-2019.webp` | https://assets.leaguestat.com/ushl/logos/12.png | HockeyTech/LeagueStat USHL team 12 logo, seasons 20192020-20212022 |
| `teams/ushl/des-moines-buccaneers-2023.webp` | https://assets.leaguestat.com/ushl/logos/12_82.jpg | HockeyTech/LeagueStat USHL team 12 logo, seasons 20232024-20232024 |
| `teams/ushl/des-moines-buccaneers-2025.webp` | https://assets.leaguestat.com/ushl/logos/12_88.png | HockeyTech/LeagueStat USHL team 12 logo, seasons 20252026-20262027 |
| `teams/ushl/dubuque-fighting-saints-2010.webp` | https://assets.leaguestat.com/ushl/logos/13.png | HockeyTech/LeagueStat USHL team 13 logo, seasons 20102011-20212022 |
| `teams/ushl/dubuque-fighting-saints-2022.webp` | https://assets.leaguestat.com/ushl/logos/13_79.png | HockeyTech/LeagueStat USHL team 13 logo, seasons 20222023-20242025 |
| `teams/ushl/dubuque-fighting-saints-2025.webp` | https://assets.leaguestat.com/ushl/logos/13_88.png | HockeyTech/LeagueStat USHL team 13 logo, seasons 20252026-20262027 |
| `teams/ushl/fargo-force-2008.webp` | https://assets.leaguestat.com/ushl/logos/14.png | HockeyTech/LeagueStat USHL team 14 logo, seasons 20082009-20212022 |
| `teams/ushl/fargo-force-2024.webp` | https://assets.leaguestat.com/ushl/logos/14_85.png | HockeyTech/LeagueStat USHL team 14 logo, seasons 20242025-20262027 |
| `teams/ushl/green-bay-gamblers-2002.webp` | https://assets.leaguestat.com/ushl/logos/15.png | HockeyTech/LeagueStat USHL team 15 logo, seasons 20022003-20262027 |
| `teams/ushl/indiana-ice.webp` | https://en.wikipedia.org/wiki/Indiana_Ice | Wikipedia infobox logo |
| `teams/ushl/lincoln-stars-2002.webp` | https://assets.leaguestat.com/ushl/logos/16.png | HockeyTech/LeagueStat USHL team 16 logo, seasons 20022003-20262027 |
| `teams/ushl/madison-capitols-2025.webp` | https://assets.leaguestat.com/ushl/logos/17_88.png | HockeyTech/LeagueStat USHL team 17 logo, seasons 20252026-20262027 |
| `teams/ushl/muskegon-lumberjacks-2010.webp` | https://assets.leaguestat.com/ushl/logos/18.png | HockeyTech/LeagueStat USHL team 18 logo, seasons 20102011-20212022 |
| `teams/ushl/muskegon-lumberjacks-2022.webp` | https://assets.leaguestat.com/ushl/logos/18_79.png | HockeyTech/LeagueStat USHL team 18 logo, seasons 20222023-20242025 |
| `teams/ushl/muskegon-lumberjacks-2025.webp` | https://assets.leaguestat.com/ushl/logos/18_88.png | HockeyTech/LeagueStat USHL team 18 logo, seasons 20252026-20262027 |
| `teams/ushl/omaha-lancers-2022.webp` | https://assets.leaguestat.com/ushl/logos/19_79.png | HockeyTech/LeagueStat USHL team 19 logo, seasons 20222023-20242025 |
| `teams/ushl/omaha-lancers-2025.webp` | https://assets.leaguestat.com/ushl/logos/19_88.png | HockeyTech/LeagueStat USHL team 19 logo, seasons 20252026-20262027 |
| `teams/ushl/river-city-lancers-2002.webp` | https://assets.leaguestat.com/ushl/logos/19.png | HockeyTech/LeagueStat USHL team 19 logo, seasons 20022003-20212022 |
| `teams/ushl/sioux-city-musketeers-2022.webp` | https://assets.leaguestat.com/ushl/logos/8_79.png | HockeyTech/LeagueStat USHL team 8 logo, seasons 20222023-20242025 |
| `teams/ushl/sioux-city-musketeers-2025.webp` | https://assets.leaguestat.com/ushl/logos/8_88.png | HockeyTech/LeagueStat USHL team 8 logo, seasons 20252026-20262027 |
| `teams/ushl/sioux-falls-stampede-2002.webp` | https://assets.leaguestat.com/ushl/logos/20.png | HockeyTech/LeagueStat USHL team 20 logo, seasons 20022003-20172018 |
| `teams/ushl/sioux-falls-stampede-2018.webp` | https://assets.leaguestat.com/ushl/logos/20_67.jpg | HockeyTech/LeagueStat USHL team 20 logo, seasons 20182019-20182019 |
| `teams/ushl/sioux-falls-stampede-2019.webp` | https://assets.leaguestat.com/ushl/logos/20.png | HockeyTech/LeagueStat USHL team 20 logo, seasons 20192020-20212022 |
| `teams/ushl/sioux-falls-stampede-2025.webp` | https://assets.leaguestat.com/ushl/logos/20_88.png | HockeyTech/LeagueStat USHL team 20 logo, seasons 20252026-20252026 |
| `teams/ushl/sioux-falls-stampede-2026.webp` | https://assets.leaguestat.com/ushl/logos/20.png | HockeyTech/LeagueStat USHL team 20 logo, seasons 20262027-20262027 |
| `teams/ushl/souix-city-musketeers-2002.webp` | https://assets.leaguestat.com/ushl/logos/8.png | HockeyTech/LeagueStat USHL team 8 logo, seasons 20022003-20212022 |
| `teams/ushl/tri-city-storm-2002.webp` | https://assets.leaguestat.com/ushl/logos/22.png | HockeyTech/LeagueStat USHL team 22 logo, seasons 20022003-20262027 |
| `teams/ushl/usa-hockey-ntdp-2024.webp` | https://assets.leaguestat.com/ushl/logos/21_85.png | HockeyTech/LeagueStat USHL team 21 logo, seasons 20242025-20252026 |
| `teams/ushl/usa-hockey-ntdp-2026.webp` | https://assets.leaguestat.com/ushl/logos/21.png | HockeyTech/LeagueStat USHL team 21 logo, seasons 20262027-20262027 |
| `teams/ushl/waterloo-black-hawks-2002.webp` | https://assets.leaguestat.com/ushl/logos/23.png | HockeyTech/LeagueStat USHL team 23 logo, seasons 20022003-20262027 |
| `teams/ushl/youngstown-phantoms-2009.webp` | https://assets.leaguestat.com/ushl/logos/24.png | HockeyTech/LeagueStat USHL team 24 logo, seasons 20092010-20212022 |
| `teams/ushl/youngstown-phantoms-2022.webp` | https://assets.leaguestat.com/ushl/logos/24_79.png | HockeyTech/LeagueStat USHL team 24 logo, seasons 20222023-20232024 |
| `teams/ushl/youngstown-phantoms-2024.webp` | https://assets.leaguestat.com/ushl/logos/24_85.png | HockeyTech/LeagueStat USHL team 24 logo, seasons 20242025-20262027 |

## teams/usjr

| File | Source | Note |
|---|---|---|
| `teams/usjr/amarillo-bulls.webp` | https://en.wikipedia.org/wiki/File:Amarillo_Bulls_Logo.svg | Wikipedia: Amarillo Bulls |
| `teams/usjr/austin-bruins.webp` | https://en.wikipedia.org/wiki/File:Austin_Bruins.svg | Wikipedia: Austin Bruins |
| `teams/usjr/bismarck-bobcats.webp` | https://en.wikipedia.org/wiki/File:Bismarck_Bobcats.svg | Wikipedia: Bismarck Bobcats |
| `teams/usjr/boston-junior-bruins.webp` | https://en.wikipedia.org/wiki/File:Boston_Junior_Bruins_logo.png | Wikipedia: Boston Junior Bruins |
| `teams/usjr/corpus-christi-icerays.webp` | https://en.wikipedia.org/wiki/File:Corpus_Christi_Ice_Rays.svg | Wikipedia: Corpus Christi IceRays |
| `teams/usjr/green-mountain-glades.webp` | https://en.wikipedia.org/wiki/File:GreenMtlogo.png | Wikipedia: Green Mountain Glades |
| `teams/usjr/long-beach-sharks-na3hl.webp` | https://en.wikipedia.org/wiki/File:Long_Beach_Sharks_Logo.svg | Wikipedia: Long Beach Sharks (NA3HL) |
| `teams/usjr/minnesota-wilderness.webp` | https://en.wikipedia.org/wiki/File:Minnesota_Wilderness.svg | Wikipedia: Minnesota Wilderness |
| `teams/usjr/minot-minotauros.webp` | https://en.wikipedia.org/wiki/File:Minot_Minotauros.svg | Wikipedia: Minot Minotauros |
| `teams/usjr/new-jersey-titans-nahl.webp` | https://en.wikipedia.org/wiki/File:New_Jersey_Titans.svg | Wikipedia: New Jersey Titans (NAHL) |
| `teams/usjr/st-cloud-norsemen.webp` | https://en.wikipedia.org/wiki/File:St_Cloud_Norsemen.svg | Wikipedia: St. Cloud Norsemen |

## teams/whl

| File | Source | Note |
|---|---|---|
| `teams/whl/brandon-wheat-kings-2000.webp` | https://assets.leaguestat.com/whl/logos/201.jpg | HockeyTech/LeagueStat WHL team 201 logo, seasons 20002001-20262027 |
| `teams/whl/calgary-hitmen-2000.webp` | https://assets.leaguestat.com/whl/logos/202.png | HockeyTech/LeagueStat WHL team 202 logo, seasons 20002001-20262027 |
| `teams/whl/edmonton-oil-kings-2007.webp` | https://assets.leaguestat.com/whl/logos/228.png | HockeyTech/LeagueStat WHL team 228 logo, seasons 20072008-20262027 |
| `teams/whl/everett-silvertips-2003.webp` | https://assets.leaguestat.com/whl/logos/226.png | HockeyTech/LeagueStat WHL team 226 logo, seasons 20032004-20172018 |
| `teams/whl/everett-silvertips-2018.webp` | https://assets.leaguestat.com/whl/logos/226_266.png | HockeyTech/LeagueStat WHL team 226 logo, seasons 20182019-20182019 |
| `teams/whl/everett-silvertips-2019.webp` | https://assets.leaguestat.com/whl/logos/226.png | HockeyTech/LeagueStat WHL team 226 logo, seasons 20192020-20262027 |
| `teams/whl/kamloops-blazers-2000.webp` | https://assets.leaguestat.com/whl/logos/203.png | HockeyTech/LeagueStat WHL team 203 logo, seasons 20002001-20262027 |
| `teams/whl/kelowna-rockets-2000.webp` | https://assets.leaguestat.com/whl/logos/204.jpg | HockeyTech/LeagueStat WHL team 204 logo, seasons 20002001-20262027 |
| `teams/whl/lethbridge-hurricanes-2013.webp` | https://assets.leaguestat.com/whl/logos/205.png | HockeyTech/LeagueStat WHL team 205 logo, seasons 20132014-20262027 |
| `teams/whl/medicine-hat-tigers-2000.webp` | https://assets.leaguestat.com/whl/logos/206.png | HockeyTech/LeagueStat WHL team 206 logo, seasons 20002001-20262027 |
| `teams/whl/moose-jaw-warriors-2000.webp` | https://assets.leaguestat.com/whl/logos/207.png | HockeyTech/LeagueStat WHL team 207 logo, seasons 20002001-20262027 |
| `teams/whl/penticton-vees-2025.webp` | https://assets.leaguestat.com/whl/logos/277_289.jpg | HockeyTech/LeagueStat WHL team 277 logo, seasons 20252026-20262027 |
| `teams/whl/portland-winterhawks-2000.webp` | https://assets.leaguestat.com/whl/logos/208.png | HockeyTech/LeagueStat WHL team 208 logo, seasons 20002001-20262027 |
| `teams/whl/prince-albert-raiders-2000.webp` | https://assets.leaguestat.com/whl/logos/209_213.jpg | HockeyTech/LeagueStat WHL team 209 logo, seasons 20002001-20122013 |
| `teams/whl/prince-albert-raiders-2013.webp` | https://assets.leaguestat.com/whl/logos/209.png | HockeyTech/LeagueStat WHL team 209 logo, seasons 20132014-20262027 |
| `teams/whl/prince-george-cougars-2000.webp` | https://assets.leaguestat.com/whl/logos/210.png | HockeyTech/LeagueStat WHL team 210 logo, seasons 20002001-20262027 |
| `teams/whl/red-deer-rebels-2000.webp` | https://assets.leaguestat.com/whl/logos/211.png | HockeyTech/LeagueStat WHL team 211 logo, seasons 20002001-20262027 |
| `teams/whl/regina-pats-2000.webp` | https://assets.leaguestat.com/whl/logos/212.png | HockeyTech/LeagueStat WHL team 212 logo, seasons 20002001-20262027 |
| `teams/whl/saskatoon-blades-2000.webp` | https://assets.leaguestat.com/whl/logos/213.jpg | HockeyTech/LeagueStat WHL team 213 logo, seasons 20002001-20192020 |
| `teams/whl/saskatoon-blades-2020.webp` | https://assets.leaguestat.com/whl/logos/213_273.jpg | HockeyTech/LeagueStat WHL team 213 logo, seasons 20202021-20202021 |
| `teams/whl/saskatoon-blades-2021.webp` | https://assets.leaguestat.com/whl/logos/213.jpg | HockeyTech/LeagueStat WHL team 213 logo, seasons 20212022-20262027 |
| `teams/whl/seattle-thunderbirds-2000.webp` | https://assets.leaguestat.com/whl/logos/214.png | HockeyTech/LeagueStat WHL team 214 logo, seasons 20002001-20262027 |
| `teams/whl/spokane-chiefs-2000.webp` | https://assets.leaguestat.com/whl/logos/215.png | HockeyTech/LeagueStat WHL team 215 logo, seasons 20002001-20262027 |
| `teams/whl/swift-current-broncos-2000.webp` | https://assets.leaguestat.com/whl/logos/216.png | HockeyTech/LeagueStat WHL team 216 logo, seasons 20002001-20262027 |
| `teams/whl/tri-city-americans-2000.webp` | https://assets.leaguestat.com/whl/logos/217.png | HockeyTech/LeagueStat WHL team 217 logo, seasons 20002001-20262027 |
| `teams/whl/vancouver-giants-2001.webp` | https://assets.leaguestat.com/whl/logos/223.png | HockeyTech/LeagueStat WHL team 223 logo, seasons 20012002-20262027 |
| `teams/whl/victoria-royals-2011.webp` | https://assets.leaguestat.com/whl/logos/227.png | HockeyTech/LeagueStat WHL team 227 logo, seasons 20112012-20262027 |
| `teams/whl/wenatchee-wild-2023.webp` | https://assets.leaguestat.com/whl/logos/222_281.png | HockeyTech/LeagueStat WHL team 222 logo, seasons 20232024-20242025 |
| `teams/whl/wenatchee-wild-2025.webp` | https://assets.leaguestat.com/whl/logos/222_289.jpg | HockeyTech/LeagueStat WHL team 222 logo, seasons 20252026-20262027 |
| `teams/whl/winnipeg-ice-2000.webp` | https://assets.leaguestat.com/whl/logos/222.png | HockeyTech/LeagueStat WHL team 222 logo, seasons 20002001-20192020 |
| `teams/whl/winnipeg-ice-2020.webp` | https://assets.leaguestat.com/whl/logos/222_273.jpg | HockeyTech/LeagueStat WHL team 222 logo, seasons 20202021-20202021 |
| `teams/whl/winnipeg-ice-2021.webp` | https://assets.leaguestat.com/whl/logos/222.png | HockeyTech/LeagueStat WHL team 222 logo, seasons 20212022-20222023 |
