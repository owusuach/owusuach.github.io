-- Downstream Pulse: market concentration (HHI) and figures to check at the source
-- Same tables as omc_metrics.sql.

-- HHI per product for the current year (0 to 10,000 scale).
-- Above 2,500 is usually read as highly concentrated.
WITH clean AS (
    SELECT
        COALESCE(m.standard, v.company_raw) AS company,
        v.product,
        v.year,
        SUM(v.volume) AS volume
    FROM npa_volume v
    LEFT JOIN company_map m
        ON UPPER(TRIM(v.company_raw)) = UPPER(TRIM(m.variant))
    WHERE UPPER(v.company_raw) NOT LIKE '%TOTAL%'
    GROUP BY COALESCE(m.standard, v.company_raw), v.product, v.year
),
shares AS (
    SELECT
        product,
        company,
        100.0 * volume / SUM(volume) OVER (PARTITION BY product) AS share_pct
    FROM clean
    WHERE year = 2026
)
SELECT
    product,
    ROUND(SUM(share_pct * share_pct), 2) AS hhi,
    COUNT(*)                             AS companies
FROM shares
GROUP BY product
ORDER BY product;


-- Growth of 300.00% or more either way: trace each row to NPA's
-- cumulative sheet before it is published.
WITH clean AS (
    SELECT
        COALESCE(m.standard, v.company_raw) AS company,
        v.product,
        v.year,
        SUM(v.volume) AS volume
    FROM npa_volume v
    LEFT JOIN company_map m
        ON UPPER(TRIM(v.company_raw)) = UPPER(TRIM(m.variant))
    WHERE UPPER(v.company_raw) NOT LIKE '%TOTAL%'
    GROUP BY COALESCE(m.standard, v.company_raw), v.product, v.year
),
paired AS (
    SELECT
        company,
        product,
        SUM(CASE WHEN year = 2025 THEN volume ELSE 0 END) AS prior_volume,
        SUM(CASE WHEN year = 2026 THEN volume ELSE 0 END) AS current_volume
    FROM clean
    GROUP BY company, product
)
SELECT
    company,
    product,
    prior_volume,
    current_volume,
    ROUND(100.0 * (current_volume - prior_volume) / prior_volume, 2) AS yoy_pct
FROM paired
WHERE prior_volume > 0
  AND ABS(100.0 * (current_volume - prior_volume) / prior_volume) >= 300
ORDER BY yoy_pct DESC;
