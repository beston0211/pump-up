# Pump Up: hand-in notes

**Live demo:** https://hearts.beston.one

## Name and one line
**Pump Up.** A clinic manager's read-out of Strep A testing: one screen, plain English, checked by a person before it is shared.

## Who it is for, and what they do with it
A clinic manager or health service lead in a remote community.
- Open **Clinic read-out**, pick their region or community, and read three sentences: how much testing, how fast, who got treated.
- Open **Did it work?** to see whether rapid testing changed time to treatment, and which places are worth a phone call.
- Tap **I've checked this**, then copy the read-out into their own report or message.

## Where a person says yes
- Nothing is shared until the manager taps **I've checked this**. Their name and the date go on the read-out.
- Flags ("testing went quiet", "check before you trust") are reasons to phone a clinic. A person decides what, if anything, to do.
- The app makes no decisions about patients and never scores or ranks communities. Each place is compared only with its own past.

## How we used the data
**Trusted**
- Test results, turnaround hours and days to treatment from `gas_tests`, `gas_visits` and `gas_treatment`.
- A test's final result is the repeat result if there is one, as the dataset README says.
- Community rapid-testing start dates, to split "rapid testing running" from "not yet".

**Threw out, or handled with care**
- December 2025 is only half a month. It is left out of comparisons and is never flagged as quiet.
- Percentages need at least 20 tests behind them. Below that we show the counts.
- Small places are charted by quarter, not month.
- Runs that never gave a valid answer are counted apart, not as negatives.

**Would not claim**
- That rapid testing prevented rheumatic fever. Only 49 cases link back to a test.
- That a rise in the share of positive tests means more Strep A. It depends on who gets tested.
- Anything about real places. Every record is synthetic.

## How to check our numbers
Every figure comes from `scripts/build-insights.mjs`, which reads `data/*.csv` and writes `src/data/insights.json`.
Run `node scripts/build-insights.mjs` to rebuild it. The read-out sentences are written by rules in `src/lib/insights.ts`, not by an AI model.

## What was built before the day
The app shell (poster design, mascot, offline support, the Ask chat and deploy setup) was built the night before on a
generic starter. Everything about Strep A (the data work, Clinic read-out and Did it work?) was built on the day.

Data: Hack for Hearts synthetic dataset, Interfuze (CC BY-NC 4.0).
