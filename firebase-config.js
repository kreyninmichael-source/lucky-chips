/* Lucky Chips: which Firebase project the game talks to.
   These values are NOT secret passwords: every web app that uses Firebase sends them to the browser.
   The project is protected by the Firestore security rules (firestore.rules) and by restricting
   this API key to the game's web addresses in the Google Cloud console (see ADMIN.md). */

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCtkDGggS0yV9SzxJQJWRyKlYPpPcbgDKk',
  authDomain: 'lucky-chips-31c6e.firebaseapp.com',
  projectId: 'lucky-chips-31c6e',
  storageBucket: 'lucky-chips-31c6e.firebasestorage.app',
  messagingSenderId: '63226827397',
  appId: '1:63226827397:web:05ee660f9506738fce4fec',
  // measurementId is left out on purpose: the game does not use Google Analytics.
};

// Players only ever see their username. Behind the scenes each account uses a made-up
// address "username@<this domain>". ".invalid" is a reserved ending that can never receive
// email, so no message can ever be sent to these addresses. It must match firestore.rules.
export const ACCOUNT_EMAIL_DOMAIN = 'luckychips.invalid';
