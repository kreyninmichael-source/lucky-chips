/* Lucky Chips: talking to Firebase (accounts and online saves).
   - Passwords go straight to Firebase Authentication. The game never stores them.
   - Each player's save lives in their own private Firestore document: saves/{their account id}.
   - The game saves to this device right away and uploads to Firestore at most every 30 seconds
     (and when the page is hidden), so the free plan's limits are never a problem. */
import { FIREBASE_CONFIG, ACCOUNT_EMAIL_DOMAIN } from '../firebase-config.js';
import { normalizeUsername } from './logic/account.js';
import { initializeApp } from '../lib/firebase/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  updateProfile, EmailAuthProvider, reauthenticateWithCredential, deleteUser,
} from '../lib/firebase/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp,
  collection, query, orderBy, limit, where, getDocs, getCountFromServer,
} from '../lib/firebase/firebase-firestore.js';

const SYNC_EVERY_MS = 30 * 1000;
const LOAD_TIMEOUT_MS = 6000;

let app = null;
let auth = null;
let db = null;

export const isConfigured = () => !!(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
export const emailFor = username => `${normalizeUsername(username)}@${ACCOUNT_EMAIL_DOMAIN}`;
export const usernameFromEmail = email => String(email || '').split('@')[0];

export function init() {
  if (app || !isConfigured()) return;
  app = initializeApp(FIREBASE_CONFIG);
  auth = getAuth(app);
  db = getFirestore(app);
}

// Wait for Firebase to tell us who (if anyone) is logged in on this device.
export function currentUser() {
  init();
  if (!auth) return Promise.resolve(null);
  return new Promise(resolve => {
    const stop = onAuthStateChanged(auth, user => {
      stop();
      resolve(user);
    });
  });
}

// Turn Firebase error codes into plain words.
export function friendlyError(e) {
  const code = (e && e.code) || '';
  const map = {
    'auth/email-already-in-use': 'That username is taken. Try another one.',
    'auth/invalid-credential': 'Wrong username or password.',
    'auth/wrong-password': 'Wrong username or password.',
    'auth/user-not-found': 'Wrong username or password.',
    'auth/invalid-email': 'That username can’t be used.',
    'auth/weak-password': 'That password is too weak.',
    'auth/too-many-requests': 'Too many tries. Please wait a few minutes and try again.',
    'auth/network-request-failed': 'No internet connection. Connect and try again.',
    'auth/requires-recent-login': 'Please log out and log back in, then try again.',
    'auth/operation-not-allowed': 'Accounts are switched off in Firebase (Email/Password sign-in is not enabled yet).',
    'permission-denied': 'The online save was refused. (Check the Firestore security rules.)',
    unavailable: 'No internet connection. Connect and try again.',
  };
  return map[code] || `Something went wrong (${code || (e && e.message) || 'unknown error'}).`;
}

export async function createAccount(displayName, password) {
  init();
  const cred = await createUserWithEmailAndPassword(auth, emailFor(displayName), password);
  await updateProfile(cred.user, { displayName: String(displayName).trim() }).catch(() => {});
  return cred.user;
}

export async function logIn(username, password) {
  init();
  const cred = await signInWithEmailAndPassword(auth, emailFor(username), password);
  return cred.user;
}

export async function logOut() {
  init();
  await flushNow().catch(() => {});
  await signOut(auth);
}

// ------------------------------------------------------------------ saves
const timeout = (ms, msg) => new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error(msg), { code: 'unavailable' })), ms));

// Read this player's online save. Returns { updatedAt, save } or null. Throws if offline.
export async function loadSave(uid) {
  init();
  const snap = await Promise.race([getDoc(doc(db, 'saves', uid)), timeout(LOAD_TIMEOUT_MS, 'Timed out')]);
  if (!snap.exists()) return null;
  const d = snap.data();
  return { updatedAt: Number(d.updatedAt) || 0, save: String(d.save || '') };
}

let pending = null; // the latest payload waiting to be uploaded
let timer = null;
let writing = null;
let uidForSync = null;

// Remember the latest save; it is uploaded within 30 seconds.
export function queueSave(uid, payload) {
  if (!isConfigured()) return;
  uidForSync = uid;
  pending = payload;
  if (!timer) timer = setTimeout(() => { timer = null; flushNow().catch(e => console.warn('Online save failed, will retry.', e)); }, SYNC_EVERY_MS);
}

// Upload the latest save right now (when the page is hidden, before logging out, after creating an account).
export async function flushNow() {
  if (!pending || !uidForSync) return writing;
  clearTimeout(timer);
  timer = null;
  const p = pending;
  pending = null;
  writing = setDoc(doc(db, 'saves', uidForSync), {
    v: 3,
    username: p.username,
    displayName: p.displayName,
    updatedAt: p.updatedAt,
    serverTime: serverTimestamp(),
    save: p.save,
    wallet: p.wallet,
    bank: p.bank,
    totalApprox: p.totalApprox,
  }).catch(e => {
    if (!pending) pending = p; // keep it and try again later
    if (!timer) timer = setTimeout(() => { timer = null; flushNow().catch(() => {}); }, SYNC_EVERY_MS);
    throw e;
  });
  return writing;
}

// The public leaderboard entry made when an account is created (STEP 9 keeps it up to date).
export async function createLeaderboardEntry(uid, displayName, totalChips) {
  init();
  await setDoc(doc(db, 'leaderboard', uid), {
    username: normalizeUsername(displayName),
    displayName: String(displayName).trim(),
    level: 1,
    rank: 'Wood 1',
    rankIndex: 0,
    total: String(totalChips),
    totalApprox: Number(totalChips),
    biggestWin: '0',
    biggestWinApprox: 0,
    serverTime: serverTimestamp(),
  });
  lbLast = Date.now(); // the rules allow the next update 30 seconds from now
}

// ------------------------------------------------------------------ shared leaderboard (STEP 9)
// The rules allow one update every 30 seconds. Normal changes wait for the next free moment;
// a rank up is sent the moment the 30 seconds allow it.
const LB_EVERY_MS = 31 * 1000; // one second of margin over the rule
let lbLast = 0; // when our last leaderboard write was accepted
let lbTimer = null;
let lbMake = null; // builds the newest entry when it is time to send
let lbUid = null;
async function lbSend() {
  lbTimer = null;
  if (!lbMake || !lbUid) return;
  const entry = lbMake();
  try {
    await setDoc(doc(db, 'leaderboard', lbUid), { ...entry, serverTime: serverTimestamp() });
    lbLast = Date.now();
  } catch (e) {
    // Too soon (another device wrote) or offline: try again after the next 30 seconds.
    // permission-denied here almost always means "less than 30 seconds since the last update".
    if (e.code !== 'permission-denied') console.warn('Leaderboard update will retry.', e.code || e);
    lbLast = Date.now();
    lbTimer = setTimeout(lbSend, LB_EVERY_MS);
  }
}
export function queueLeaderboard(uid, makeEntry, { urgent = false } = {}) {
  if (!isConfigured()) return;
  lbUid = uid;
  lbMake = makeEntry;
  if (lbTimer && !urgent) return; // already waiting to send the newest entry
  clearTimeout(lbTimer);
  const wait = Math.max(0, lbLast + LB_EVERY_MS - Date.now());
  lbTimer = setTimeout(lbSend, urgent ? wait : Math.max(wait, 2000));
}

// The four boards. Rank sorts by rank first, then total chips.
const BOARD_FIELD = { total: 'totalApprox', level: 'level', rank: 'rankIndex', biggest: 'biggestWinApprox' };
export async function fetchBoard(kind, size = 50) {
  init();
  const field = BOARD_FIELD[kind];
  // Rank: fetch a few more and break ties by total chips here (no extra database index needed).
  const snap = await getDocs(query(collection(db, 'leaderboard'), orderBy(field, 'desc'), limit(kind === 'rank' ? size * 2 : size)));
  let rows = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
  if (kind === 'rank') rows.sort((a, b) => (b.rankIndex || 0) - (a.rankIndex || 0) || (b.totalApprox || 0) - (a.totalApprox || 0));
  return rows.slice(0, size);
}
// Your place on a board (1 = first), counted on the server.
export async function myPosition(kind, me) {
  init();
  const col = collection(db, 'leaderboard');
  const field = BOARD_FIELD[kind];
  const above = await getCountFromServer(query(col, where(field, '>', me[field] || 0)));
  let n = above.data().count;
  if (kind === 'rank') {
    // same rank, more chips
    const same = await getDocs(query(col, where('rankIndex', '==', me.rankIndex || 0)));
    n += same.docs.filter(d => (d.data().totalApprox || 0) > (me.totalApprox || 0)).length;
  }
  return n + 1;
}
export async function fetchEntry(uid) {
  init();
  const d = await getDoc(doc(db, 'leaderboard', uid));
  return d.exists() ? { uid, ...d.data() } : null;
}

// ------------------------------------------------------------------ delete account
// Asks Firebase to check the password again, then removes the save, the leaderboard entry and the account.
export async function deleteAccount(password) {
  init();
  const user = auth.currentUser;
  if (!user) throw Object.assign(new Error('Not logged in'), { code: 'auth/requires-recent-login' });
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  pending = null;
  clearTimeout(timer);
  timer = null;
  await deleteDoc(doc(db, 'saves', user.uid));
  await deleteDoc(doc(db, 'leaderboard', user.uid));
  await deleteUser(user);
}
