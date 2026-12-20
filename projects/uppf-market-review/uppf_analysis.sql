-- Ghana UPPF Market Review: market dimensions in SQL
-- Standard SQL (CTEs and window functions). Runs on SQL Server, PostgreSQL and SQLite.
--
-- Expected table (from NPA UPPF consolidated orders):
--   uppf_orders(order_date, year, ppmc, product, depot, quantity)
--
-- Reminder: quantity is product loaded against UPPF, not pump sales.


-- 1. Market size by year and product, with year-on-year change
WITH yearly AS (
    SELECT year, product, SUM(quantity) AS volume
    FROM uppf_orders
    GROUP BY year, product
)
SELECT
    year,
    product,
    volume,
    ROUND(100.0 * volume / SUM(volume) OVER (PARTITION BY year), 2) AS product_mix_pct,
    ROUND(100.0 * (volume - LAG(volume) OVER (PARTITION BY product ORDER BY year))
          / LAG(volume) OVER (PARTITION BY product ORDER BY year), 2) AS yoy_pct
FROM yearly
ORDER BY product, year;


-- 2. PPMC share and rank by year, with rank movement against the prior year
WITH ppmc_year AS (
    SELECT year, ppmc, SUM(quantity) AS volume
    FROM uppf_orders
    GROUP BY year, ppmc
),
ranked AS (
    SELECT
        year,
        ppmc,
        volume,
        ROUND(100.0 * volume / SUM(volume) OVER (PARTITION BY year), 2) AS share_pct,
        RANK() OVER (PARTITION BY year ORDER BY volume DESC)            AS rank_in_year
    FROM ppmc_year
)
SELECT
    year,
    ppmc,
    volume,
    share_pct,
    rank_in_year,
    LAG(rank_in_year) OVER (PARTITION BY ppmc ORDER BY year) - rank_in_year AS places_gained,
    ROUND(share_pct - LAG(share_pct) OVER (PARTITION BY ppmc ORDER BY year), 2) AS share_change_pp
FROM ranked
ORDER BY year, rank_in_year;


-- 3. How concentrated is the market? Share held by the top 5 and top 10 PPMCs each year
WITH ppmc_year AS (
    SELECT year, ppmc, SUM(quantity) AS volume
    FROM uppf_orders
    GROUP BY year, ppmc
),
ranked AS (
    SELECT
        year,
        volume,
        RANK() OVER (PARTITION BY year ORDER BY volume DESC) AS rnk,
        SUM(volume) OVER (PARTITION BY year)                 AS market
    FROM ppmc_year
)
SELECT
    year,
    COUNT(*)                                                                         AS active_ppmcs,
    ROUND(100.0 * SUM(CASE WHEN rnk <= 5  THEN volume ELSE 0 END) / MAX(market), 2) AS top5_share_pct,
    ROUND(100.0 * SUM(CASE WHEN rnk <= 10 THEN volume ELSE 0 END) / MAX(market), 2) AS top10_share_pct
FROM ranked
GROUP BY year
ORDER BY year;
