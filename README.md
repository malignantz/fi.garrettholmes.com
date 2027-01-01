Projects Key: `project:fi-garrettholmes`

# Withdrawal Calculator

**Live:** https://fi.garrettholmes.com

A free, static calculator that answers one question for someone living off a portfolio: how much
could I spend this year? It has no login, no ads and no tracking, and nothing typed into it leaves
the browser.

The rule works out the year's spending again each January and never sets it below an optional
**floor** while the money lasts. A **limit on cuts**, on by default since rule 1.1.0, keeps a year's
planned spending from falling more than 25% below last year's, as far as the money goes; rises are
not capped. The figure is shown as a steadier **base** and a **bonus**, the part most likely to
shrink; with the shock rule off (the default) the split names the parts and does not change the
amount: what holds is the floor and the limit on cuts. It recalculates every January from the portfolio's value,
the years left, a return assumption built from stock valuations, and the present value of outside
income such as Social Security. The page shows what that rule would have done in every past start
year since 1881 and compares it with the fixed 4% rule, Vanguard's dynamic rule, Guyton-Klinger
and VPW.

This is an educational tool, not advice. See the methodology page on the site for the formula, the
data, what was tested and what did not hold up.

## Where things are

| Path | What |
| --- | --- |
| `docs/spec/rule-v1.md` | The rule, exactly. Code follows this page. |
| `docs/01-decisions.md` | Numbered decisions and their reasons. |
| `docs/plans/` | The original build plan and the assessment of it. |
| `docs/research/` | Data construction, the check of the plan's claims, and the five research backtests (B1 to B5). |
| `docs/design/ui-brief.md` | Interface rules. |
| `src/engine/` | The calculation engine in TypeScript (pure functions; `README.md` inside). |
| `src/engine/ss/` | Social Security benefit calculation. |
| `research/` | The independent Python implementation and the data build (`README.md` inside). |
| `tests/reference/` | Cases exported by the Python code; the TypeScript engine must match them to the cent. |
| `src/lib/`, `src/base-and-bonus/`, `src/methodology/` | The three pages (Svelte 5): calculator, Base & Bonus explained, methodology. |
| `src/data/` | Returns data, dated market values, Social Security tables (`README.md` has licences). |
| `CHANGELOG.md` | Rule versions. |

## Run it

```sh
npm install
npm run dev        # local page
npm test           # engine, Social Security, reference and page-logic tests
npm run check      # type checks
npm run build      # static site in dist/
npm run deploy     # checks, tests, build, then publishes to Cloudflare
```

Rebuilding the data and the reference cases needs Python 3; see `research/README.md`.

## Hosting

Static files served by a Cloudflare Worker (`wrangler.jsonc`) on the custom domain
`fi.garrettholmes.com`. `public/_headers` sets a content security policy that blocks every request
to another origin. GitHub Actions runs the tests on each push; publishing is done from the build
machine with `npm run deploy`.

## Licences

Code: MIT (`LICENSE`). `src/data/returns.json` is adapted from the Jordà-Schularick-Taylor
Macrohistory Database and is CC BY-NC-SA 4.0; see `src/data/README.md` for the full notices. The
site is non-commercial.
