# Page layout: canvas vs. shell

Every page uses one of two containers. The choice follows the job the page does,
not the section it belongs to.

| Surface       | Class            | Use for                                                                                                   | Width                                                                         |
| ------------- | ---------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Browse canvas | `.cinema-canvas` | Home, library grids, search results, discovery, watchlist, collections, companies, upcoming, My ReelVault | Full width with shared responsive gutters; posters and shelves use the screen |
| Reading shell | `.cinema-shell`  | Details, person pages, media-file lists, settings, account pages, admin forms and editors, auth, setup    | Centered, `max-w-7xl`, same horizontal gutters                                |

Both classes live in `src/styles/globals.css` and share the same gutters
(`px-4 sm:px-6 lg:px-10 2xl:px-16`), so moving between a browse page and a task
page never shifts the left edge of the interface.

## Why two surfaces

- Streaming starts as a **lean-back** experience: the viewer opened the app to
  be shown something. A full-bleed hero and wide shelves reduce the sense of
  browsing a document and keep the artwork as the primary information.
- Settings, forms, editors and episode details are **lean-forward** tasks. A
  centered column lowers eye-travel, keeps labels next to controls and matches
  the 45–75 character measure that makes text comfortable to read.
- Bigger windows do not mean longer lines. Media (posters, backdrops, grids) can
  use every pixel; paragraphs cap themselves with `.cinema-copy` or `max-w-2xl`.
  The layout width and the reading width are separate constraints.
- Wide grids show more titles per screen instead of enlarging each poster.
  `.poster-shelf` adds columns at `2xl`; `/movies`, `/series`, search and the
  watchlist keep the same card scale on 1440p and 4K displays.

## Rules for new pages

1. Start with `PageHeader` (`src/components/page-header.tsx`) for public pages.
   It owns the browse canvas, an optional kicker/description/actions/media slot,
   and the shared `h1`/copy styles. Pass `surface="shell"` for a reading page,
   or `contained={false}` when it sits inside an existing shell.
2. Use `PageToolbar` for sticky filter/search bars. Its inner container is the
   browse canvas, so it aligns with the header and grid.
3. Wrap the page in `cinema-page` for navbar clearance, then use one content
   container only: either `cinema-canvas` or `cinema-shell`. Do not nest them.
4. Keep body copy at `.cinema-copy` or `max-w-2xl`; never let a paragraph run the
   full width of a 2560px canvas.
5. Grids that grow with the canvas must add a wider breakpoint
   (`2xl:grid-cols-…`) instead of stretching their cells.
6. User and admin pages keep `cinema-shell`; their shared headers
   (`UserPageHeader`, `AdminPageHeader`) already encode that decision.

## Layers and focus

- `--z-*` tokens in `globals.css` define the layer ladder: sticky `20`, floating
  `30`, toolbar `35`, nav `40`, banner `45`, overlay `50`, modal `55`, toast
  `70`, boot/progress `100`/`110`. Use `z-(--z-…)`; never invent new numeric
  values for global chrome.
- `--focus-ring-*` tokens define the only focus recipe: a 3 px outline at 3 px
  offset, including TV mode. Components should not add their own ring or
  `outline-none`; the global rule keeps keyboard focus visible.

## Motion

Route-level view transitions are off (`defaultViewTransition: false`). Page
entry should feel instant. Only in-place state changes keep a transition:
notification/settings tabs, library filter results and watchlist type changes
use React's `<ViewTransition>` with an explicit transition type. Do not add
mount fades to headers, shelves or every card; they delay reading and make
navigation feel slower.
