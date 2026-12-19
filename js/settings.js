/* Lucky Chips: the Settings page (sound and account) and the Sound test page. */
import * as Cloud from './cloud.js';
import { SOUND_LIST, FILE_ONLY } from './sounds.js';

{
  const LC = window.LC;

  // ------------------------------------------------------------ sound settings (saved to the account)
  const S = () => LC.state.settings;
  function renderSound() {
    const st = S();
    LC.$('#musicVol').value = Math.round(st.music * 100);
    LC.$('#sfxVol').value = Math.round(st.sfx * 100);
    LC.$('#musicVolNum').textContent = Math.round(st.music * 100) + '%';
    LC.$('#sfxVolNum').textContent = Math.round(st.sfx * 100) + '%';
    const mute = LC.$('#muteBtn');
    mute.classList.toggle('on', st.muted);
    mute.querySelector('span').textContent = st.muted ? 'Sound off (tap to turn on)' : 'Mute';
    mute.setAttribute('aria-pressed', String(st.muted));
  }
  let saveTimer = null;
  function changed() {
    LC.sound.setSettings(S());
    renderSound();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => LC.save(), 400);
  }

  // ------------------------------------------------------------ themes (STEP 10)
  function renderThemes() {
    const chosen = LC.themes.chosen();
    const season = LC.themes.seasonNow();
    LC.$('#themeGrid').innerHTML = LC.themes.list.map(t => `
      <button class="theme-opt${t.id === chosen ? ' on' : ''}" role="radio" aria-checked="${t.id === chosen}" data-theme-id="${t.id}">
        <span class="to-swatch" data-swatch="${t.id === 'auto' ? season : t.id}"></span>
        <b>${t.label}</b><small>${t.id === 'auto' ? `Now: ${season[0].toUpperCase() + season.slice(1)}` : t.note}</small>
      </button>`).join('');
    LC.$("#effectsToggle").checked = S().effects !== false;
  }

  // ------------------------------------------------------------ graphics (STEP 7)
  const GFX_NAMES = { low: 'Low (2D)', medium: 'Medium', high: 'High' };
  function renderGraphics() {
    const set = S().graphics || 'auto';
    LC.$$('#gfxSeg [data-gfx]').forEach(b => {
      const on = b.dataset.gfx === set;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
    LC.$('#gfxNote').textContent = set === 'auto'
      ? `Auto picked ${GFX_NAMES[LC.three3d.quality()]} for this device. Low is the simple 2D version of each game.`
      : 'Low is the simple 2D version of each game. Medium runs well on phones, High looks best on laptops.';
    LC.$('#cineToggle').checked = S().cinematic !== false;
  }

  // ------------------------------------------------------------ sound test
  // Some sounds need a value (chip size, row, ...): these demos show them off.
  const DEMOS = {
    chip_place: () => [1, 100, 10000].forEach((v, i) => setTimeout(() => LC.sound.play('chip_place', { value: v }), i * 350)),
    plinko_peg: () => { for (let r = 0; r < 8; r++) setTimeout(() => LC.sound.play('plinko_peg', { row: r }), r * 140); },
    plinko_land: () => [0.4, 4, 1000].forEach((m, i) => setTimeout(() => LC.sound.play('plinko_land', { multiplier: m }), i * 800)),
    mines_safe: () => { for (let n = 1; n <= 5; n++) setTimeout(() => LC.sound.play('mines_safe', { safeCount: n }), (n - 1) * 300); },
    roulette_spin: () => LC.sound.play('roulette_spin', { duration: 3 }),
    roulette_ball: () => LC.sound.play('roulette_ball', { duration: 3 }),
    coin_count: () => LC.sound.play('coin_count', { duration: 1.4 }),
    chest_open: () => [0, 3].forEach((r, i) => setTimeout(() => LC.sound.play('chest_open', { rarity: r }), i * 1600)),
  };
  function playDemo(item) {
    if (item.loop) {
      const h = LC.sound.loop(item.name);
      let m = 1;
      const climb = item.name === 'crash_engine' ? setInterval(() => h.set((m *= 1.15)), 120) : null;
      setTimeout(() => { clearInterval(climb); h.stop(); }, 2600);
      return;
    }
    if (DEMOS[item.name]) DEMOS[item.name]();
    else LC.sound.play(item.name);
  }
  function renderSoundList() {
    const list = LC.$('#soundList');
    const items = [...SOUND_LIST, ...FILE_ONLY.map(n => ({ name: n, label: 'Only from a file: add assets/sounds/crowd_cheer.mp3', fileOnly: true }))];
    list.innerHTML = items.map((it, i) => `
      <div class="panel sound-item">
        <button class="icon-btn small" data-snd="${i}" aria-label="Play ${it.name}" ${it.fileOnly && !LC.sound.hasFile(it.name) ? 'disabled' : ''}>${LC.icon('play')}</button>
        <span><b>${it.name}</b><small>${it.label}${LC.sound.hasFile(it.name) ? ' · <span class="file-tag">using your file</span>' : ''}</small></span>
      </div>`).join('');
    list.onclick = e => {
      const b = e.target.closest('[data-snd]');
      if (!b) return;
      LC.sound.unlock();
      const it = items[Number(b.dataset.snd)];
      if (it.fileOnly) LC.sound.playFileIfPresent(it.name);
      else playDemo(it);
    };
  }

  function render() {
    renderSound();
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
    btn.querySelector('span').textContent = 'Logging out…';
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
        { label: 'Cancel', cls: 'btn-secondary' },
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
                LC.sound.play('error');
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
      LC.$('#musicVol').addEventListener('input', e => { S().music = Number(e.target.value) / 100; changed(); });
      LC.$('#sfxVol').addEventListener('input', e => { S().sfx = Number(e.target.value) / 100; changed(); });
      LC.$('#sfxVol').addEventListener('change', () => LC.sound.play('chip_place', { value: 25 }));
      LC.$('#muteBtn').addEventListener('click', () => { S().muted = !S().muted; changed(); });
      // Graphics quality and cinematic moments (STEP 7)
      LC.$('#gfxSeg').addEventListener('click', e => {
        const b = e.target.closest('[data-gfx]');
        if (!b || S().graphics === b.dataset.gfx) return;
        S().graphics = b.dataset.gfx;
        LC.three3d.reset(); // the next game you open uses the new quality
        renderGraphics();
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => LC.save(), 400);
      });
      LC.$('#cineToggle').addEventListener('change', e => {
        S().cinematic = e.target.checked;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => LC.save(), 400);
      });
      // Themes (STEP 10)
      LC.$('#themeGrid').addEventListener('click', e => {
        const b = e.target.closest('[data-theme-id]');
        if (b) { LC.themes.set(b.dataset.themeId); renderThemes(); }
      });
      LC.$('#effectsToggle').addEventListener('change', e => LC.themes.setEffects(e.target.checked));
      LC.registerScreen('settings', { onShow() { render(); renderGraphics(); renderThemes(); } });
      LC.registerScreen('sounds', { onShow: renderSoundList });
      render();
    },
  };
}
