# Downstream Pulse

Downstream Pulse is the name I publish under on LinkedIn and TikTok. It covers Ghana's downstream petroleum market using the National Petroleum Authority's (NPA) OMC Performance Statistics.

## The Question

Which oil marketing companies are growing, which are losing ground, and how concentrated is the market? The NPA releases the raw volumes, but not in a form most people can read quickly.

## Data

- **Source:** NPA OMC Performance Statistics (Excel), published monthly
- **Period compared:** January to May 2025 against January to May 2026
- **Products:** Super (petrol), diesel (gasoil) and LPG

## Method

1. **Parse the NPA workbooks.** Each file has several sheets and repeated header rows. The script reads the product sheets into one long table: company, product, month, volume.
2. **Standardise company names.** The same company can be spelled differently across months ("Star Oil Ltd", "Star Oil Limited", "Star Oil Co."). A mapping table merges these before any ranking.
3. **Keep LPG separate.** NPA reports LPG in kilograms and liquid fuels in litres. Adding them together inflates totals and distorts every market share and ranking. LPG gets its own ranking in kg. If a combined figure is ever needed, the density assumption (about 0.54 kg per litre) is stated on the chart.
4. **Compute the metrics.** Volume by company and product, year-on-year change, market share, rank movement and the Herfindahl-Hirschman Index (HHI) for concentration.
5. **Check outliers against the source.** One OMC showed Super growth of 634.60%. Before publishing, I traced it to NPA's official cumulative sheet and confirmed it.

See [`npa_omc_pipeline.py`](npa_omc_pipeline.py) for the Python version. The same logic is written in SQL in [`sql/omc_metrics.sql`](sql/omc_metrics.sql) (name standardisation, share, YoY and rank with window functions) and [`sql/concentration_and_checks.sql`](sql/concentration_and_checks.sql) (HHI and the outlier check).

## Outputs

- A series of six portrait infographics (1080 px wide, for mobile): overall OMC ranking, Super ranking, diesel ranking, OMCs to watch (two parts), and a company spotlight
- Infographics are built in HTML and rendered to PNG with Playwright at 2× scale, so the HTML source stays editable
- A two-page Power BI executive dashboard (1920 × 1080)

## What I Learned

- A unit error doesn't stay contained. One mixed LPG figure changed totals, shares, HHI and rankings all at once.
- A small ratio between two figures (around 1.46%) is not a unit conversion. It means the figures measure different things.
- Publishing in public raises the bar for checking. Readers in the industry will spot a wrong number.

## Tools

Python (pandas), SQL, Power BI, HTML/CSS, Playwright
