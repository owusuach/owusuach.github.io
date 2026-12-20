# NPABI Semantic Model

NPABI is a Power BI Desktop semantic model for tracking fuel volumes. It holds the measures that my other reports reuse.

## The Problem

Fuel volumes in Ghana run from thousands to billions of litres. Reports need the same core measures (total volume, prior period, change, share) and one consistent way to display them.

## What I Built

- **A shared DAX measure library.** Base measures for volume, then time comparisons (previous month, year on year), change, share and rank built on top of them.
- **Dynamic number formatting.** One format string expression displays every volume as K, M or B at two decimal places (for example 75.00M L or 1.33B L). LPG shows in kg.
- **Claude connected to the model.** Through the Power BI Modeling MCP server, Claude can read the model's tables and relationships, draft measures, and create them in the open model. I review and test each one before it stays.

See [`measures.dax`](measures.dax) for the pattern.

## How the AI Workflow Runs

1. I describe the measure in plain language: what it should count, at what grain, and how it should behave when there is no prior period.
2. Claude reads the model through the MCP server and writes the DAX against the real table and column names.
3. I check the result against a known figure in a table visual before using it in a report.

Claude drafts the measures. I review and test every one.

## Tools

Power BI Desktop, DAX, Power BI Modeling MCP server, Claude
