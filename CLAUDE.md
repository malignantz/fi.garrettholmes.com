# fi.garrettholmes.com — rules for agents

- Read README.md first, then `docs/01-decisions.md`. The rule is defined in `docs/spec/rule-v1.md`;
  the code follows the spec, not the other way round.
- Follow the global git rules: changes go on a branch for Garrett to merge unless he says otherwise.
  (The first build on 2026-12-31 went straight to `main` because the repository was new.)
- Two implementations must stay in step: Python in `research/` and TypeScript in `src/engine/`.
  A change to the rule changes the spec first, then both, then `tests/reference/` is regenerated
  (`research/README.md` has the command) and `npm test` must pass to the cent. Never edit a
  reference file by hand, and never loosen a tolerance to make a test pass.
- A change to the rule's results bumps `RULE_VERSION` in `src/engine/VERSION.ts` and adds a line to
  `CHANGELOG.md`. Saved plans and links carry the version they were made with.
- Privacy is a promise on the page. No analytics, no request to any other origin, no font or script
  from another site. Plan inputs go in a link only when the reader asks, and only after the `#`. The
  pasted Social Security earnings record never goes into a link, and into an exported file only when
  the reader ticks the box. `public/_headers` enforces this with a content security policy; do not
  widen it.
- `src/data/returns.json` is CC BY-NC-SA 4.0 (adapted from the JST database). Keep the notices in
  `src/data/README.md` and on the methodology page. Nothing commercial on this site: no ads, no
  affiliate links, no paid tier.
- The dated values in `src/data/defaults.json` are entered by hand from their sources (list and
  steps in `docs/research/current-values.md`). Do not scrape Siblis.
- No personal figures in this repository: it is public. Garrett's own plan lives elsewhere.
- Wording on the page: plain English, "would have" and "in the past", never "safe", "guaranteed" or
  "will". Every "never failed" has its caveat next to it. See `docs/design/ui-brief.md`.
- Deploy with `npm run deploy` (checks, tests, build, then `wrangler deploy`). Do not deploy with
  failing tests.
