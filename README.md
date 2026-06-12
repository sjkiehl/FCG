# Football Card Game

A browser-based football card game powered by `cards.csv` and `decks.csv`.

## How it works

1. Choose an offense team and a defense team.
2. The game draws **3 random cards** from your team's deck (offense and defense cards mixed).
3. You pick one card — ideally an offense card on offense, or a defense card on defense, but any card can be played.
4. The card's **TYPE** is the play (`IR`, `OR`, `SP`, `MP`, `LP`) — e.g. Slade Harmon is **LP** (long pass). No separate play call.
5. The game draws **1 random card** from the other team's deck.
6. Look up the defense card's color for that play type (its `IR`/`OR`/`SP`/`MP`/`LP` column).
7. Look up that same color on your card (`BLU`/`GRN`/`YLW`/`RED` columns) — that number is the yards gained or lost.
8. The game runs for **120 plays** (30 per quarter, 60 per half).
9. Opening drive: **1st & 10 from the 25**.
10. **Halftime:** the team that did not start with the ball gets it at the 25.
11. **4th down:** punt (other team at their own 25, 75 yards to go), field goal (auto-good within 35 yards), or go for it.
12. **Field flips** on every possession change — the team with the ball always drives toward the TD endzone on screen.
13. **Failed 4th down** without punting/FG: other team gets the ball at the spot (field flips).
14. **TO turnover:** other team gets the ball at the original line of scrimmage (field flips).

## Example

- You play **Marshall Moss** (TYPE **OR**).
- Defense card shows **YLW** in its `OR` column.
- Marshall Moss's **YLW** value is **0** → no gain.
- If the defense color were **BLU** and your card's **BLU** value were **60**, you'd gain 60 yards.

`TO` in either step is a turnover (ball at the original line of scrimmage).

## Run locally

### Option A: open `index.html` directly

The game loads embedded data from `data.js`. After you edit `cards.csv` or `decks.csv`, regenerate it:

```powershell
.\update-data.ps1
```

The script prints each team's deck size. Empty slots in columns 5-20 are ignored.

### Option B: local server (live CSV)

If you run a local server, the game reads `cards.csv` and `decks.csv` directly — no rebuild step:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Deck slots

`decks.csv` supports **20 card slots per team** (columns `1` through `20`). Add card IDs in any slot; leave unused slots blank. Teams with fewer than 3 cards cannot start a game.

**Slots 1–4** are **mechanic** cards for that team. In-game, those cards show a purple **MECHANIC** bar at the **top** (based on deck position, not the player’s `TEAM` on the card). Play type stays on a black bar at the **bottom** for now.

## Card mechanics (future)

`cards.csv` has an optional **MECHANIC** column. When filled in, that custom text replaces the default **MECHANIC** label on the top bar. The bottom play-type bar can later be swapped for FG/punt data.

## Files

- `cards.csv` — card stats and matchup outcomes
- `decks.csv` — team decks (columns 1-20 are card IDs)
- `index.html` — game UI
- `game.js` — draw, compare, and field logic
- `styles.css` — layout and field styling
