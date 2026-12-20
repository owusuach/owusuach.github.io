-- Downstream Pulse: OMC metrics in SQL
-- Written in standard SQL (CTEs and window functions). Runs on SQL Server,
-- PostgreSQL and SQLite.
--
-- Expected tables (loaded from the NPA OMC Performance Statistics workbooks):
--   npa_volume(company_raw, product, unit, year, month, volume)
--     product: 'Super' | 'Diesel' | 'LPG'
--     unit:    'L' for liquid fuels, 'kg' for LPG
--   company_map(variant, standard)   -- spelling variants -> one standard name

-- 1. Standardise company names and aggregate per company, product and year
WITH clean AS (
    SELECT
        COALESCE(m.standard, v.company_raw) AS company,
        v.product,
        v.unit,
        v.year,
        SUM(v.volume) AS volume
    FROM npa_volume v
    LEFT JOIN company_map m
        ON UPPER(TRIM(v.company_raw)) = UPPER(TRIM(m.variant))
    WHERE UPPER(v.company_raw) NOT LIKE '%TOTAL%'
    GROUP BY COALESCE(m.standard, v.company_raw), v.product, v.unit, v.year
),

-- 2. Put prior and current year side by side
paired AS (
    SELECT
        company,
        product,
        unit,
        SUM(CASE WHEN year = 2025 THEN volume ELSE 0 END) AS prior_volume,
        SUM(CASE WHEN year = 2026 THEN volume ELSE 0 END) AS current_volume
    FROM clean
    GROUP BY company, product, unit
)

-- 3. Share, YoY and rank within each product. Products are never added
--    across units, so LPG (kg) has its own ranking.
SELECT
    product,
    unit,
    company,
    prior_volume,
    current_volume,
    ROUND(100.0 * current_volume / SUM(current_volume) OVER (PARTITION BY product), 2) AS share_pct,
    ROUND(100.0 * current_volume / SUM(current_volume) OVER (PARTITION BY product)
        - 100.0 * prior_volume / SUM(prior_volume) OVER (PARTITION BY product), 2)     AS share_change_pp,
    CASE WHEN prior_volume > 0
         THEN ROUND(100.0 * (current_volume - prior_volume) / prior_volume, 2) END     AS yoy_pct,
    RANK() OVER (PARTITION BY product ORDER BY prior_volume DESC)                      AS rank_prior,
    RANK() OVER (PARTITION BY product ORDER BY current_volume DESC)                    AS rank_current
FROM paired
ORDER BY product, rank_current;
