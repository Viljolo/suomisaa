# Suomisää

> Suomisaa - Finnish weather app for iOS & Android (Expo + FMI open data). Ad-free, cookie-free and tracker-free.

[![checks](https://github.com/Viljolo/suomisaa/actions/workflows/checks.yml/badge.svg)](https://github.com/Viljolo/suomisaa/actions/workflows/checks.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Selkeä suomalainen sääsovellus ilman mainoksia, evästeitä ja seurantaa, sekä kevyt ennuste- ja tutkatausta.

Nimi, tunniste ja User-Agent ovat yhdessä tiedostossa: `brand.config.json`.

## Mitä mukana on

- `app/` — Expo (iOS, Android ja selain). Neljä sivua: Sää, Sadetutka, Varoitukset, Suosikit. Sivuja voi pyyhkäistä ja vaihtaa alapalkista.
- `backend/` — Node.js-palvelu, joka hakee Ilmatieteen laitoksen avoimen datan (CC BY 4.0) ja käyttää MET Norway Locationforecast 2.0 -mallia varalla.
- `packages/weather-core/` — jäsentimet, 8/24 tunnin leikkaus, 9 vuorokauden haitari, tuulisuunnat, lämpötilavärit, suosikit ja kuntahaku.

Tutka käyttää OpenFreeMap-vektoreita (MapLibre) ja Ilmatieteen laitoksen sadekenttää. Nuolen suunta on tuulen kulkusuunta, koko nopeus ja väri lämpötila. Ennustekuvat piirretään MEPS-sadeverkosta. Valinnainen 0–2 h optical flow kytketään `NowcastModel`-rajapintaan; oletus ei tuota kuvia.

## Käynnistys

```bash
npm install
npm run dev:backend   # http://127.0.0.1:8787
npm run dev:app       # Expo web, portti 43123
```

Tarkistukset:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run maestro:check
npm run smoke
npm run smoke:live
```

## Docker-julkaisu

```bash
docker compose up --build -d
```

Kontti kuuntelee osoitetta `0.0.0.0:8787`. Compose julkaisee sen vain osoitteeseen `127.0.0.1:8787`. Esimerkiksi Tailscale Serve tai käänteinen välityspalvelin voi tarjota HTTPS-yhteyden tuohon osoitteeseen. Sama prosessi tarjoaa selainkäyttöliittymän polusta `/` ja rajapinnan poluista `/health` ja `/api/v1/*`. Web-paketti käyttää suhteellista osoitetta `/api`, joten evästeitä tai erillistä CORS-kutsua ei tarvita. Vastauksissa ei ole `Set-Cookie`-otsaketta.

Paikallinen Metro asettaa `EXPO_PUBLIC_API_BASE=http://127.0.0.1:8787`. Tuotannon web-bundle jättää muuttujan tyhjäksi ja kutsuu samaa alkuperää (`/api`). iOS- ja Android-sovellus (TestFlight ja App Store) hakee FMI:n ja MET Norwayn datan suoraan laitteelta, ellei `EXPO_PUBLIC_API_BASE` osoita julkiseen backendtiin.

MET Norway -pyynnöissä koordinaatit pyöristetään neljään desimaaliin, User-Agent tulee brand-tiedostosta ja sama pyyntö pidetään välimuistissa vähintään 30 minuuttia.

Valinnainen Digitransit-haku: aseta `DIGITRANSIT_API_KEY`. Ilman avainta paikkahaku käyttää mukana tulevia Suomen kuntia.

## iPhone

MapLibre ei ole Expo Go:ssa. Kehitysbuildi tai TestFlight:

```bash
cd app
npx eas-cli build -p ios --profile development
npx eas-cli build -p ios --profile production
npx eas-cli submit -p ios --profile production
```

Aseta tuotantobuildiin `EXPO_PUBLIC_API_BASE` julkiseen HTTPS-osoitteeseen.

## Android

Ei tarvita fyysistä laitetta. Maestro-vuot ovat hakemistossa `e2e/maestro/`.

```bash
cd app
EXPO_PUBLIC_USE_FIXTURES=1 npx expo run:android
maestro test e2e/maestro
```

Sama esikatselu-APK (`eas build -p android --profile preview`, fixtuurit päällä) käy CI-emulaattoriin ja Firebase Test Labin virtuaalilaitteeseen. Workflow `.github/workflows/checks.yml` ajaa yksikkötestit jokaisesta pushista ja Maestro-emulaattorin kun jobin käynnistää käsin. Tarkemmat komennot: `e2e/README.md`.

## Lähteet

- Ilmatieteen laitos, CC BY 4.0 — https://www.ilmatieteenlaitos.fi/avoin-data
- MET Norway Locationforecast 2.0 — https://api.met.no/weatherapi/locationforecast/2.0/documentation
- OpenFreeMap-taustakartta
- Siitepöly: CAMS / Open-Meteo -arvio. Marras–helmikuu näytetään kauden ulkopuolisena. Turun yliopiston tiedote voidaan kytkeä `pollenFromBulletin`-sovittimeen.

## Jatkot

- Optical flow -nowcast havaittujen tutkakuvien väliin.
- Useampi mareografi veden lämpötilalle (nyt vain tarkistettu Helsinki Kaivopuisto, alle 80 km).
- Digitransit-avain, jos kuntahaun rinnalle halutaan kaupunginosat.
- Valinnainen julkinen backend (`EXPO_PUBLIC_API_BASE`), jos tutkalle halutaan myös mallilla piirretyt ennusteruudut.

## Lisenssi

MIT, katso [LICENSE](LICENSE). Ilmatieteen laitoksen avoin data on lisensoitu CC BY 4.0 -lisenssillä.
