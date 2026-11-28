# Design review – spójność i widoczność (2026-11-28)

Źródła: 4 audyty (shell/navbar, strony katalogu, karty, user/admin) + ręczna weryfikacja kluczowych punktów.
Mockup redesignu listy: https://claude.ai/artifact/TtDrbuqmiJMKn6gDACtsee

---

## Faza 1 – Lista filmów/seriali (redesign, zgodnie z mockupem)

### 1.1 Navigation Menu dla „Filmy” / „Seriale”

- Dodać `src/components/ui/navigation-menu.tsx` (shadcn, wariant Base UI – projekt używa `@base-ui/react`).
- `navbar-links.ts`: wpisy `/movies` i `/series` dostają `libraryType: "movies" | "series"`; `app-navbar.tsx` renderuje je jako `NavigationMenuTrigger` + `NavigationMenuContent`.
- Zawartość panelu: lista bibliotek danego typu (nazwa + liczba pozycji, zaznaczona otwarta) + kolumna „Szybki dostęp” (kontynuuj, ostatnio dodane, nieobejrzane, gatunki → linki z `search` params).
- Dane: istniejący hook bibliotek (`use-libraries.ts`) – bez nowych zapytań, jeśli lista jest już w cache.
- Mobile: w `navbar-mobile-sheet.tsx` biblioteki jako rozwijana sekcja pod „Filmy”/„Seriale” (Collapsible).
- Opcjonalnie (wymaga backendu): „Wszystkie filmy razem” – widok zbiorczy wielu bibliotek. Do decyzji.

### 1.2 Nagłówek biblioteki

- Zastąpić centralny hero (`library-hero.tsx`, `min-h-110`, tytuł do `text-9xl`) kompaktowym nagłówkiem: okruszki, `h1` (~`text-5xl`), meta „N pozycji · M gatunków”, pasek zakładek bibliotek (pigułki, przewijany poziomo).
- Usuwa to strzałki „poprzednia/następna biblioteka”, które przy wielu bibliotekach nie skalują się.
- Naprawić brak `h1`: dziś przy gatunkach tytuł jest `Button` i gałąź z `h1` się nie renderuje (`library-hero.tsx:81-107`).
- Tryb gatunków → filtr „Gatunek” w pasku (zamiast przełączania tytułu).

### 1.3 Filtry – przyklejony pasek zamiast Collapsible

**Przyczyna losowego zamykania (potwierdzona w kodzie)**: `library-filter-section.tsx:36-54` ręcznie zamyka panel na każdy `mousedown`/`touchstart` poza `sectionRef`, z wyjątkiem pierwszego `[role=listbox]`. Popup `Select` z Base UI jest w portalu, a `role=listbox` ma tylko wewnętrzna `SelectPrimitive.List`. Kliknięcie w strzałki przewijania selecta, w padding popupu albo w niewidoczny backdrop modalnego selecta (gdy zamykasz go kliknięciem obok) trafia poza oba elementy i zamyka cały panel filtrów.

Plan:

- Usunąć `showAdvanced`, ręczny outside-click i `Collapsible`.
- Nowy `LibraryToolbar`: `sticky top-[navbar-height] z-30` z tłem i blur. Zawiera search, przyciski filtrów (Gatunek, Rok, Czas trwania, Status, Moja ocena, A–Z) i sort. Każdy filtr to osobny **Popover** (dodać `ui/popover.tsx` z shadcn), więc zamykanie (Esc, klik poza) obsługuje Base UI.
- Pod paskiem rząd aktywnych filtrów jako chipy z „×”, „Wyczyść wszystko” i licznik „48 z 312”.
- Alfabet przenieść do popovera „A–Z” w pasku. Usuwa to stały rail `fixed right-6`, który nachodzi na floating card i widgety pluginów, a na mobile w ogóle go nie ma.
- `LibraryFloatingInfo` usunąć: licznik jest w pasku, a „do góry” może zostać jako mały przycisk w stosie `slot-host`.
- Mobile: przycisk „Filtry · N” + Sheet (bottom), zawartość jako pigułki/slider, CTA „Pokaż N wyników”. Jedno źródło `filterContent`, bez podwójnego montowania.
- Jeden licznik: dziś hero pokazuje `total`, a floating card liczbę załadowanych (`library-layout.tsx:41-48` vs `:117`).

### 1.4 Siatka i plakaty

- `library-content-grid.tsx` → klasa `.poster-shelf` (jak watchlist/odkrywanie/wyszukiwanie: 6 kolumn na xl zamiast 5).
- Szkielet = ta sama wysokość nagłówka i te same odstępy (dziś skacze: `min-h-[34svh]` vs `min-h-110`, `gap-y-8` vs `gap-y-10`).
- Zielone ikony w rogu plakatu to **linki do gatunków** (`metadata-card-genre-badges.tsx`), a nie status. Ikony są niejednoznaczne (Crime = ślady stóp, Mystery = lupa), nazwa pokazuje się dopiero po hoverze. Zastąpić tekstowym chipem „Akcja +2”.
- Zakładka watchlisty: dodać `role="img"` + `aria-label` (dziś tylko `title`).
- Akcje (play/menu) z `opacity-0` → dodać `pointer-coarse:opacity-100`.
- Klawiatura: `metadata-card.tsx:72-78`. Enter na zagnieżdżonym Play/menu/gatunku przechwytuje `onKeyDown` rodzica i nawiguje do szczegółów. Naprawić warunkiem `event.target === event.currentTarget` i dodać `focus-visible` ring.

---

## Faza 2 – Globalna spójność (najwyższy wpływ)

| #   | Problem                                                                | Gdzie                                                                                                                                                                 | Poprawka                                                                                      |
| --- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1   | Brak skali z-index; elementy fixed nachodzą na siebie                  | `slot-host.tsx:190` z-40, `library-floating-info.tsx:21` z-40 ten sam róg, `offline-banner.tsx:46` z-90 zakrywa dolną nawigację, `plugin-upload-progress.tsx:77` z-90 | tokeny: nav 40 / floating 30 / overlay 50 / toast+banner 60; baner offline nad dolnym paskiem |
| 2   | Toasty `top-right` lądują na prawym klastrze navbara                   | `root-layout.tsx:52`                                                                                                                                                  | `bottom-right` lub offset pod navbar                                                          |
| 3   | Odstęp od góry pod navbarem liczony ręcznie na każdej stronie          | `cinema-page` `pt-20 xl:pt-28`, watchlist `pt-16`, details `pt-24 lg:pt-32`, library `pt-24 md:pt-28`                                                                 | token `--navbar-h` + jedna klasa page-top                                                     |
| 4   | Dwa identyczne kontenery                                               | `.cinema-shell` (18 plików) vs `PageContainer` (5)                                                                                                                    | zostawić `.cinema-shell`, usunąć `PageContainer`                                              |
| 5   | Navbar bez max-width (`2xl:px-24`), treść `max-w-7xl`                  | `app-navbar.tsx:26`                                                                                                                                                   | wnętrze navbara w tym samym kontenerze                                                        |
| 6   | Strony z własnymi szerokimi marginesami                                | dashboard/person `lg:px-24` bez max-w                                                                                                                                 | przez `.cinema-shell` albo nazwany wariant „wide”                                             |
| 7   | Rezerwa pod dolny pasek do `xl`, a pasek znika od `md`                 | `globals.css:170`, `app-footer.tsx:9`                                                                                                                                 | `md:` zamiast `xl:`                                                                           |
| 8   | Footer prawie niewidoczny (~1.1–1.6:1)                                 | `app-footer.tsx:12,17-18` `text-foreground/10–20`, logo `opacity-20`                                                                                                  | `text-muted-foreground`, logo stałe `opacity-40`                                              |
| 9   | `::selection` w light: biały tekst na `primary/20`                     | `globals.css:139`                                                                                                                                                     | `text-foreground`                                                                             |
| 10  | Martwe `group-hover` w navbarze (rodzic ma `group/button`)             | `navbar-profile.tsx:48`, `navbar-search-group.tsx:73`                                                                                                                 | `group-hover/button:`                                                                         |
| 11  | Stan aktywny navbara słabo widoczny i 4 różne warianty                 | `app-navbar.tsx:40,60`, bottom bar, sheet                                                                                                                             | jedna klasa active (`bg-primary/10 text-primary`)                                             |
| 12  | 6 przepisów na nagłówek sekcji                                         | `.cinema-section-heading`, dashboard `text-7xl uppercase`, details, insights…                                                                                         | jeden komponent `SectionHeading`                                                              |
| 13  | Tytuły hero: od `text-6xl` do `text-9xl`                               | library, dashboard, `.cinema-title`                                                                                                                                   | jeden token display (max ~`lg:text-7xl`)                                                      |
| 14  | Badge `xs` = `text-[10px]`; `sm`/`compact` różnią się tylko paddingiem | `badge.tsx:34-41`                                                                                                                                                     | min. `text-xs`, scalić rozmiary                                                               |
| 15  | Focus ring `ring-ring/50` na przyciskach ikonowych słabo widoczny      | `button.tsx:6`                                                                                                                                                        | pełne `ring-ring`                                                                             |
| 16  | Przyciski `xs`/`icon-xs` = 24px na mobile                              | `button.tsx:35,42` (np. powiadomienia)                                                                                                                                | min. 40px na coarse pointer                                                                   |

## Faza 3 – Komponenty

- **Jeden `PosterTile`**: dziś 8 implementacji kafelka 2:3 z 6 różnymi efektami hover i 4 promieniami. Ustalić stałe sloty narożników: TL status, TR wybór, BR akcje.
- Dwa komponenty o nazwie `CollectionCard` (różne proporcje i hover): zmienić nazwę albo dodać wariant.
- Zduplikowany `PersonCard` (web vs admin).
- `StatusBadge`: `running` i `success` to oba zielone. `running` → `info`. `{...props}` nadpisuje wariant (`status-badge.tsx:45-50`).
- `simple-pagination.tsx`: `href="#"` + `aria-disabled` → `Button disabled`; angielskie `aria-label` w `ui/pagination.tsx`.
- Kolory spoza tokenów: `amber/purple/emerald-400` w Wrapped/insights, `text-white`/`to-black/60` w live-stream card.
- Szukajka: 3 różne implementacje (library `SearchInput`, watchlist goły `Input`, search `InputGroup lg`) → `SearchInput` z `size`.
- Stany pusty/ładowanie/błąd ręcznie składane w discovery, dashboard hero, person, search, worker, metadata → `AppEmptyState`/`AppErrorState`/`AppLoadingState`.
- `discover-row.tsx:21,24`: `id` ze spacjami z przetłumaczonego tytułu psuje `aria-labelledby` → `useId`.
- Dwa landmarki `<main>`: dashboard i admin (library-edit, findings, plugin-catalog).

## Faza 4 – User / admin

- Dwa systemy nagłówków (admin `text-3xl` vs user `text-5xl font-black`) i ręczne nagłówki w library-edit, findings i identify → `AdminPageHeader`/wspólny nagłówek.
- Ręczne karty (`rounded-xl/2xl/3xl`, `bg-card/40`) w insights, downloads, history i worker → `Card`/`UserSurface`/`AdminSection`.
- Własna nakładka w `logs-page.tsx:22` → `FullscreenDialog`; ręczne segment-controle i chipy → `ToggleGroup`; natywne checkboxy → dodać `ui/checkbox`.
- Przycisk edycji widoczny tylko na hover (`metadata-artwork-slot.tsx:85`, `metadata-hero.tsx:71`) → `focus-visible:` + `pointer-coarse:opacity-100`.
- `history-page.tsx:38`: jako opis strony użyto `m.user_back_to_sessions()` (zdanie nawigacyjne) → nowy klucz.

---

## Proponowana kolejność PR-ów

1. Toolbar filtrów + popovery + usunięcie railu i floating card (naprawia bug zamykania). Średni zakres, sam `_libraries/`.
2. NavigationMenu bibliotek w navbarze + mobile sheet.
3. Kompaktowy nagłówek biblioteki + `poster-shelf` + chipy gatunków na plakatach.
4. Tokeny: z-index, navbar height, page-top, jeden kontener. Globalnie, wymaga przeklikania stron.
5. Szybkie poprawki widoczności (footer, selection, group-hover, focus ring, active navbar, toasty). Małe, bezpieczne.
6. `PosterTile` / `SectionHeading` / app-states – refaktor komponentów.
7. User/admin.

Uwaga: każdy PR wymaga `format/lint/check-types/deadcode/test`, `react-doctor` ≥70 i wpisu w `CHANGELOG.md` (sekcja UI/Fixes). Nowe teksty trafiają do `messages/pl.json` i `en.json`.
