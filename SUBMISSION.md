# Pump Up: hand-in notes

**Live demo:** https://hearts.beston.one

## Name and one line
**Pump Up.** The outreach coordinator's call list: which clinics to ring today, what to raise with each, and a three-tap log of every call.

## Who it is for, and what they do with it
**The regional outreach coordinator**, whose job is to follow up the person in charge of each clinic so that patients get followed up.
- **Today's calls (Gold).** A daily goal of five calls. The app says who is next, and call-backs that are due come first.
- **What to raise.** Each clinic page lists plain prompts for the conversation: Strep A follow-ups still open, injections running late, injections due soon, testing that went quiet, and test runs worth checking.
- **The globe.** Every clinic is a point on a 3D globe, coloured by where it is in the call cycle. Tap one to see its counts and open it. It works offline.
- **Machines.** One page shows whether each clinic's test analyser is working: which have gone quiet, which are failing more than usual, and a feed of the latest messages. The rules are written on the page.
- **Log the call in three taps.** Did you get through, what did you talk about, when to call back. It saves with no signal and sends when the phone is back in range.
- **Who to call.** The coordinator saves each clinic's contact themselves. It stays on their phone.
- **Jobs follow people.** If someone is staying in another community, their follow-up is raised with the clinic where they are now.
- **Clinic read-out (Bronze).** Three plain sentences, four numbers and three charts for any region or community.
- **Did it work? (Silver).** Whether rapid testing changed time to treatment, which places went quiet, and which numbers to check before trusting.

## Where a person says yes
- The app shows **counts per clinic only**: no patient names and no ordering of people. The clinic decides who to see and when.
- The prompts are reasons to phone a clinic. The coordinator decides what to raise, and ticks what was actually discussed.
- A call is only logged when the coordinator saves it.
- A clinic read-out is not shared until the manager taps **I've checked this**. Their name and the date go on it.
- The app never scores or ranks communities. Clinics are listed by where they are in the call cycle, then A to Z, and each place is compared only with its own past.

## How we used the data
**Trusted**
- Test results, turnaround hours and days to treatment from `gas_tests`, `gas_visits` and `gas_treatment`.
- A test's final result is the repeat result if there is one, as the dataset README says.
- Community rapid-testing start dates, to split "rapid testing running" from "not yet".
- The injection schedule (given, late, missed) and follow-up records after a positive test, for the call prompts.

**Threw out, or handled with care**
- December 2025 is only half a month. It is left out of comparisons and is never flagged as quiet.
- Percentages need at least 20 tests behind them. Below that we show the counts.
- Small places are charted by quarter, not month.
- Runs that never gave a valid answer are counted apart, not as negatives.

- Counts on the call list are as at 15 December 2025, the last day in the data.
- 39 analyser messages appear twice in the raw file. The Machines page counts each message ID once, and the other numbers come from the tests table.
- 962 tests with a negative result had treatment recorded. 447 were lab cultures treated before the result came back (normal practice). 515 were rapid tests treated the same day despite a negative result; these are flagged red on the Error logistics tab. None are counted as "Strep A treated".
- Every duplicate and contradiction is listed, with what we did about it, on the Error logistics tab.

**Would not claim**
- That rapid testing prevented rheumatic fever. Only 49 cases link back to a test.
- That a rise in the share of positive tests means more Strep A. It depends on who gets tested.

## How to check our numbers
Every figure comes from `scripts/build-insights.mjs`, which reads `data/*.csv` and writes `src/data/insights.json`.
Run `node scripts/build-insights.mjs` to rebuild it. The read-out sentences and call prompts are written by rules in `src/lib/insights.ts` and `src/lib/clinics.ts`, not by an AI model.

Data: Hack for Hearts synthetic dataset, Interfuze (CC BY-NC 4.0).
