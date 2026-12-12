# Pump Up: hand-in notes

**Live demo:** https://hearts.beston.one

## Name and one line
**Pump Up.** The outreach team's run sheet: today's stops, what is waiting at each, spoken aloud, and it works with no signal.

## Who it is for, and what they do with it
**The outreach nurse or health worker on the road between remote clinics**, and the clinic manager they report to.
- **Today's run (Gold).** One poster per stop: injections due, injections running late, follow-ups still open. The route draws on a map. Tap Listen for a spoken briefing while driving. Tap "Done here" at each stop, even with no signal; it sends when the phone is back in range.
- **A result comes in.** When a clinic's test machine reports Strep A, a follow-up job lands on that clinic's stop straight away. In the demo we replay a real machine message from the dataset.
- **Jobs follow people.** If someone is staying in another community, their follow-up sits with the clinic where they are now.
- **Did we show up?** Each stop shows the share of injections the service gave on time. It measures the service, not the patient.
- **Clinic read-out (Bronze).** Three plain sentences, four numbers and three charts for any region or community.
- **Did it work? (Silver).** Whether rapid testing changed time to treatment, which places went quiet, and which numbers to check before trusting.

## Where a person says yes
- The run sheet shows **counts per clinic only**: no names and no ordering of people. Each clinic decides who to see first.
- A stop is only marked done when the outreach worker taps it.
- A clinic read-out is not shared until the manager taps **I've checked this**. Their name and the date go on it.
- Flags are reasons to phone a clinic. A person decides what, if anything, to do.
- The app never scores or ranks communities. Each place is compared only with its own past.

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

- "Today" is the last day in the data, 15 December 2025.
- 39 analyser messages appear twice in the raw file. We count each message ID once.
- 962 people were treated despite a negative result. They are not counted as "Strep A treated".

**Would not claim**
- That rapid testing prevented rheumatic fever. Only 49 cases link back to a test.
- That a rise in the share of positive tests means more Strep A. It depends on who gets tested.
- Anything about real places. Every record is synthetic.

## How to check our numbers
Every figure comes from `scripts/build-insights.mjs`, which reads `data/*.csv` and writes `src/data/insights.json`.
Run `node scripts/build-insights.mjs` to rebuild it. The read-out sentences are written by rules in `src/lib/insights.ts`, not by an AI model.

Data: Hack for Hearts synthetic dataset, Interfuze (CC BY-NC 4.0).
