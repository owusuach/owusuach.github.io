# Ghana UPPF Market Review

A review of Ghana's Unified Petroleum Price Fund (UPPF) consolidated orders, written for ICON Energy's Chief Operating Officer and delivered in parts.

## The Question

How big is the UPPF market, how has it changed over the years, and where do the PPMCs stand within it? The first part covers market dimensions and how they have shifted year by year.

## Data

- **Source:** NPA UPPF consolidated orders
- **Grain:** loading orders by PPMC, product, depot and period
- **Model:** Power BI, with Power Query for cleaning and DAX for the measures

## An Important Caveat

UPPF records show what was loaded, not what was sold at the pump. Some PPMCs load more against their stations than those stations sell. The review reads UPPF volume as product lifted and never treats it as retail sales.

## Method

1. Load and clean the consolidated orders in Power Query: standardise PPMC names, product codes and dates.
2. Build a date table and measures for volume, share, year-on-year change and rank by PPMC and product.
3. Query the same data in SQL to cross-check the Power BI figures: market size and product mix by year, PPMC share and rank movement, and the share held by the top 5 and top 10 PPMCs. See [`uppf_analysis.sql`](uppf_analysis.sql).
4. Write each part around a few questions the COO needs to answer, with the figures that support them.

## Approach to Writing

Each part opens with what changed and why it matters, then the evidence. It ends with questions for leadership rather than a summary. Implications for ICON are included only where the data supports them.

## What This Shows

- Reading a regulatory dataset for what it does and doesn't measure
- Building a Power BI model that serves a written executive report, not just a dashboard
- Writing analysis for a senior reader who has to decide something

## Tools

Power BI, Power Query, DAX, SQL

> The internal report and ICON-specific conclusions are not published here. This page describes the data and method only.
