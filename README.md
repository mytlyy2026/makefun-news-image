# The World — 3 December 2026

[![news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/mytlyy2026/makefun-news-image/rank.svg)](https://make.fun/bounty/news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/mytlyy2026/makefun-news-image/reward.svg)](https://make.fun/bounty/news-image-20261203)

A newspaper front page drawn entirely in code, summing up the world news of
**3 December 2026** in a single image. Entry for the
[make.fun bounty news-image-20261203](https://make.fun/bounty/news-image-20261203).

## What the picture shows

Five stories from 1–3 December 2026, each dated honestly in the picture:

1. **Kim ends first state visit to China** — Xi and Kim pledge closer ties
   (visit 1–3 Dec; first such state visit since 1982). AP / Reuters.
2. **Warren Buffett dies at 96** — Berkshire Hathaway says its honorary
   chairman died peacefully in Omaha. **Died Dec 1**, not Dec 3. CNN.
3. **Oil near $96 as tankers hit mines** — Brent rose for a third day after
   tankers caught fire near the Strait of Hormuz. Dec 3. Reuters.
4. **Nvidia's Huang faces Senate grilling** — the CEO testifies Dec 3 on
   export controls and how AI chips reached China. No hearing outcome is
   claimed, because none had happened yet. USA TODAY.
5. **224 feared dead as migrant boat capsizes** — a Senegalese official told
   the BBC 224 are feared dead after the Dec 1 sinking; the toll is
   **not confirmed**. Toll reported Dec 2. BBC.

Plus an "ALSO TODAY" strip: South Korea's Supreme Court upholds a 5-year
term for former first lady Kim Keon Hee (Dec 3), and Norway removes the Nobel
Peace Prize committee chair 8 days before the ceremony (Dec 2).

## How it works

`main.ts` (Node 22, standard library only) draws the whole page at run time —
no image files, no fonts, no network, no randomness, no clock:

- a hand-written 5×7 bitmap font (capitals, digits, common punctuation),
  scaled up for headlines and body text;
- five hand-drawn geometric icons (train on a red carpet, portrait bust,
  burning tanker, Senate podium with a chip, capsized boat);
- a hand-written PNG encoder (raw RGBA scanlines → `node:zlib` deflate →
  IHDR / IDAT / IEND chunks with CRC32).

Running it twice produces byte-identical output.

## Run it

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png — 1024x1024 PNG, well under the 1 MiB limit
```

## Sources

Reuters, AP, CNN, BBC, USA TODAY — 3 December 2026. Dates and figures are
taken from those reports; unconfirmed tolls are marked as feared, never as
confirmed.
