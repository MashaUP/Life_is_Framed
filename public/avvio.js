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

  function di(titolo, testo) {
    var r = D.getElementById('radice');
    if (!r || (r.firstChild && !r.getAttribute('data-avvio'))) return;
    r.setAttribute('data-avvio', '1');
    while (r.firstChild) r.removeChild(r.firstChild);
    var s = D.createElement('div'), h = D.createElement('h1'), p = D.createElement('p'), b = D.createElement('button');
    s.setAttribute('role', 'alert');
    s.style.cssText = 'max-width:440px;margin:18vh auto 0;padding:0 24px;color:#f1f3fc;font:17px/1.5 system-ui,sans-serif';
    h.style.cssText = 'font-size:26px;line-height:1.25;margin:0 0 12px';
    b.style.cssText = 'margin-top:10px;padding:12px 22px;border:0;border-radius:8px;background:#a9acff;color:#0e1428;font:600 16px system-ui,sans-serif';
    h.appendChild(D.createTextNode(titolo)); p.appendChild(D.createTextNode(testo)); b.appendChild(D.createTextNode('Ricarica'));
    b.onclick = function () { location.reload(); };
    s.appendChild(h); s.appendChild(p); s.appendChild(b); r.appendChild(s);
  }

  function spiega() {
    if (vecchio()) {
      if (W.Capacitor) di('Questo telefono va aggiornato', 'Life is Framed usa il componente «Android System WebView», e qui ce n’è una versione troppo vecchia. Aggiornalo dal Play Store insieme a Chrome, poi riapri l’app. I tuoi dati non si toccano.');
      else di('Il browser è troppo vecchio', 'Life is Framed ha bisogno di Chrome o Edge 111, Firefox 115, Safari 16.4 o versioni più recenti. Aggiorna il browser e riapri la pagina.');
    } else di('L’app non è partita', 'Un pezzo non è arrivato o la connessione è molto lenta. Se i progetti erano già su questo dispositivo ci sono ancora: controlla la rete e ricarica.');
  }

  // Un file che manca o che il browser non capisce, prima che l'app sia comparsa
  W.addEventListener('error', function (e) { var t = e.target; if (!t || t === W || t.tagName === 'SCRIPT') setTimeout(spiega, 0); }, true);
  W.addEventListener('load', function () { setTimeout(spiega, CLESSIDRA); });
})();
