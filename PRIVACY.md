# Lucky Chips: your data, in plain words

Lucky Chips is a game played with **fake chips only**. There is no real money, nothing to buy, no ads and no prizes. Chips can never be bought or turned into real money.

## What is stored

| What | Where | Why |
|---|---|---|
| Your **username** (the way you typed it, plus an all-lowercase copy) | Firebase (Google) | So you can log in and friends can see your name |
| Your **password** | Firebase Authentication only | To log you in. The game never stores it and nobody can read it. Firebase keeps only a scrambled (hashed) version. |
| A made-up login address, `yourname@luckychips.invalid` | Firebase Authentication | Firebase logins need an address. The `.invalid` ending can never receive email, so nothing is ever sent to it. |
| Your **game save**: chips, bank, level, XP, rank, items, stats, settings | Your private Firestore document, plus a copy on your own device | So your progress follows you to any phone or computer, and the game works offline |
| Your **leaderboard entry**: username and game stats (level, rank, chips, wins and losses, favorite game and so on) | The public leaderboard in Firestore | So friends can compare scores |

**Not collected:** no email, no phone number, no real name, no location, no payment details, no contacts, no advertising IDs and no analytics or tracking.

## Who can see it

- **Your save:** only you, when logged in.
- **Your leaderboard entry:** other logged-in Lucky Chips players can see your username and game stats. Nothing else from your save is public.
- **The game's owner** can see all accounts and saves in the Firebase console, to fix problems or delete an account when asked.
- **Google** stores the data for the owner, because Firebase is a Google service.

## How it is protected

- **Security rules** in the database block everything by default. Only these things are allowed:
  - You can read and change your own save, and nobody else's.
  - You can change your own leaderboard entry, at most once every 30 seconds, and only under your own username.
  - Nobody can delete, rename or change another player's data.
- **Passwords** are handled entirely by Firebase Authentication. They are never in the game's code, the database or your browser's storage.
- **The connection settings are locked**: the game's Firebase key only works from the game's own web address (and from the owner's computer for testing).
- Everything travels over encrypted connections (HTTPS).
- No secret keys or passwords are stored in the game's code or its GitHub repository.

## Your copy on your device

The game also keeps a copy of your save in your browser, so it works offline and loads fast. It syncs with your online save when you're connected. If the same account was played on two devices, the most recently updated save wins.

## Deleting your data

Open **Settings → Delete my account** and type your password. This permanently removes your account, your saved progress and your leaderboard entry, and clears the copy on that device.

## Forgot your password?

There is no way to recover a password, because there is no email on your account. Ask the game's owner to delete your old account; you can then create a new one, even with the same username.
