(() => {
  if (!window.crypto?.randomUUID) return;
  const id = crypto.randomUUID();
  const page = location.pathname.startsWith('/spill/') ? 'game' : 'home';
  let initial = true;
  async function visit() {
    if (document.visibilityState !== 'visible') return;
    try {
      const response = await fetch('https://benjamin-rex-topp-10.ingejohan.chatgpt.site/api/visit',{
        method:'POST', credentials:'omit', cache:'no-store',referrerPolicy:'no-referrer',
        body:JSON.stringify({page,id,initial}), keepalive:true
      });
      if (response.ok) initial = false;
    } catch {}
  }
  visit();
  document.addEventListener('visibilitychange',visit);
  setInterval(visit,45000);
})();
