# Admin UI rules

The admin panel follows the same three page archetypes everywhere. New pages must reuse the shared pieces in `src/pages/admin/admin-ui.tsx` instead of rebuilding headers, cards or action bars.

## Page archetypes

| Archetype | Use it for                                                                    | Shell                                                                                                   |
| --------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| List      | Libraries, users, plugins, media, metadata, logs, downloads, audit, providers | `AdminPageHeader` + `AdminSection` + shared filter/search bar                                           |
| Detail    | One entity, read-mostly with focused actions                                  | `AdminPageHeader` + `AdminSection` blocks; `AdminBackLink` to the list                                  |
| Editor    | Create or edit a large object                                                 | `AdminEditorPage`, `AdminFormSection`, `AdminStickyActions`, optional summary column, `AdminDangerZone` |

Small read-only information belongs in an inline `AdminInfoPanel` (collapsible), not a modal.

## Dialogs

A dialog is reserved for a **short confirmation or acceptance**:

- delete/ban/revoke/uninstall/purge/stop,
- restore/apply/overwrite confirmation,
- stream-block acknowledgement.

A dialog must not contain a whole create/edit form, a gallery, a picker with search results, a multi-section editor or a multi-step preview. Those belong on a page or an inline full-width panel. `tests/ui/admin-dialog-policy.test.ts` enforces the allowlist.

## Shared primitives

`src/pages/admin/admin-ui.tsx`:

- `AdminPageHeader` — icon, eyebrow, title, description, count/badge, page actions.
- `AdminSection` — titled card for a read-only or small block.
- `AdminEditorPage` — back link, page header and optional sticky summary column.
- `AdminFormSection` — a section of a form with a leading icon and description.
- `AdminStickyActions` — the single save/cancel bar at the bottom of an editor.
- `AdminDangerZone` — destructive actions with a visible explanation.
- `AdminInfoPanel` — collapsible inline information.
- `AdminBackLink` — typed navigation back to any admin list or parent detail.
- `AdminSearch`, `AdminStatCard` — shared toolbar/stats pieces.

## Layout rules

- One `h1` per page, supplied by `AdminPageHeader`.
- Page gap is `gap-6`; form sections use `gap-4`/`gap-5`.
- Primary action on the right, destructive actions visually separated.
- Editors use a two-column layout on `lg` and stack on smaller screens; the summary/actions column follows the form.
- Use the existing typography, `Card`, `Badge`, `Button` and `Field` components. No page-specific duplicate design systems.
- `Card` owns surfaces: `variant` for tone (`subtle`, `accent`, `muted`, `danger`, `success`, `interactive`), `padding` for density (`dense` p-3, `compact` p-4, `roomy` p-6, `none` for composed cards), `size="xs"` for text-xs panels and `orientation="horizontal"` for list rows. Pass layout classes only; never visual overrides. Code blocks, alert banners, overlays, toasts and skeletons stay as their own primitives.
- Preserve deep links: filters, paging and tab state live in the URL where the page already supports it.

## Accessibility

- Every icon-only button has an accessible name.
- Section headings are real headings, not styled paragraphs.
- Confirmation dialogs have a title and description.
- Validation errors sit next to their field and are announced with `aria-invalid`/`role="alert"`.
- Touch targets are at least 40 px in the admin area.

## Migration checklist

1. Pick the archetype; do not add a dialog for a create/edit flow.
2. Replace hand-built headers/cards with the shared primitives.
3. Move large dialog content to a route page (preferred) or inline panel.
4. Keep `ConfirmAction` only for the final write/destructive step.
5. Add a test that the editor has no dialog role and the confirmation still exists.
