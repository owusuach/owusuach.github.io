# Unit Performance Dashboard

A Power BI prototype that gives ICON Energy's Chief Operating Officer one view of how each business unit is performing against target.

## The Question

The COO needs to see revenue, margins, volumes, project progress and network growth without opening five separate reports.

## Scope

| Unit | What It Tracks |
|---|---|
| Retail | Fuel volumes and sales by station, against target |
| Operations | Projects, and supply and distribution |
| Finance | Revenue and margins |
| Network Development | New stations and pipeline |
| Non Fuel Services | Mart and rentals |

The first scope also included HSE, Brand, Maintenance and Internal Audit. These were taken out of the current release.

## Design

- **Overview page.** One row of six KPI cards, each showing the current figure and its movement against the previous month.
- **One measure pattern for every KPI.** Each KPI has a base measure plus four companions:
  - `vs PM`: the same measure one month back (blank if there is no prior month)
  - `MoM Icon`: ▲ or ▼
  - `MoM Label`: "vs Previous Month: ▲ value"
  - `Label Color`: green for improvement, red for decline, neutral otherwise
- **Data model.** Daily grain for sales, targets and Mart. The date table splits each month into two windows (days 1 to 15, and 16 to month end) for mid-month reviews.
- **Built for the ERP.** The prototype runs on dummy data shaped like the ERP extract (Microsoft Dynamics 365 Business Central), so connecting live data replaces the source, not the model.
- **Saved as a Power BI Project (PBIP)** so the model and report definitions can sit in version control.

See [`kpi_card_pattern.dax`](kpi_card_pattern.dax) for the measures and [`erp_kpis.sql`](erp_kpis.sql) for the SQL that shapes ERP tables into monthly KPIs, a station league table against target, and Mart revenue by month window.

## Tools

Power BI (PBIP), DAX, Power Query, SQL, Microsoft Dynamics 365 Business Central

> Screenshots in this repository use dummy data only.
