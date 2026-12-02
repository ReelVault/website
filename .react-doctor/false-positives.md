# React Doctor waivers

Each entry is a narrow, file-scoped waiver for a finding that the rule's own validation criteria reject. No rule is disabled globally and no code is suppressed inline. Review when the affected code changes.

## `react-doctor/async-await-in-loop`

- **Files:** `src/client/hooks/use-admin-subtitles.ts`, `src/client/hooks/use-bulk-refresh.ts`, `src/client/hooks/use-downloads.ts`, `src/client/hooks/use-plugin-catalog.ts`, `src/pages/setup/components/setup-step-plugins.tsx`
- **Predicate:** sequential `await` inside a loop over chunks or files where iterations are not independent.
- **Evidence:**
  - The rule's validation prompt requires rejecting loops kept sequential for rate-limited services, ordered side effects, cumulative state, retries, or error handling that depends on prior outcomes.
  - `use-admin-subtitles`/`use-bulk-refresh`: a failed chunk stops the run; the delete path also returns the remaining ids on a stream guard (`activeStreamsBlocking`), which depends on earlier results.
  - `use-downloads`: chunked bulk endpoint with a 404/405 fallback; ordering of results is preserved.
  - `use-plugin-catalog`: per-file validation/upload progress feeds a cumulative ETA (`batchClockRef`); parallel uploads would make the progress reporting incorrect.
  - `setup-step-plugins`: plugin installs are deliberately sequential to avoid overloading the server; failures are swallowed per item and the rest continue.
  - `.zcode/audit/18-doctor-bailouts.md` documents these as deliberate sequential batches.
- **Outcome:** waived with evidence. Review if the backend gains a bulk endpoint with documented concurrency limits or the progress/reporting requirements change.

## `unicorn/no-useless-undefined` and `react/jsx-no-literals` in `tests/**`

- **Predicate:** explicit `undefined` arguments and English literal text inside React JSX in test files.
- **Evidence:** `.oxlintrc.json` already disables both rules for `tests/**` with maintainer comments: "An explicit `undefined` argument exercises the nullable-parameter branch" and "Literal English labels are fixture content the tests assert on, not UI copy for the catalogue." React Doctor adopts rule severities but does not apply the repository's per-file lint overrides, so these findings contradict the repository's own policy. They are also excluded from the health score by React Doctor's default `score` surface.
- **Outcome:** waived with evidence; the waiver mirrors the existing scope of the repository's lint configuration. Review if tests start rendering production UI copy or if the oxlint override is removed.
