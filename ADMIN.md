# Lucky Chips: admin guide

Your Firebase project: **lucky-chips-31c6e** (free Spark plan).
Console: https://console.firebase.google.com/project/lucky-chips-31c6e

Never click "Upgrade", "Blaze" or "Get $300 credit". The game only needs the free plan.

## Delete a player's account (for example, a forgotten password)

1. **Find their account ID.** Go to Authentication → Users:
   https://console.firebase.google.com/project/lucky-chips-31c6e/authentication/users
   - Search for `theirusername@luckychips.invalid` (all lowercase).
   - Copy the **User UID** (a long code like `OHYqgd2E6DRfQXa9k03rDzkHFyx2`).
2. **Delete their save.** Go to Firestore Database → Data:
   https://console.firebase.google.com/project/lucky-chips-31c6e/firestore/databases/-default-/data
   - Open the **saves** collection and click the document whose name is that UID.
   - Click the **⋮** menu → **Delete document**.
3. **Delete their leaderboard entry** the same way: open **leaderboard**, find the document with that UID, then **⋮** → **Delete document**.
4. **Delete the login itself.** Back in Authentication → Users, click **⋮** on their row → **Delete account**.

They can now create a new account, even with the same username. Their old save stays on their own device but is never used again, because the new account has a different UID.

## Update the security rules

The rules live in `firestore.rules` in the repo. To change them:
1. Open https://console.firebase.google.com/project/lucky-chips-31c6e/firestore/rules
2. Replace everything in the editor with the contents of `firestore.rules`.
3. Click **Publish**.

## Test the security rules (Rules Playground)

On the Rules page, click **Rules Playground** (it's in the editor area). For each test, set the options below, click **Run**, and check the result.

| Test | Simulation type | Location | Authenticated | Expected |
|---|---|---|---|---|
| Read someone else's save | get | `saves/someoneElse` | On, Firebase UID `me` | **Denied** |
| Read your own save | get | `saves/me` | On, Firebase UID `me` | **Allowed** |
| Edit someone else's score | update | `leaderboard/someoneElse` | On, Firebase UID `me` | **Denied** |
| Delete someone's entry | delete | `leaderboard/someoneElse` | On, Firebase UID `me` | **Denied** |
| Read anything logged out | get | `saves/me` | Off | **Denied** |

## Lock the API key to your web addresses

The `apiKey` in `firebase-config.js` is not a password, but it should only work from your game's addresses.
1. Open https://console.cloud.google.com/apis/credentials?project=lucky-chips-31c6e (sign in with the same Google account).
2. Under **API Keys**, click the key named **Browser key (auto created by Firebase)**.
3. Under **Application restrictions**, choose **Websites** (it may be called "HTTP referrers").
4. Click **Add** for each of these addresses:
   - `https://kreyninmichael-source.github.io/*`
   - `https://lucky-chips-31c6e.firebaseapp.com/*`
   - `http://localhost:8765/*`
   - `http://127.0.0.1:8765/*`
5. Leave **API restrictions** as they are, then click **Save**. Changes can take up to 5 minutes.

If the live game suddenly can't log in, check that your GitHub Pages address is in this list exactly.

## Keep an eye on the free limits

Firestore → **Usage** shows reads and writes per day. The free plan allows 50,000 reads and 20,000 writes a day. The game uploads each player's save at most twice a minute, which is far below this for a group of friends.

## Good to know

- Players can still change the copy of their save on their own device using the browser's developer tools; no browser game can fully stop that. The leaderboard rule blocks impossible jumps (more than 10,000x in one update).
- The `LC.debug` testing helpers only work on `localhost` (your own computer), never on the live site.
