const scores = (() => {
  const api = 'https://benjamin-rex-topp-10.ingejohan.chatgpt.site/api/';
  const el = id => document.getElementById(id);
  const dialog = el('board'), launch = el('topButton'), table = el('ranking');
  const setup = el('playerSetup'), name = el('nickname'), edit = el('editPlayer');
  const result = el('saveResult'), info = el('info'), nav = el('gameNav');
  const valid = /^[a-zA-ZæøåÆØÅ0-9][a-zA-ZæøåÆØÅ0-9 _-]{0,14}[a-zA-ZæøåÆØÅ0-9]$/;
  const key = 'benrex_player_v1';
  const fmt = n => n.toLocaleString('nb-NO');
  let player = null, round = null, lastState, request = 0;
  // The public standings are the only source of the game record.
  try { localStorage.removeItem('benrex_hi'); } catch {}
  let leader = null, lastRefresh = 0;
  function readPlayer() {
    try {
      const p = JSON.parse(localStorage.getItem(key));
      if (typeof p?.name === 'string' && valid.test(p.name) && typeof p.share === 'boolean') return p;
    } catch {}
    return null;
  }
  player = readPlayer();
  function identify() {
    edit.textContent = player ? player.name+' · '+(player.share ? 'Deler' : 'Privat') : 'Spelar';
  }
  function configure() {
    if (setup.open) return;
    name.value = player?.name || '';
    if (!player) try { name.value = localStorage.getItem('benrex_nick') || ''; } catch {}
    el('playerError').textContent = '';
    el('setupTitle').textContent = player ? 'Spelar og deling' : 'Kva vil du heite?';
    el('cancelSetup').hidden = !player;
    el('approve').textContent = player ? 'Lagre med deling' : 'Godkjenn og spel';
    el('private').textContent = player ? 'Lagre utan deling' : 'Spel utan deling';
    setup.showModal();
  }
  edit.onclick = configure;
  name.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); el('approve').focus(); } };
  setup.oncancel = event => { if (!player) event.preventDefault(); };
  setup.onclose = () => el('c').focus({preventScroll:true});
  el('cancelSetup').onclick = () => setup.close();
  el('playerForm').onsubmit = event => {
    event.preventDefault();
    const nick = name.value.normalize('NFC').trim().replace(/ +/g,' ');
    if (!valid.test(nick)) {
      el('playerError').textContent = 'Bruk bokstavar, tal, mellomrom, - eller _. Start og avslutt med bokstav eller tal.';
      name.focus(); return;
    }
    const first = !player;
    player = {name:nick,share:event.submitter?.value === 'share'};
    try { localStorage.setItem(key, JSON.stringify(player)); } catch {}
    identify(); setup.close(); el('c').focus({preventScroll:true});
    if (first && lastState === 'title') el('c').dispatchEvent(new Event('playerready'));
  };
  window.addEventListener('storage',e=>{
    if (e.key !== key && e.key !== null) return;
    player = readPlayer(); identify();
  });
  async function call(route, body) {
    const attempts = body ? 3 : 1;
    for (let i=0; i<attempts; i++) {
      const options = {credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'};
      if (AbortSignal.timeout) options.signal = AbortSignal.timeout(8000);
      if (body) Object.assign(options,{method:'POST',body:JSON.stringify(body),keepalive:true});
      let response, data;
      try {
        response = await fetch(api+route,options);
        data = await response.json();
      } catch {}
      if (response?.ok && data && !data.error) return data;
      if (response && response.status >= 400 && response.status < 500)
        throw new Error(data?.error || 'Runden blei avvist.');
      if (i+1 < attempts) await new Promise(resolve=>setTimeout(resolve,600*(i+1)));
    }
    throw new Error('Fekk ikkje kontakt med resultatlista.');
  }
  function render(rows) {
    leader = rows[0] || null;
    lastRefresh = Date.now();
    const tbody = table.tBodies[0];
    tbody.replaceChildren();
    rows.forEach((r,i) => {
      const tr = tbody.insertRow();
      if (player?.share && r.name.toLowerCase()===player.name.toLowerCase()) tr.className = 'mine';
      for (const value of [i+1, r.name, fmt(r.distance), fmt(r.score)]) tr.insertCell().textContent = value;
    });
    table.hidden = !rows.length;
  }
  async function load() {
    const seq = ++request;
    lastRefresh = Date.now();
    info.textContent = 'Hentar resultat …';
    try {
      const {rows} = await call('top');
      if (seq !== request) return;
      render(rows);
      info.textContent = round?.failure || round?.message || (rows.length ? '' : 'Ingen resultat enno. Bli den første på lista!');
    } catch (error) {
      if (seq !== request) return;
      leader = null;
      table.hidden = true;
      info.textContent = error.message;
    }
  }
  launch.onclick = () => { dialog.showModal(); dialog.scrollTop = 0; load(); };
  el('refresh').onclick = load;
  el('closeBoard').onclick = () => dialog.close();
  dialog.onclose = () => {
    if (location.hash === '#topp10') history.replaceState(null,'',location.pathname);
    if (!player) configure();
    else el('c').focus({preventScroll:true});
  };
  function report(current, message, rows) {
    current.message = message;
    if (current !== round) return;
    result.textContent = message;
    result.hidden = false;
    if (rows) {
      ++request;
      render(rows);
    }
    if (dialog.open) info.textContent = current.failure || message;
  }
  async function finish(score,distance,{coffee,smashed,swats}) {
    const current = round;
    const share = current.player.share && player?.share && current.player.name === player.name;
    report(current, share ? 'Sender resultat …' : 'Privat runde');
    try {
      const {ticket,error} = await current.registration;
      if (!ticket) throw new Error(error || 'Ingen kontakt med lista.');
      if (!share) {
        load();
        await call('finish',{ticket});
        return;
      }
      const {rows,rank,improved,replay} = await call('score',{ticket,name:current.player.name,score,distance,coffee,smashed,swats});
      if (current !== round) { load(); return; }
      if (rank === 1 && (improved || replay) && score > current.previousBest && rows[0]?.score === score)
        current.winningScore = score;
      const status = !rank ? 'Registrert · utanfor topp 10' : improved || replay ? 'Registrert · nr. '+rank : 'Registrert · beste nr. '+rank;
      report(current,status,rows);
    } catch (error) {
      if (share) {
        current.failure = error.message;
        report(current,'Ikkje lagra · sjå Topp 10');
        if (current === round) load();
      }
    }
  }
  identify();
  if (location.hash === '#topp10') launch.click();
  else {
    load();
    if (!player) configure();
  }
  function refreshIfNeeded() {
    if (!document.hidden && Date.now() - lastRefresh >= 30000) load();
  }
  document.addEventListener('visibilitychange',refreshIfNeeded);
  window.setInterval(refreshIfNeeded,30000);
  return {
    get record() { return leader ? fmt(leader.score) : ''; },
    get newRecord() {
      return !!leader && round?.winningScore === leader.score &&
        round.player.name.toLowerCase() === leader.name.toLowerCase();
    },
    open: () => dialog.open || setup.open,
    state(state) {
      if (lastState === state) return;
      lastState = state;
      nav.hidden = state === 'play';
      edit.hidden = state === 'pause';
      launch.hidden = state === 'play' || state === 'pause';
    },
    start() {
      if (!player) {configure(); return false;}
      refreshIfNeeded();
      result.hidden = true;
      const id = window.crypto?.randomUUID?.();
      round = {player,previousBest:leader?.score || 0,registration:call('start',{id}).catch(e=>({error:e.message}))};
      return true;
    },
    finish
  };
})();
