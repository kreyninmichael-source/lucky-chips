# Lucky Chips

A casino-style browser game played with **fake chips only**: no real money, no purchases, no ads.

**Play it:** https://kreyninmichael-source.github.io/lucky-chips/

- **Slots**: 3 reels, 6 symbols, a 200× jackpot, and 6 themes that unlock as you level up
- **Blackjack**: hit, stand, double down; the dealer stands on 17 and blackjack pays 3:2
- **Roulette**: European wheel with red/black, odd/even and single-number bets (35:1)

Players create an account (username and password, no email). Progress is saved on the device and online (Firebase, free plan), so it follows you to any device. See `PRIVACY.md` for what is stored and `ADMIN.md` for running the Firebase project.

Games: Slots, Blackjack, Roulette, Plinko, Mines and Crash. Every game number is in `config.js`. Work in progress on the `big_update` branch is tracked in `PROGRESS.md`.

## Run it locally

It's plain HTML, CSS and JavaScript with no build step, but it uses JavaScript modules, so it needs a small local web server:

```
python3 -m http.server 8765
```

Then open http://localhost:8765 for the game and http://localhost:8765/tests.html for the tests. Every game number is in `config.js`.
