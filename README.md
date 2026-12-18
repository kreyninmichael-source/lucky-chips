# Lucky Chips

A casino-style browser game played with **fake chips only**: no real money, no purchases, no ads.

**Play it:** https://kreyninmichael-source.github.io/lucky-chips/

- **Slots**: 3 reels, 6 symbols, a 200× jackpot, and 6 themes that unlock as you level up
- **Blackjack**: hit, stand, double down; the dealer stands on 17 and blackjack pays 3:2
- **Roulette**: European wheel with red/black, odd/even and single-number bets (35:1)

You start with 1,000 chips. There's a free 500-chip refill every 10 minutes when you're broke, a daily login bonus that grows over a 7-day streak, XP and levels, achievements, a stats page and a local top-10 leaderboard. Progress is saved in your browser.

## Run it locally

It's plain HTML, CSS and JavaScript with no build step, but it uses JavaScript modules, so it needs a small local web server:

```
python3 -m http.server 8765
```

Then open http://localhost:8765 for the game and http://localhost:8765/tests.html for the tests. Every game number is in `config.js`.
