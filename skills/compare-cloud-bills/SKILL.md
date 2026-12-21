---
name: compare-cloud-bills
description: Compare two periods of cloud service costs in a local CSV. Use to reconcile the net change, rank the largest movements, flag duplicate services and show credits separately.
---

# Compare cloud bills

For “Why did this month cost more?” confirm which period is previous and which is current. Check that both cover the same accounts, tax treatment and billing scope. Note any partial period or difference in length.

## Prepare the comparison

Use one UTF-8 CSV with these four columns in order. A small example follows.

```csv
service,previous,current,currency
Storage,45.00,40.00,USD
Database,72.50,100.00,USD
Credits,-10.00,-15.00,USD
```

- Use one uppercase three-letter currency per file. Compare different currencies separately.
- Use plain amounts with up to 12 whole digits and six decimal places. Use a leading minus for negative amounts. Enter zero only when confirmed. Keep missing amounts unresolved.
- Use one row per service, excluding totals and subtotals. Review repeated names, including case variants, against the source before combining anything. Preserve the original export.
- Keep credits and refunds as distinct signed rows when the source identifies them. If the source supplies only net figures, state that the split is unavailable.

## Run and reconcile

Run Python 3 from this skill folder. The full sample includes two more services than the short example above. Replace the sample path with the comparison file for the actual review. The limit is 5,000 service rows and 2,000,000 bytes.

```sh
python3 scripts/compare.py assets/costs.csv
```

For the full sample, charges rise by USD 27.00 and credits change by USD −5.00. The net total rises from USD 115.50 to USD 137.50, a change of USD 22.00.

1. Match the previous and current totals to the corresponding source totals. If they disagree, give the difference and identify unresolved rows before stating a cause.
2. Verify that the signed service changes sum to current minus previous. Show credit movements separately so a larger credit is clear.
3. Report the currency, periods, net change and largest movements by absolute amount. Flag services that moved from or to zero. Omit percentage changes from zero.

A change in amount alone cannot establish a price rise or increased usage. Identify which quantity, rate or adjustment would distinguish those explanations. Keep the review local and leave cloud resources unchanged.
