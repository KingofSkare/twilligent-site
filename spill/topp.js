const scores = (() => {
  const api = 'https://benjamin-rex-topp-10.ingejohan.chatgpt.site/api/';
  const byId = id => document.getElementById(id);
  const dialog = byId('board'), launch = byId('topButton'), table = byId('ranking');
  const form = byId('postScore'), name = byId('nickname'), send = byId('send');
  const info = byId('info'), refresh = byId('refresh');
  const fmt = n => n.toLocaleString('nb-NO');
  let round = null, request = 0;
  try { name.value = localStorage.getItem('benrex_nick') || ''; } catch {}
  async function call(route, body) {
    const options = {credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store',
      signal:AbortSignal.timeout(9500)};
    if (body) Object.assign(options, {method:'POST',body:JSON.stringify(body)});
    let data;
    try {
      const response = await fetch(api+route,options);
      data = await response.json();
      if (!response.ok && !data.error) throw new Error();
    } catch {
      throw new Error('Fekk ikkje kontakt med resultatlista. Prøv igjen.');
    }
    if (data.error) throw new Error(data.error);
    return data;
  }
  function render(rows, rank) {
    const tbody = table.tBodies[0];
    tbody.replaceChildren();
    rows.forEach((r,i) => {
      const tr = tbody.insertRow();
      if (rank === i+1) tr.className = 'mine';
      for (const value of [i+1, r.name, fmt(r.distance), fmt(r.score)]) tr.insertCell().textContent = value;
    });
    table.hidden = !rows.length;
  }
  function showRound() {
    form.hidden = !round || !!round.sent;
    if (!form.hidden) {
      byId('roundText').textContent = fmt(round.data.score)+' poeng · '+fmt(round.data.distance)+' m';
      send.disabled = !!round.sending;
      send.textContent = round.sending ? 'Sender …' : 'Send inn';
    }
    refresh.disabled = !!round?.sending;
  }
  async function load() {
    const seq = ++request;
    info.textContent = 'Hentar resultat …';
    try {
      const {rows} = await call('top');
      if (seq !== request) return;
      render(rows,round?.sent ? rows.findIndex(row=>row.name.toLowerCase()===round.player)+1 : 0);
      info.textContent = rows.length ? (round?.message || '') : 'Ingen resultat enno. Bli den første på lista!';
    } catch (error) {
      if (seq === request) info.textContent = error.message;
    }
  }
  launch.onclick = () => {
    showRound();
    dialog.showModal();
    dialog.scrollTop = 0;
    if (!round?.sending) load();
  };
  refresh.onclick = load;
  byId('closeBoard').onclick = () => dialog.close();
  dialog.onclose = () => byId('c').focus({preventScroll:true});
  form.onsubmit = async event => {
    event.preventDefault();
    const current = round;
    if (!current || current.sent || current.sending) return;
    const nick = name.value.normalize('NFC').trim().replace(/ +/g,' ');
    if (!/^[a-zA-ZæøåÆØÅ0-9][a-zA-ZæøåÆØÅ0-9 _-]{0,14}[a-zA-ZæøåÆØÅ0-9]$/.test(nick)) {
      info.textContent = 'Bruk 2–16 teikn. Start og avslutt med ein bokstav eller eit tal.';
      name.focus(); return;
    }
    current.sending = true;
    ++request;
    showRound();
    info.textContent = 'Sender resultat …';
    try {
      const registration = await current.registration;
      if (!registration.ticket) throw new Error(registration.error+' Start ein ny runde for å sende inn.');
      const {rows,rank,improved} = await call('score',{...current.data,ticket:registration.ticket,name:nick});
      try { localStorage.setItem('benrex_nick',nick); } catch {}
      if (current !== round) return;
      current.sent = true;
      current.player = nick.toLowerCase();
      current.message = !rank ? 'Runden nådde ikkje topp 10.' : improved
        ? 'Du kom på '+rank+'. plass!' : 'Kallenamnet har allereie eit like godt eller betre resultat.';
      render(rows,rank);
      info.textContent = current.message;
      launch.querySelector('span').textContent = 'Topp 10';
      dialog.scrollTop = 0;
    } catch (error) {
      if (current === round) info.textContent = error.message;
    } finally {
      current.sending = false;
      if (current === round) showRound();
    }
  };
  return {
    open: () => dialog.open,
    start() {
      ++request;
      launch.hidden = true;
      table.hidden = true;
      round = {registration:call('start',{}).catch(e=>({error:e.message}))};
    },
    finish(score,distance,{coffee,smashed,swats}) {
      round.data = {score,distance,coffee,smashed,swats};
      launch.querySelector('span').textContent = 'Send inn · Topp 10';
      launch.hidden = false;
    }
  };
})();

if (location.hash === '#topp10') {
  document.getElementById('topButton').click();
}
