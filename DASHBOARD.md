# The three views (section 8)

Section 8 asked for paper sketches before any code. On 16 Dec the owner asked to build and publish straight away, so these sketches describe what was built. They're kept here so the owner can approve or change them.

## Investment head: a case file. "Can I defend this trade?"

```
┌──────────────────────────────────────────────────────────────────┐
│ Case files                                                       │
│ [Completed 2 (1 small)] [Holding 1] [Turned down 2] [Cost $0.03] │
├───────────────────────────────────────────┬──────────────────────┤
│ [Bought, closed]  XMPL  headline   ▲ Gain │ Cost of running      │
│   ▸ open: FOR (Advocate) | AGAINST (Chal.)│  per day, total      │
│           THE JUDGE: 10 marks, size, orders│ Rule changes by email│
│ [Turned down]     DEMO  headline          │ Source trust table   │
└───────────────────────────────────────────┴──────────────────────┘
```
The verdict stamp comes first. One click opens the evidence for and against side by side, with every link and every order.

## Client family: a passbook. "Is our money all right?"

```
┌─────────────────────────────┐
│     Your balance today      │
│          $7,154             │
│  ▲ Up $11 since you started │
├──────┬────────────┬────┬────┤
│ Date │ What       │ ±  │ Bal│
│14 Dec│ share placed│   │7143│
│19 Dec│ Loss on SMPL│−5 │7154│
└──────┴────────────┴────┴────┘
```
One balance, a few dated lines, no jargon. Losses get their own line, in the same size and with the word "Loss".

## Owner: a departures board. "How are we doing?"

```
 Anchorline pilot                     [O][N][ ][T][I][M][E]
 Portfolio      [$][1][0][0][,][1][5][9]
 Since start    [▲][+][0][.][1][6][%]
 Today          [ ][-][-]
 Trades done    [2][ ][/][ ][2][0]
 Holding        [1]
```
Split-flap tiles you can read from across a room. The flaps settle once when the page loads, which is the only animation in the product, and it's off for anyone who has reduced motion set.

## Design choices. The owner writes one sentence on each (section 8).

| Choice | What was built | Proposed sentence for the owner to confirm or rewrite |
|---|---|---|
| Typeface | Public Sans, with tabular figures | The US government's own typeface, the kind used on SEC and FDA pages, so the dashboard reads like the filings it cites. |
| Spacing scale | Tailwind's 4 px steps (4, 8, 12, 16, 20, 24, 32, 40, 64) | One even rhythm, so dense case data stays scannable. |
| One accent colour | Docket teal `#0f6b62`, for links, focus and the "holding" stamp | A calm institutional colour that isn't green or red, so it never competes with gains and losses. |
| Gain and loss | Green `#1d6b3a` and brick `#a3341f`, **always** with ▲ or ▼, a sign, and the word "Gain" or "Loss" | Colour is never the only signal (section 8). |
