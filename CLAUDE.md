# CLAUDE.md

**praFolio**: portfolio naukowo-programistyczne Oliwii. Statyczna strona Astro + wyspy Svelte 5, PL (root) i EN (`/en`).
Hosting: Vercel (podpięte repo, build sam), CI: `.github/workflows/ci.yml`. Nadrzędne zasady: `../CLAUDE.md`
(tu nie ma Tauri/Rusta - to strona, więc `dev.sh`/`build.sh` uruchamiają Astro).

## Uruchamianie

```bash
./dev.sh             # astro dev --host (http://localhost:4321, także z telefonu w tej samej sieci)
./build.sh           # check + test + build + podgląd (--no-preview bez podglądu)
pnpm check && pnpm test && pnpm build
```

## Treść (edytuje użytkowniczka, nie kod)

```
content/site.yaml        wszystkie teksty UI, sekcje, o mnie, statusy (pl/en)
content/widgets.yaml     teksty widgetów
content/log.yaml         dziennik
content/pages/about.*.md opis „O mnie”
content/projects/<id>/   meta.yaml (schemat: src/content.config.ts) + pl.md/en.md + zdjęcia obok
```

## Architektura (skrót)

```
src/pages/[...path].astro   jeden router: NAV × locale + p/<id>
src/layouts/AppShell.astro  sidebar (desktop), topbar + tabbar + arkusz „Więcej” (mobile), observer animacji
src/views/                  Home, List (filtry), Project, Log, About
src/components/             Card, Cover (generowana grafika), LinkPins („pinezki”, brak linków = nic), ToolShowcase (zrzuty narzędzi na starcie), Gallery, Widget, Downloads (`release: właściciel/repo` w meta.yaml → najnowszy release z GitHuba: snapshot przy buildzie + odświeżenie w przeglądarce)
src/widgets/                msi/ (syntetyczny mózg szczura), nmr/, ms/ (izotopy), graph/ (node graph)
src/lib/                    site.ts (YAML + zod), projects.ts (media), i18n.ts, nav.ts
```

## Konwencje

- Każdy tekst UI w `content/*.yaml` (pl/en), nigdy w komponencie. Tekst z przecinkiem w `{ pl: … }` → w cudzysłowie.
- Żadnych skrótów klawiszowych: każda akcja = widoczny, podpisany przycisk; dotyk i mysz przez Pointer Events.
- Kolory tylko z `src/ui/tokens.css`; ikony w `src/ui/icons.ts` (inline SVG, bez emoji).
- Widgety ładowane `client:visible`; nieskończone animacje tylko gdy widoczne (IntersectionObserver / `data-anim`).
- Logika naukowa widgetów to czyste funkcje TS z testami w `tests/`.
- TypeScript 6 (astro check nie wspiera 7).
- Start ma być prosty: hero + „Teraz pracuję nad” + „Od czego zacząć”. Nowe sekcje raczej na podstronach.
- Zrzuty praSzczur z prawdziwego zbioru: OK, decyzja użytkowniczki 2026-11-28 (widget MSI nadal syntetyczny, surowych danych nie publikujemy). praTRD/praIMG: prawdziwe dane OK.
