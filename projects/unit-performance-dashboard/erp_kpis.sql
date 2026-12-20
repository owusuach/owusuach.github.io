-- Unit Performance Dashboard: KPI views from ERP-style tables
-- Table and column names are generic, not the live ERP schema.
-- Standard SQL (CTEs and window functions). Runs on SQL Server, PostgreSQL and SQLite.
--
-- Expected tables (daily grain):
--   sales(sale_date, month_key, station, product, volume, revenue, cost)
--   targets(target_date, month_key, station, product, volume_target, revenue_target)
--   mart_sales(sale_date, month_key, station, revenue)
--   dim_date(date, month_key, month_window)
--   month_key is an integer such as 202612


-- 1. Monthly retail performance against target, with month-on-month change
--    (feeds the base, vs PM and MoM measures on the overview cards)
WITH actual AS (
    SELECT month_key,
           SUM(volume)         AS volume,
           SUM(revenue)        AS revenue,
           SUM(revenue - cost) AS margin
    FROM sales
    GROUP BY month_key
),
target AS (
    SELECT month_key,
           SUM(volume_target)  AS volume_target,
           SUM(revenue_target) AS revenue_target
    FROM targets
    GROUP BY month_key
)
SELECT
    a.month_key,
    a.volume,
    t.volume_target,
    ROUND(100.0 * a.volume / NULLIF(t.volume_target, 0), 2)               AS volume_vs_target_pct,
    a.revenue,
    ROUND(100.0 * a.revenue / NULLIF(t.revenue_target, 0), 2)             AS revenue_vs_target_pct,
    ROUND(100.0 * a.margin / NULLIF(a.revenue, 0), 2)                      AS margin_pct,
    LAG(a.revenue) OVER (ORDER BY a.month_key)                             AS revenue_pm,
    ROUND(100.0 * (a.revenue - LAG(a.revenue) OVER (ORDER BY a.month_key))
          / NULLIF(LAG(a.revenue) OVER (ORDER BY a.month_key), 0), 2)      AS revenue_mom_pct
FROM actual a
LEFT JOIN target t ON t.month_key = a.month_key
ORDER BY a.month_key;


-- 2. Station league table for the month: volume against target and rank
WITH station_month AS (
    SELECT s.month_key, s.station, SUM(s.volume) AS volume
    FROM sales s
    GROUP BY s.month_key, s.station
),
station_target AS (
    SELECT month_key, station, SUM(volume_target) AS volume_target
    FROM targets
    GROUP BY month_key, station
)
SELECT
    m.month_key,
    m.station,
    m.volume,
    t.volume_target,
    ROUND(100.0 * m.volume / NULLIF(t.volume_target, 0), 2)                 AS achievement_pct,
    RANK() OVER (PARTITION BY m.month_key
                 ORDER BY 1.0 * m.volume / NULLIF(t.volume_target, 0) DESC) AS achievement_rank
FROM station_month m
LEFT JOIN station_target t
    ON t.month_key = m.month_key AND t.station = m.station
ORDER BY m.month_key, achievement_rank;


-- 3. Non Fuel Services: Mart revenue per station by month window
--    dim_date carries month_window: 'Window 1' (days 1 to 15), 'Window 2' (day 16 to month end)
SELECT
    m.month_key,
    m.station,
    d.month_window,
    SUM(m.revenue) AS mart_revenue
FROM mart_sales m
JOIN dim_date d ON d.date = m.sale_date
GROUP BY m.month_key, m.station, d.month_window
ORDER BY m.month_key, m.station, d.month_window;
