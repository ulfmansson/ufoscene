# Sweden's refused offshore wind, live

Shows the 26 offshore wind farm applications refused by the 2022–2026 government, what they could have
produced in the wind right now or on a chosen past day, and the estimated effect on the price in SE1–SE4.
Two farms that had a permit but were paused, with the missing state-paid offshore grid as a main reason, are shown in purple and
count only if the viewer chooses so. They are the `PAUSED` list in `scripts/build-farms.mjs`; every "26" on the site leaves them out.
Viewers choose which farms count. The site is in Swedish; how everything is calculated is explained on
the site itself under "Så räknar vi" (`public/metod.js`).

Live at <https://ufoscene.net/wind>: `site/build.sh` bundles it into `site/dist/wind.html`, so it is released with the rest of the site.

- `havsvind.html`: the whole site in one file, made by the command below (not in git). Double-click to open; it needs internet for wind and prices.
- `public/`: the same site as separate files, for a web server: `python3 -m http.server 8410 --directory public`
- `public/model.js`: turbine, shading and price model, shared by the site and the scripts.
- `public/data/year.json`: every third hour of the past year (output per farm, prices), so any choice of farms can be recalculated.
- `public/data/summary.json`: price coefficients, yearly output and the day picker's list. Newer days are fetched when the picker opens, at most 31 of them, so refresh the data about once a month.

After editing `public/`, rebuild the single file with `node scripts/build-standalone.mjs`.

## Refreshing the data

Run these in an empty work folder, with `S` set to the path of `scripts/`:

1. `node $S/build-farms.mjs emodnet.json naturalearth.json` (areas, turbine counts, positions).
   Inputs: the EMODnet WFS layer `emodnet:windfarmspoly` and Natural Earth `ne_10m_admin_0_countries`, both as GeoJSON.
2. `node $S/fetch-history.mjs wind.json 2025-12-01 2026-11-30` (a year of wind at each farm)
3. `python3 $S/fetch-market.py` (prices, production, consumption)
4. `python3 $S/fit-price.py mkt/rows.json coef.json` (how much wind lowers prices)
5. `curl -L 'https://api.frankfurter.dev/v1/2025-11-20..2026-12-17?base=EUR&symbols=SEK' -o fx.json` (exchange rates)
6. `node $S/build-summary.mjs wind.json mkt/rows.json coef.json fx.json`
7. `node $S/validate-danish.mjs emodnet.json` (optional: compares the model with real Danish farms)

To add days after the year to the picker, fetch their wind with `fetch-history.mjs` and pass `wind.json,newer.json`.
Put their prices (Energy-Charts `price?bzn=SE1`…) as `recent_SE1.json`… in a folder given as the last argument.
Update the dates, and the Danish comparison and 60–78 % figures in `metod.js`, which are typed in by hand.

## Before publishing

Open-Meteo's free service is for non-commercial use. Credit the sources listed at the bottom of the page.
