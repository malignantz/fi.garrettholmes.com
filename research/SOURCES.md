# Sources

Downloaded by `research/fetch_data.py` on 2026-12-31 into `research/raw/<dir>/` (one new directory per
source; the files are untrusted data and are read only by `python -I`). `research/raw/manifest.json`
records the same details on each run.

| Dir | File | URL | sha256 | Bytes |
| --- | --- | --- | --- | --- |
| `shiller` | `ie_data.xls` (saved 2026-12-04) | https://img1.wsimg.com/blobby/go/e5e77e0b-59d1-44d9-ab25-4763ac982e53/downloads/0d0587e6-7cac-4f90-aca1-314aab25f4ae/ie_data.xls?ver=1796408277969 (linked from https://shillerdata.com) | `fff204626299078fb5ddfa31272739579de493f8e8a68efdf2ebcdc33578f447` | 1,666,560 |
| `shiller_yale` | `ie_data.xls` (ends Sept 2023; comparison only) | http://www.econ.yale.edu/~shiller/data/ie_data.xls | `0df9392b7dacf91f756e92c8db508ad903c4588b43f3253680eec3dd8b40db68` | 1,628,672 |
| `jst` | `JSTdatasetR6.xlsx` | https://www.macrohistory.net/app/download/9834512569/JSTdatasetR6.xlsx | `c1bb91fe56ea50d4f27af5c0fc897d481e89ae38ce41eaecab62134c9354981d` | 1,408,158 |
| `jst_dta` | `JSTdatasetR6.dta` (same data, Stata; not used) | https://www.macrohistory.net/app/download/9834512469/JSTdatasetR6.dta | `b0ebb74a8d1b5b1bc9033fc46a6dcc578736afff8ce1e1086b7840f2649e79b3` | 1,098,335 |
| `jst_doc` | `JST_documentationR6.pdf` | https://www.macrohistory.net/app/download/9834516169/JST_documentationR6.pdf | `36b428724246409f52b760d7803bc05a1281677abc7a67d28567a21c1c44e1f2` | 2,181,397 |
| `jst_rore_doc` | `JST_RORE_Documentation_R6.pdf` | https://www.macrohistory.net/app/download/9918957869/JST_RORE_Documentation_R6.pdf | `5fa4ec8e4986f6359ea27811bbb9772fa46a4fc644e081025276a720644908d0` | 306,478 |

Download links on the JST page (https://www.macrohistory.net/database/) carry a `?t=` cache-buster,
dropped above. The shillerdata.com link changes (`?ver=`) when Shiller saves a new version; if it
fails, copy the new link from https://shillerdata.com into `fetch_data.py`. The Yale address is the
fallback.

## Terms

- **Shiller data:** published freely by Robert J. Shiller; cite the source.
- **JST Macrohistory Database:** CC BY-NC-SA 4.0 (non-commercial, attribution, share-alike). Cite
  Jordà, Schularick and Taylor (2017), "Macrofinancial History and the New Business Cycle Facts", NBER
  Macroeconomics Annual 31; and Jordà, Knoll, Kuvshinov, Schularick and Taylor (2019), "The Rate of
  Return on Everything, 1870-2015", Quarterly Journal of Economics 134(3). `src/data/returns.json` is
  derived from it and carries the same licence.

## Typed in by hand (in `build_series.py`, with the reason)

- Germany, December mark-dollar rates 1913-1916 and 1919-1924: Board of Governors of the Federal
  Reserve System, *Banking and Monetary Statistics 1914-1941* (1943), Table 171, p. 671 (cents per
  mark; cents per billion paper marks in Dec 1923; cents per gold Reichsmark from Oct 29, 1924).
  FRASER: https://fraser.stlouisfed.org/files/docs/publications/bms/1914-1941/BMS14-41_complete.pdf
  (PDF page 669), read 2026-12-31 and checked against the page image. Public domain.
- Japan, year-end Nikkei 225 levels 1945 40.53, 1946 28.72, 1947 39.31 (unofficial back-calculation):
  https://en.wikipedia.org/wiki/Nikkei_225, read 2026-12-31. A weak source, used only because JST has
  no Japanese equity return for 1946-1947; see `docs/research/data-construction.md` for why it barely
  matters.
