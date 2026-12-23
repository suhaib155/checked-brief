# The Checked Brief

A crypto market brief, written every 12 hours, that checks every number before anyone reads it. This is a working sample on real public data.

Most price bots post whatever their feed returns. This one tests each source first. If a source is down, late or wrong, the brief still goes out: the number is swapped, labelled or left out, and the owner is told why.

## What it does

1. Reads eight public sources: bitcoin and ether prices from the contracts on Ethereum, a second price source to compare them with, dollar token supply, network fees, CME futures positions, US yields, new crypto filings and market mood.
2. Checks each one: did it answer, is it fresh, is the number believable and, for prices, does the second source agree.
3. Ranks each move against its own history, so a quiet day reads as quiet.
4. Writes drafts for Telegram, X and email from fixed wording. No AI writes the numbers.
5. Locks a draft when someone types a number that isn't in the checked data, or a word that reads as advice.
6. Links each brief to the one before it with a fingerprint, so old briefs can't be changed quietly.

Nothing is posted or sent. A person reads each brief and decides.

## What is in here

| Folder | What it holds |
| --- | --- |
| `public` | The page. Plain HTML, CSS and JavaScript with no build step |
| `supabase/functions/brief` | The data service. `engine.ts` holds the checks and the wording, `index.ts` reads the sources |
| `supabase/schema.sql` | The tables and the two timers |
| `test` | 28 tests with made up readings, and a local server |

## Run it

You need Node 22.18 or newer. There is nothing to install.

```
npm test
npm run dev
```

`npm run dev` serves the page on http://localhost:4173 with made up readings. `node test/server.js --offline` shows what visitors see when the live data doesn't answer.

## Put it online

**Vercel:** choose Add New, then Project, import this repository and press Deploy. `vercel.json` already holds the settings, and there are no keys to add. Vercel's free Hobby plan is for personal, non commercial use, so client work needs a paid plan or another host.

**Any other static host:** publish the `public` folder.

The page reads the demo's data service. To run your own, create a Supabase project, run `supabase/schema.sql` with your project address in it, deploy the `brief` function without JWT checks, then change the `API` line in `public/js/app.js` and the address in `vercel.json`.

## Data and its terms

| Source | Used for |
| --- | --- |
| Chainlink and Uniswap contracts, read through PublicNode | Prices |
| USDT and USDC contracts, read through PublicNode | Dollar token supply |
| CFTC Commitments of Traders | Futures positions |
| US Treasury par yield curve | Yields |
| Federal Register | Filings |
| Alternative.me | Fear and Greed Index, shown with credit |

## Limits

* The lock checks that a number is in the data. It can't tell if a right number sits in the wrong sentence.
* The four Ethereum readings share one connection. If it goes down, prices fall back to the last good reading.
* PublicNode doesn't publish its limits, so a paying client would need a paid connection as well.

Information only. It is not investment advice.
