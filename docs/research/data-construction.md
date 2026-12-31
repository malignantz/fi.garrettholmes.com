# How the return data were built

Written 2026-12-31. Covers `src/data/returns.json`, built by `research/build_series.py` from the
files that `research/fetch_data.py` downloads (hashes in `research/SOURCES.md`). Every figure on this
page comes from `research/out/build_report.txt` and `research/out/claims-check.txt`, which the build
writes. All returns are real (after US inflation), in US dollars, by calendar year, 1871 to 2020.

## Sources

| Series | Source | File used |
| --- | --- | --- |
| `usStock`, `inflation`, `capeUS`, `usBond` | Robert Shiller's monthly data, `ie_data.xls` | Current file linked from https://shillerdata.com, last saved 2026-12-04, sha256 `fff20462…f447` |
| `exUsStock`, `bill` | Jordà-Schularick-Taylor Macrohistory Database, release 6 (`JSTdatasetR6.xlsx`), CC BY-NC-SA 4.0 | https://www.macrohistory.net/database/, downloaded 2026-12-31 |
| Germany 1913-1924 exchange rates | Federal Reserve Board, *Banking and Monetary Statistics 1914-1941* (1943), Table 171, p. 671 | FRASER PDF; values typed in `build_series.py` and checked against the page image |
| Japan 1946-1947 equity | Unofficial back-calculated Nikkei 225 year-end levels, via Wikipedia | Typed in `build_series.py` |

**Shiller file.** The old copy at `econ.yale.edu/~shiller/data/ie_data.xls` stops at September 2023.
The build uses the current shillerdata.com file (saved 2026-12-04). The build compares the two:
every 1871-2020 value of `usStock`, `inflation`, `usBond` and `capeUS` is identical in both files. The
Yale address stays in `fetch_data.py` as a fallback.

## US series (Shiller)

- **`usStock`.** S&P Composite price plus dividends. Shiller's prices are monthly averages of daily
  closes, and his dividend is an annual rate, so one-twelfth is reinvested each month. The return for
  year Y is the real total-return index in January Y+1 over January Y, deflated by Shiller's CPI.
  This is the January-to-January convention of cFIREsim and FI Calc. The build recomputes the index
  from price, dividend and CPI, and it matches Shiller's own "real total return price" column to
  6e-15.
- **`inflation`.** Shiller CPI, January Y+1 over January Y. Before 1913 Shiller's monthly CPI is
  interpolated from annual figures.
- **`capeUS`.** Shiller's P/E10 for January of the year: the value known when the year's decision is
  made. It starts in January 1881, so earlier years are `null`. Rounded to 2 places.
- **`usBond`.** Shiller's real total bond return index (a 10-year Treasury priced from GS10, monthly),
  January to January. The build checks it against his monthly nominal bond returns deflated by CPI
  (match to 1e-15). This is Shiller's series, not JST's.

**Check against JST's own US equity series (1872-2020).** JST's calendar-year nominal return and
Shiller's December-to-December return differ by 0.76 points a year on average (mean −0.27 points,
correlation 0.993). Against our January-to-January real series the yearly gap is larger (mean
absolute 3.9 points, correlation 0.96), as expected from the one-month shift in timing. Over the long
run they agree: 1900-2020 geometric mean real 6.53% (JST, deflated by December CPI) against 6.73%
(Shiller, January to January); 1881-2020: 6.45% against 6.59%.

## Bills

`bill` is JST's US `bill_rate` (nominal, calendar year), deflated by US CPI December to December from
Shiller's file. Before the 1920s JST's US short rate is not a Treasury bill (it is a flat 6% in the
1870s). Bills are not used by the rule; they are there for the cash-buffer test (brief B4).

## Ex-US stocks

### What the series is

For each country with JST equity data, the dollar real return in year Y is

```
(1 + eq_tr[Y]) × (xrusd[Y-1] / xrusd[Y]) / (1 + US inflation Dec-to-Dec[Y]) − 1
```

where `eq_tr` is JST's nominal local total return and `xrusd` is local currency per US dollar.

The countries are then combined with weights equal to each country's GDP in the previous year,
converted to dollars at that year's exchange rate. The weights are renormalised each year over the
countries that have data, which amounts to rebalancing once a year.

US inflation here is December to December (from Shiller's monthly CPI) because JST returns run from
year end to year end. For 1871, which has no December 1870 CPI, the January figure is used.

### Countries

Fifteen countries (16 with the US, which is where the plan's "16-country" comes from). Canada and
Ireland are in JST but have no equity returns. Every country, once it enters, has a return in every
year through 2020 (after the two fills below).

| Country | Years | Country | Years |
| --- | --- | --- | --- |
| Australia | 1871-2020 | Japan | 1886-2020 |
| Belgium | 1871-2020 | Netherlands | 1900-2020 |
| Denmark | 1873-2020 | Norway | 1881-2020 |
| Finland | 1896-2020 | Portugal | 1871-2020 |
| France | 1871-2020 | Spain | 1900-2020 |
| Germany | 1871-2020 | Sweden | 1871-2020 |
| Italy | 1871-2020 | Switzerland | 1900-2020 |
| United Kingdom | 1871-2020 | | |

Eight countries in 1871, ten from 1881, all fifteen from 1900. Typical GDP weights: in 1913 Germany
23%, the UK 22%, France 19%, Italy 9%, Japan 5%; in 1990 Japan 31%, Germany 15%, France 12%, the UK
11%, Italy 10%; in 2020 Japan 22%, Germany 17%, the UK 13%, France 12%.

### Judgement calls

1. **GDP units.** JST reports GDP in millions, billions or trillions of local currency, depending on
   the country (its documentation's section headings). The build converts all of them to billions
   before weighting. Without this, Australia, Belgium and Spain carried most of the weight; this was
   a bug in the first draft, caught when the weights looked wrong.
2. **GDP gaps.** Where GDP is missing (Netherlands 1914-1920 and 1940-1944, Norway 1940-1945,
   Germany 1945, Japan 1945), the dollar GDP used for weights is interpolated geometrically between
   the nearest years. This affects weights only.
3. **Exchange-rate timing.** Before about 1946, JST's exchange rates are mostly annual averages
   (MeasuringWorth, League of Nations, Bordo-Jonung). From about 1946 to 1960 they are black-market
   rates (Reinhart-Rogoff), and after that end-of-year IMF rates. Equity returns run year end to year
   end. For stable currencies the mismatch is noise that cancels over time. In a hyperinflation it
   produces absurd single years, and the build fixes those cases (items 4 and 5). Elsewhere the
   recorded rates are used unchanged.
4. **Germany 1913-1924: December exchange rates.** The JST annual averages give Germany a dollar
   return of +814% in 1923 and −87% in 1924. The build replaces the rates used for returns with
   December averages of daily New York quotes from the Federal Reserve's *Banking and Monetary
   Statistics*, for 1913-1916 and 1919-1924. There are no New York quotes from April 1917 to September
   1919, so 1917 and 1918 keep JST's value. With December rates, German stocks return −82% in dollars
   in 1919, −43% in 1922 and +330% in 1923; German share prices in gold terms did recover several-fold
   in 1923 from their late-1922 low. GDP weights keep JST's average rates, because GDP is a flow over
   the year.
5. **Germany 1945-1949: interpolated exchange rate.** JST has no 1945 rate. Its 1946-1949 figures are
   parallel-market rates that straddle the June 1948 currency reform, and they give a dollar return
   of +700% in 1949. The build replaces 1945-1949 with a straight line, on a log scale, between JST's
   December 1944 rate (2.49 Reichsmarks per dollar) and its 1950 rate (4.20 Deutsche Marks per
   dollar). The local equity collapse stays in: JST records −88% in 1948. The cumulative dollar
   return over 1945-1950 depends only on the two end points, so this choice moves the loss between
   years but does not change its size. Germany then loses 22% in 1945, 30% in 1946 and 90% in 1948,
   and gains 122% in 1949 (all in real dollars).
6. **Closed exchanges.** JST spreads the price change over the years an exchange was shut (Spain
   1937-1940, Portugal 1975-1977; flagged `eq_tr_interp`). The build spreads the exchange rate the
   same way, between the year before the closure and its last year, so the dollar loss is spread
   evenly too. The losses stay in the series: Portugal loses about 55% a year in real dollars for
   three years.
7. **Japan 1946-1947: filled.** JST has no Japanese equity return for these two years (the Tokyo
   exchange was shut from August 1945 to May 1949). Dropping Japan for two years would sell it at the
   1945 rate and miss the yen's collapse from 6.9 to 238 per dollar. The build fills the local return
   with the unofficial back-calculated Nikkei price change (−29% in 1946, +37% in 1947, no dividends).
   The dollar result is −98% in 1946 and −5% in 1947. Assuming zero local return instead would change
   the two-year total by 3%, because the currency dominates.
8. **Official versus black-market rates around 1946.** JST switches from wartime official rates to
   black-market rates in 1946, so France (−84%), Finland (−77%), the Netherlands (−69%) and Japan show
   their whole wartime currency loss in 1946, after dollar gains during 1940-1942 at the pegged rates.
   The build keeps this as recorded. Spreading it over the war years would also be defensible, but
   it would mean replacing the data with a guess.
9. **What is not in the data.** Russia (1917) and China (1949), where investors lost everything, are
   not in JST. The ex-US series is therefore a survivors' series and flatters history.

Without fixes 4-7, the ex-US series has nearly the same long-run mean (1881-2020 geometric 5.80%,
against 5.12% with the fixes). It is much more volatile, though (20.1% against 17.3%), with a best
year of +122% (1949, from the German currency-reform artefact). The difference in means comes
mostly from the timing changes, which move German returns into years where Germany carried a
different weight.

### GDP-weighted or equal-weighted

The shipped `exUsStock` is GDP-weighted. Reasons:

- It is the brief's default. GDP is the usual stand-in for market size when market capitalisation is
  missing, which it is for most of this history.
- It is closer to the published world ex-US figures. Dimson, Marsh and Staunton give 4.3% real for
  1900-2022 and 1900-2023, from a broader sample that keeps the failed markets. Our GDP-weighted
  series gives 4.85% for 1900-2020, and the equal-weighted one 5.85%.
- Equal weighting gives Finland, Denmark and Portugal the same weight as Germany and Japan. Small
  markets with high returns then lift the result.

The equal-weighted series is in `research/out/series.csv` (`exUsEqual`) for comparison.

### Against the plan's 6.7%

The plan says the 60/40 US and ex-US series "returned 6.7% real from 1880 to 2020". Geometric means of
the yearly 60/40 mix (rebalanced yearly):

| Period | GDP-weighted (shipped) | Equal-weighted | GDP-weighted, rates as recorded |
| --- | --- | --- | --- |
| 1880-2020 | 6.47% | 6.83% | 6.78% |
| 1881-2020 | 6.33% | 6.70% | 6.65% |

Arithmetic means are 7.5-8.0%, so the plan meant the geometric mean. Equal weighting over 1881-2020
gives exactly 6.70%, so the plan's scripts probably equal-weighted the countries, or used JST's
exchange rates without fixes. The shipped construction is **0.23 points below** the plan's figure
for 1880-2020 (6.47%).

## Summary statistics

Real, from the unrounded series. Geometric mean = annualised return; volatility = standard deviation
of yearly returns.

| 1881-2020 | Arithmetic mean | Geometric mean | Volatility | Worst year | Best year |
| --- | --- | --- | --- | --- | --- |
| US stocks | 8.16% | 6.59% | 18.1% | −38.0% | +53.1% |
| Ex-US stocks (GDP) | 6.52% | 5.12% | 17.3% | −39.6% | +65.6% |
| Ex-US stocks (equal) | 7.39% | 6.06% | 16.7% | −46.9% | +65.4% |
| 60/40 mix (GDP) | 7.50% | 6.33% | 15.6% | −37.2% | +53.1% |
| US 10-year bonds | 2.62% | 2.27% | 8.6% | −15.0% | +38.1% |
| US bills | 1.64% | 1.51% | 5.2% | −14.6% | +16.6% |
| US inflation | 2.54% | 2.40% | 5.4% | −13.3% | +19.7% |

| 1900-2020 | Arithmetic mean | Geometric mean | Volatility |
| --- | --- | --- | --- |
| US stocks | 8.43% | 6.73% | 18.8% |
| Ex-US stocks (GDP) | 6.44% | 4.85% | 18.4% |
| Ex-US stocks (equal) | 7.35% | 5.85% | 17.8% |
| 60/40 mix (GDP) | 7.63% | 6.33% | 16.4% |
| US bonds | 2.23% | 1.88% | 8.6% |
| US bills | 1.08% | 0.97% | 4.8% |

Worst years and worst runs, 1881-2020 (US years run January to January; ex-US years are calendar
years):

| Series | Worst years | Worst 10 years | Worst 20 years |
| --- | --- | --- | --- |
| US | 1931 −38.0%, 2008 −35.6%, 1937 −32.6%, 1917 −31.9%, 1974 −29.4% | −4.4% a year from 1999 | +0.7% a year from 1962 |
| Ex-US (GDP) | 2008 −39.6%, 1946 −37.2%, 1920 −34.9%, 1919 −29.9%, 2001 −25.0% | −10.3% a year from 1911 | −3.1% a year from 1901 |
| 60/40 mix (GDP) | 2008 −37.2%, 1946 −30.2%, 1931 −30.1%, 1974 −27.5%, 1937 −23.6% | −6.0% a year from 1911 | −0.3% a year from 1901 |

## Against published figures

- **US.** Our 6.73% real for 1900-2020 sits beside the UBS Yearbook's 6.6% for 1900-2025 and 6.38%
  for 1900-2022 (`docs/research/reference-figures.md`). Shiller's January-average convention gives a
  slightly higher figure than calendar-year data: JST's own US series gives 6.53% for 1900-2020.
- **Ex-US.** Our 4.85% (GDP) and 5.85% (equal) for 1900-2020 are above the Yearbook's 4.3% for world
  ex-US. The Yearbook includes markets that failed and weights by market value. Ours keeps only
  survivors, so it is too high by an unknown amount.
- **Bonds and bills.** US bonds 1.88% and bills 0.97% real for 1900-2020, against the Yearbook's 1.6%
  and 0.5% for 1900-2025 (different bond maturity and an end date that includes the 2022 bond losses).

## Limits

- Timing differs: US returns run January average to January average; ex-US returns run year end to
  year end. A shock in late December lands in different years in the two halves of the mix.
- Exchange rates before 1946 are mostly annual averages; only Germany is corrected.
- Survivorship: no Russia, China, Austria-Hungary or other markets that stopped.
- The ex-US weights are GDP, not market value.
- The series ends in 2020 (JST release 6).
