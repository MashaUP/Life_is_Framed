// Se l'app non parte lo dice, invece di lasciar girare la rotellina. Scritto con la sintassi di una volta: deve funzionare proprio dove il resto non funziona.
// Quando l'app parte, il messaggio viene sostituito dalla schermata vera.
(function () {
  var W = window, D = document, CLESSIDRA = 15000;

  /** Ciò che serve davvero all'app. Gli stessi limiti di vite.config.ts: Chrome ed Edge 111, Firefox 115, Safari 16.4. */
  function vecchio() {
    try {
      return !W.CSS || !CSS.supports('container-type', 'inline-size') || !CSS.supports('height', '1dvh') || !W.CanvasRenderingContext2D || !CanvasRenderingContext2D.prototype.roundRect || !W.indexedDB || !W.AbortSignal || !AbortSignal.timeout;
    } catch (e) { return true; }
  }

  // Qui i dizionari dell'app possono non essere arrivati: questi pochi messaggi portano con sé le loro traduzioni
  var TESTI = {
    it: ['Ricarica', 'Questo telefono va aggiornato', 'Life is Framed usa il componente «Android System WebView», e qui ce n’è una versione troppo vecchia. Aggiornalo dal Play Store insieme a Chrome, poi riapri l’app. I tuoi dati non si toccano.', 'Il browser è troppo vecchio', 'Life is Framed ha bisogno di Chrome o Edge 111, Firefox 115, Safari 16.4 o versioni più recenti. Aggiorna il browser e riapri la pagina.', 'L’app non è partita', 'Un pezzo non è arrivato o la connessione è molto lenta. Se i progetti erano già su questo dispositivo ci sono ancora: controlla la rete e ricarica.'],
    en: ['Reload', 'This phone needs an update', 'Life is Framed uses the “Android System WebView” component, and the version here is too old. Update it from the Play Store together with Chrome, then reopen the app. Your data is not touched.', 'The browser is too old', 'Life is Framed needs Chrome or Edge 111, Firefox 115, Safari 16.4 or newer. Update the browser and reopen the page.', 'The app did not start', 'A piece did not arrive or the connection is very slow. If your projects were already on this device they are still here: check the network and reload.'],
    fr: ['Recharger', 'Ce téléphone doit être mis à jour', 'Life is Framed utilise le composant « Android System WebView », et la version présente ici est trop ancienne. Mets-le à jour depuis le Play Store avec Chrome, puis rouvre l’app. Tes données ne sont pas touchées.', 'Le navigateur est trop ancien', 'Life is Framed a besoin de Chrome ou Edge 111, Firefox 115, Safari 16.4 ou plus récent. Mets le navigateur à jour et rouvre la page.', 'L’app n’a pas démarré', 'Un morceau n’est pas arrivé ou la connexion est très lente. Si les projets étaient déjà sur cet appareil, ils y sont encore : vérifie le réseau et recharge.'],
    de: ['Neu laden', 'Dieses Handy braucht ein Update', 'Life is Framed nutzt die Komponente „Android System WebView“, und die Version hier ist zu alt. Aktualisiere sie im Play Store zusammen mit Chrome und öffne die App neu. Deine Daten bleiben unberührt.', 'Der Browser ist zu alt', 'Life is Framed braucht Chrome oder Edge 111, Firefox 115, Safari 16.4 oder neuer. Aktualisiere den Browser und öffne die Seite neu.', 'Die App ist nicht gestartet', 'Ein Teil ist nicht angekommen, oder die Verbindung ist sehr langsam. Wenn die Projekte schon auf diesem Gerät waren, sind sie noch da: Prüf das Netz und lade neu.'],
    es: ['Recargar', 'Este móvil necesita una actualización', 'Life is Framed usa el componente «Android System WebView», y aquí hay una versión demasiado antigua. Actualízalo desde Play Store junto con Chrome y vuelve a abrir la app. Tus datos no se tocan.', 'El navegador es demasiado antiguo', 'Life is Framed necesita Chrome o Edge 111, Firefox 115, Safari 16.4 o versiones más recientes. Actualiza el navegador y vuelve a abrir la página.', 'La app no se ha iniciado', 'Un trozo no ha llegado o la conexión es muy lenta. Si los proyectos ya estaban en este dispositivo, siguen aquí: comprueba la red y recarga.']
  };
  function testi() {
    var l = null, n, i;
    try { l = localStorage.getItem('lif-lingua'); } catch (e) { /* memoria non disponibile */ }
    if (l && TESTI[l]) return TESTI[l];
    n = navigator.languages || [navigator.language || ''];
    for (i = 0; i < n.length; i++) { l = String(n[i]).slice(0, 2).toLowerCase(); if (TESTI[l]) return TESTI[l]; }
    return TESTI.en;
  }

  function di(quale) {
    var x = testi(), titolo = x[quale], testo = x[quale + 1];
    var r = D.getElementById('radice');
    if (!r || (r.firstChild && !r.getAttribute('data-avvio'))) return;
    r.setAttribute('data-avvio', '1');
    while (r.firstChild) r.removeChild(r.firstChild);
    var s = D.createElement('div'), h = D.createElement('h1'), p = D.createElement('p'), b = D.createElement('button');
    s.setAttribute('role', 'alert');
    s.style.cssText = 'max-width:440px;margin:18vh auto 0;padding:0 24px;color:#f1f3fc;font:17px/1.5 system-ui,sans-serif';
    h.style.cssText = 'font-size:26px;line-height:1.25;margin:0 0 12px';
    b.style.cssText = 'margin-top:10px;padding:12px 22px;border:0;border-radius:8px;background:#a9acff;color:#0e1428;font:600 16px system-ui,sans-serif';
    h.appendChild(D.createTextNode(titolo)); p.appendChild(D.createTextNode(testo)); b.appendChild(D.createTextNode(x[0]));
    b.onclick = function () { location.reload(); };
    s.appendChild(h); s.appendChild(p); s.appendChild(b); r.appendChild(s);
  }

  function spiega() {
    di(vecchio() ? (W.Capacitor ? 1 : 3) : 5);
  }

  // Un file che manca o che il browser non capisce, prima che l'app sia comparsa
  W.addEventListener('error', function (e) { var t = e.target; if (!t || t === W || t.tagName === 'SCRIPT') setTimeout(spiega, 0); }, true);
  W.addEventListener('load', function () { setTimeout(spiega, CLESSIDRA); });
})();
