# Mobile and TV strategy

ReelVault Web has one responsive codebase; there is no separate mobile or TV
site. The layout adapts to the viewport and pointer, and TV browsers opt into
D-pad navigation.

## Mobile

- Single-column layouts stack filters, cards and forms; touch-first targets are
  at least 44 px on coarse pointers (`pointer-coarse:` variants) while dense
  mouse layouts keep their smaller sizes.
- Touch controls are visible without hover (`pointer-coarse:opacity-100`), and
  nested custom scroll areas give way to plain page scroll on coarse pointers
  (for example the details episode list).
- Long-press helpers and the touch player gestures are touch-only; vibration is
  guarded where unsupported.
- File pickers use the `sr-only` pattern instead of `display: none` so iOS
  Safari can open the native picker from a button.
- Offline shell/PWA installation needs a secure context: `https://` or
  `localhost` (see README).

## TV

- `isTvDevice()` detects TV user agents (`utils/tv-device.ts`); `data-tv` on
  `<html>` enables the 10-foot styling.
- `useSpatialNavigation()` mounts D-pad/arrow navigation on the browse layouts,
  `/admin`, `/setup` and the auth screens. It is a no-op on non-TV devices and
  lazy-loads the engine only on TV. The player keeps its own arrow-key
  shortcuts.
- TV browsers are best-effort: the supported browser matrix and its minimums
  live in the README.
