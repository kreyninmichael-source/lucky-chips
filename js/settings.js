/* Lucky Chips: the Settings page (account part). STEP 3 adds sound, theme and the rest,
   and moves it into the Me tab. */
import * as Cloud from './cloud.js';

{
  const LC = window.LC;

  function render() {
    const acct = LC.account();
    LC.$('#setUser').textContent = acct.displayName;
    const online = Cloud.isConfigured();
    LC.$('#logoutBtn').classList.toggle('hidden', !online);
    LC.$('#deleteBtn').closest('.settings-card').classList.toggle('hidden', !online);
  }

  async function logOut() {
    const btn = LC.$('#logoutBtn');
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Logging out…';
    LC.save();
    try {
      // Upload the latest save first (but don't wait forever if offline).
      await Promise.race([Cloud.flushNow(), LC.sleep(4000)]);
      LC.stopSaving();
      await Cloud.logOut();
    } catch (e) {
      console.warn(e);
    }
    location.hash = '';
    location.reload();
  }

  // The only confirmation popup besides leaving mid-round. It asks for the password again.
  function confirmDelete() {
    LC.modal({
      title: 'Delete your account?',
      html: `<p>This removes your account, your saved progress and your leaderboard entry. <b>It can't be undone.</b></p>
        <p>Type your password to confirm:</p>
        <input class="auth-input" id="delPw" type="password" autocomplete="current-password" aria-label="Password">
        <p class="auth-error" id="delErr" role="alert"></p>`,
      buttons: [
        { label: 'Cancel' },
        {
          label: 'Delete forever',
          cls: 'btn-danger',
          onClick: () => {
            const pw = LC.$('#delPw').value;
            const err = LC.$('#delErr');
            const btn = LC.$('.modal-actions .btn-danger');
            if (!pw) {
              err.textContent = 'Type your password first.';
              return false;
            }
            btn.disabled = true;
            btn.textContent = 'Deleting…';
            Cloud.deleteAccount(pw)
              .then(() => {
                LC.forgetThisDevice();
                location.hash = '';
                location.reload();
              })
              .catch(e => {
                err.textContent = Cloud.friendlyError(e);
                btn.disabled = false;
                btn.textContent = 'Delete forever';
              });
            return false; // keep the popup open until it's done
          },
        },
      ],
    });
    setTimeout(() => { const i = LC.$('#delPw'); if (i) i.focus(); }, 80);
  }

  LC.settings = {
    init() {
      LC.$('#logoutBtn').addEventListener('click', logOut);
      LC.$('#deleteBtn').addEventListener('click', confirmDelete);
      LC.registerScreen('settings', { onShow: render });
      render();
    },
  };
}
