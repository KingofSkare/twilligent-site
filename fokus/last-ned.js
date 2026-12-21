(() => {
  const button = document.getElementById('saveLocal');
  const status = document.getElementById('saveStatus');
  const asDataURL = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  async function read(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    return response;
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = 'Gjør klar filmene …';
    try {
      // Use the published document, keeping the user's task and statistics out of the file.
      const original = await (await read('index.html')).text();
      const doc = new DOMParser().parseFromString(original, 'text/html');
      doc.querySelectorAll('#saveLocal,#saveStatus,script[src="last-ned.js"]').forEach(el=>el.remove());
      doc.querySelector('.home-link').href = new URL('/', location.href).href;
      await Promise.all(Array.from(doc.querySelectorAll('video'), async video => {
        for(const key of ['data-source','poster']){
          const media = await (await read(video.getAttribute(key))).blob();
          video.setAttribute(key, await asDataURL(media));
        }
      }));
      const blob = new Blob(['<!doctype html>\n',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'});
      const link = document.createElement('a');
      link.download = 'Fokus-Studio.html';
      link.href = URL.createObjectURL(blob);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      status.textContent = 'Åpne Fokus-Studio.html i nettleseren for å bruke den uten nett.';
    } catch {
      status.textContent = 'Kunne ikke laste ned. Sjekk nettforbindelsen og prøv igjen.';
    } finally {
      button.disabled = false;
    }
  });
})();
