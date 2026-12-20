"""
NPA OMC Performance Statistics pipeline (Downstream Pulse).

Reads NPA product workbooks, standardises company names, keeps LPG (kg)
apart from liquid fuels (litres), and computes year-on-year change,
market share, rank movement and HHI.

Usage:
    python npa_omc_pipeline.py data/npa_2025.xlsx data/npa_2026.xlsx --names name_map.csv

The NPA layout changes from time to time, so check SHEETS and the header
row against the files you download before running.
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path

import pandas as pd

# Sheet name in the NPA workbook -> (product label, unit)
SHEETS = {
    "PREMIUM": ("Super", "L"),
    "GASOIL": ("Diesel", "L"),
    "LPG": ("LPG", "kg"),
}

LIQUID_UNIT = "L"


def clean_name(raw: str) -> str:
    """Normalise spacing, punctuation and common suffixes before mapping."""
    name = str(raw).upper().strip()
    name = re.sub(r"[.,]", "", name)
    name = re.sub(r"\b(LIMITED|LTD|PLC|COMPANY|CO)\b", "", name)
    return re.sub(r"\s+", " ", name).strip()


def load_workbook(path: Path, year: int) -> pd.DataFrame:
    """Return one long table: company, product, unit, year, volume."""
    frames = []
    for sheet, (product, unit) in SHEETS.items():
        df = pd.read_excel(path, sheet_name=sheet)
        df = df.rename(columns={df.columns[0]: "company"})
        df = df[df["company"].notna()]
        df = df[~df["company"].astype(str).str.contains("TOTAL", case=False)]
        month_cols = [c for c in df.columns if c != "company"]
        df["volume"] = df[month_cols].apply(pd.to_numeric, errors="coerce").sum(axis=1)
        frames.append(
            df[["company", "volume"]].assign(product=product, unit=unit, year=year)
        )
    return pd.concat(frames, ignore_index=True)


def standardise(df: pd.DataFrame, name_map: pd.DataFrame | None) -> pd.DataFrame:
    """Merge spelling variants so each company appears once."""
    df = df.copy()
    df["company_key"] = df["company"].map(clean_name)
    if name_map is not None:
        lookup = dict(zip(name_map["variant"].map(clean_name), name_map["standard"]))
        df["company_std"] = df["company_key"].map(lookup).fillna(df["company_key"].str.title())
    else:
        df["company_std"] = df["company_key"].str.title()
    return df.groupby(["company_std", "product", "unit", "year"], as_index=False)["volume"].sum()


def product_metrics(df: pd.DataFrame, prior: int, current: int) -> pd.DataFrame:
    """Share, rank and YoY per product. Products are never summed across units."""
    wide = df.pivot_table(
        index=["product", "unit", "company_std"], columns="year", values="volume", aggfunc="sum"
    ).fillna(0).reset_index()
    wide = wide.rename(columns={prior: "prior", current: "current"})

    out = []
    for (product, unit), g in wide.groupby(["product", "unit"]):
        g = g.copy()
        g["share_prior"] = g["prior"] / g["prior"].sum() * 100
        g["share_current"] = g["current"] / g["current"].sum() * 100
        g["share_change_pp"] = g["share_current"] - g["share_prior"]
        g["yoy_pct"] = (g["current"] / g["prior"].where(g["prior"] > 0) - 1) * 100
        g["rank_prior"] = g["prior"].rank(ascending=False, method="min").astype(int)
        g["rank_current"] = g["current"].rank(ascending=False, method="min").astype(int)
        g["rank_move"] = g["rank_prior"] - g["rank_current"]
        out.append(g)
    return pd.concat(out, ignore_index=True)


def liquid_totals(metrics: pd.DataFrame) -> pd.DataFrame:
    """Overall ranking for liquid fuels only (litres). LPG stays separate."""
    liquids = metrics[metrics["unit"] == LIQUID_UNIT]
    total = liquids.groupby("company_std", as_index=False)[["prior", "current"]].sum()
    total["share_current"] = total["current"] / total["current"].sum() * 100
    total["yoy_pct"] = (total["current"] / total["prior"].where(total["prior"] > 0) - 1) * 100
    total["rank_current"] = total["current"].rank(ascending=False, method="min").astype(int)
    return total.sort_values("rank_current")


def hhi(shares_pct: pd.Series) -> float:
    """Herfindahl-Hirschman Index on a 0-10,000 scale."""
    return float((shares_pct ** 2).sum())


def flag_outliers(metrics: pd.DataFrame, threshold_pct: float = 300.0) -> pd.DataFrame:
    """Rows to trace back to the NPA cumulative sheet before publishing."""
    return metrics[metrics["yoy_pct"].abs() >= threshold_pct]


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("prior_file", type=Path)
    p.add_argument("current_file", type=Path)
    p.add_argument("--prior-year", type=int, default=2025)
    p.add_argument("--current-year", type=int, default=2026)
    p.add_argument("--names", type=Path, help="CSV with columns: variant, standard")
    p.add_argument("--out", type=Path, default=Path("output"))
    args = p.parse_args()

    raw = pd.concat([
        load_workbook(args.prior_file, args.prior_year),
        load_workbook(args.current_file, args.current_year),
    ])
    name_map = pd.read_csv(args.names) if args.names else None
    df = standardise(raw, name_map)
    metrics = product_metrics(df, args.prior_year, args.current_year)

    args.out.mkdir(exist_ok=True)
    metrics.round(2).to_csv(args.out / "product_metrics.csv", index=False)
    liquid_totals(metrics).round(2).to_csv(args.out / "liquid_fuel_ranking.csv", index=False)
    flag_outliers(metrics).round(2).to_csv(args.out / "check_against_source.csv", index=False)

    for product, g in metrics.groupby("product"):
        print(f"{product}: HHI {hhi(g['share_current']):,.2f}")


if __name__ == "__main__":
    main()
