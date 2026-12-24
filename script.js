(() => {
  'use strict';

  // Das Geschenk ist bei jedem Besuch wieder eingepackt: Es wird nichts gespeichert.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  const wurzel = document.documentElement;
  const paket = document.getElementById('paket');
  const leinwand = document.getElementById('papier');
  const ctx = leinwand.getContext('2d');
  const schleife = document.getElementById('schleife');
  const hinweis = document.getElementById('hinweis');
  const inhalt = document.getElementById('inhalt');
  const themenfarbe = document.querySelector('meta[name=theme-color]');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const teil = id => document.getElementById(id);

  let breite, hoehe, dichte;
  let muster;        // das ganze, unversehrte Papier
  let rest;          // das Papier mit den bisherigen Löchern
  let stuecke = [];  // Papierstücke entlang der Risslinien
  let fallend = [];
  let offen = false, fertig = false, laeuft = false, letzteZeit = 0;

  const zufall = (a, b) => a + Math.random() * (b - a);

  function neueLeinwand(b, h) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(b * dichte);
    c.height = Math.ceil(h * dichte);
    const x = c.getContext('2d');
    x.scale(dichte, dichte);
    return [c, x];
  }

  // Rotes Papier mit handgetupften Punkten, wie auf den Tassen
  function papierMalen() {
    const [c, x] = neueLeinwand(breite, hoehe);
    x.fillStyle = '#b02a2c';
    x.fillRect(0, 0, breite, hoehe);
    const abstand = 58;
    let reihe = 0;
    for (let py = 6; py < hoehe + abstand; py += abstand * 0.82, reihe++) {
      for (let px = reihe % 2 ? abstand / 2 : 0; px < breite + abstand; px += abstand) {
        const mx = px + zufall(-5, 5), my = py + zufall(-5, 5), r = zufall(8, 12.5);
        x.beginPath();
        const p1 = zufall(0, 6), p2 = zufall(0, 6);
        for (let i = 0; i < 36; i++) {
          const w = i / 36 * Math.PI * 2;
          const rr = r * (1 + 0.07 * Math.sin(2 * w + p1) + 0.035 * Math.sin(3 * w + p2));
          x.lineTo(mx + Math.cos(w) * rr, my + Math.sin(w) * rr);
        }
        x.fillStyle = '#f1e2cf';
        x.fill();
      }
    }
    // zwei weiche Falzkanten
    for (const fx of [breite * 0.2, breite * 0.83]) {
      const g = x.createLinearGradient(fx - 16, 0, fx + 16, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.49, 'rgba(255,255,255,.13)');
      g.addColorStop(0.51, 'rgba(60,0,0,.2)');
      g.addColorStop(1, 'rgba(60,0,0,0)');
      x.fillStyle = g;
      x.fillRect(fx - 16, 0, 32, hoehe);
    }
    return c;
  }

  // Gezackte Linie zwischen zwei Punkten
  function risslinie(a, b, tiefe = 4) {
    if (!tiefe) return [a];
    const dx = b[0] - a[0], dy = b[1] - a[1], v = zufall(-0.16, 0.16);
    const m = [(a[0] + b[0]) / 2 - dy * v, (a[1] + b[1]) / 2 + dx * v];
    return [...risslinie(a, m, tiefe - 1), ...risslinie(m, b, tiefe - 1)];
  }

  function stueckeSchneiden() {
    const sp = Math.max(4, Math.round(breite / 92));
    const ze = Math.max(5, Math.round(hoehe / 105));
    const zb = breite / sp, zh = hoehe / ze, u = 14;
    const p = [];
    for (let j = 0; j <= ze; j++) {
      p.push([]);
      for (let i = 0; i <= sp; i++) {
        const px = i === 0 ? -u : i === sp ? breite + u : (i + zufall(-0.3, 0.3)) * zb;
        const py = j === 0 ? -u : j === ze ? hoehe + u : (j + zufall(-0.3, 0.3)) * zh;
        p[j].push([px, py]);
      }
    }
    // Nachbarn teilen sich dieselbe Linie, damit nirgends eine Lücke entsteht
    const quer = p.map(z => z.slice(1).map((q, i) => [...risslinie(z[i], q), q]));
    const hoch = p.slice(1).map((z, j) => z.map((q, i) => [...risslinie(p[j][i], q), q]));
    stuecke = [];
    for (let j = 0; j < ze; j++) for (let i = 0; i < sp; i++) {
      const punkte = [...quer[j][i], ...hoch[j][i + 1],
        ...quer[j + 1][i].slice().reverse(), ...hoch[j][i].slice().reverse()];
      const pfad = new Path2D();
      punkte.forEach(q => pfad.lineTo(q[0], q[1]));
      pfad.closePath();
      const xs = punkte.map(q => q[0]), ys = punkte.map(q => q[1]);
      stuecke.push({ punkte, pfad, dran: true, x0: Math.min(...xs) - 4, y0: Math.min(...ys) - 4,
        x1: Math.max(...xs) + 4, y1: Math.max(...ys) + 4 });
    }
  }

  function enthaelt(s, x, y) {
    if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) return false;
    let drin = false;
    const q = s.punkte;
    for (let i = 0, k = q.length - 1; i < q.length; k = i++) {
      if ((q[i][1] > y) !== (q[k][1] > y) &&
          x < (q[k][0] - q[i][0]) * (y - q[i][1]) / (q[k][1] - q[i][1]) + q[i][0]) drin = !drin;
    }
    return drin;
  }

  function restMalen() {
    const x = rest.getContext('2d');
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, breite, hoehe);
    x.drawImage(muster, 0, 0, breite, hoehe);
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = x.strokeStyle = '#000';
    for (const s of stuecke) if (!s.dran) { x.fill(s.pfad); x.lineWidth = 1.5; x.stroke(s.pfad); }
    // weisse Papierfasern und Schatten unter der Risskante
    if (stuecke.some(s => !s.dran)) {
      x.globalCompositeOperation = 'destination-over';
      x.lineJoin = 'round';
      for (const [dicke, farbe] of [[7, '#fbf3e8'], [13, 'rgba(40,15,10,.16)'], [22, 'rgba(40,15,10,.09)']]) {
        x.lineWidth = dicke;
        x.strokeStyle = farbe;
        // ein einziger Pfad, damit sich Schatten nicht aufaddieren
        const alle = new Path2D();
        for (const s of stuecke) if (s.dran) alle.addPath(s.pfad);
        x.stroke(alle);
      }
    }
    x.globalCompositeOperation = 'source-over';
  }

  function abreissen(s, vx, vy) {
    s.dran = false;
    if (ruhig) return;
    const b = s.x1 - s.x0, h = s.y1 - s.y0;
    const [c, x] = neueLeinwand(b, h);
    x.translate(-s.x0, -s.y0);
    x.lineJoin = 'round';
    x.lineWidth = 5;
    x.strokeStyle = '#fbf3e8';
    x.stroke(s.pfad);
    x.clip(s.pfad);
    x.drawImage(muster, 0, 0, breite, hoehe);
    fallend.push({ bild: c, b, h, x: s.x0 + b / 2, y: s.y0 + h / 2, w: 0, k: 0,
      vx: vx * 0.35 + zufall(-60, 60), vy: Math.min(vy * 0.35, 200) - zufall(60, 200),
      vw: zufall(-2.6, 2.6), vk: zufall(2, 5) });
  }

  function zeichnen() {
    ctx.setTransform(dichte, 0, 0, dichte, 0, 0);
    ctx.clearRect(0, 0, breite, hoehe);
    ctx.drawImage(rest, 0, 0, breite, hoehe);
    for (const f of fallend) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.w);
      ctx.scale(1, 0.62 + 0.38 * Math.cos(f.k));  // flattern
      ctx.drawImage(f.bild, -f.b / 2, -f.h / 2, f.b, f.h);
      ctx.restore();
    }
  }

  function takt(zeit) {
    const dt = Math.min(0.034, (zeit - letzteZeit) / 1000 || 0.016);
    letzteZeit = zeit;
    for (const f of fallend) {
      f.vy += 1500 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.w += f.vw * dt;
      f.k += f.vk * dt;
    }
    fallend = fallend.filter(f => f.y < hoehe + 160);
    zeichnen();
    if (fallend.length) requestAnimationFrame(takt);
    else { laeuft = false; if (fertig && !stuecke.some(s => s.dran)) auspackenBeenden(); }
  }

  function anstossen() {
    if (laeuft) return;
    laeuft = true;
    letzteZeit = 0;
    requestAnimationFrame(takt);
  }

  function reissenBei(x, y, vx, vy) {
    if (fertig) return;
    const treffer = stuecke.filter(s => s.dran && enthaelt(s, x, y));
    if (!treffer.length) return;
    treffer.forEach(s => abreissen(s, vx, vy));
    hinweis.classList.add('weg');
    restMalen();
    anstossen();
    if (stuecke.filter(s => s.dran).length <= stuecke.length * 0.42) restFaellt();
  }

  function restFaellt() {
    fertig = true;
    const uebrig = stuecke.filter(s => s.dran).sort(() => Math.random() - 0.5);
    uebrig.forEach((s, i) => setTimeout(() => {
      abreissen(s, 0, 0);
      restMalen();
      anstossen();
    }, 250 + i * 45));
  }

  function auspackenBeenden() {
    wurzel.classList.remove('verpackt');
    themenfarbe.content = '#8ea8c9';
    inhalt.inert = false;
    scrollTo(0, 0);
  }

  // ---------- Schleife ----------
  let zug = 0, startY = null, startX = 0, zeiger = null;

  function schleifeZeigen(z) {
    zug = Math.max(0, Math.min(1, z));
    const rest = 1 - zug;
    teil('oese-l').style.transform = `rotate(${-24 * zug}deg) scale(${0.12 + 0.88 * rest},${0.3 + 0.7 * rest})`;
    teil('oese-r').style.transform = `rotate(${34 * zug}deg) scale(${0.05 + 0.95 * rest},${0.25 + 0.75 * rest})`;
    teil('ende-r').style.transform = `translateY(${10 * zug}px) scaleY(${1 + 0.75 * zug})`;
    teil('ende-l').style.transform = `scaleY(${1 + 0.15 * zug})`;
  }

  function schleifeAnimieren(ziel, danach) {
    const von = zug, dauer = ruhig ? 1 : 420 * Math.abs(ziel - von) + 60, start = performance.now();
    (function schritt() {
      const t = Math.min(1, (performance.now() - start) / dauer);
      if (startY !== null && ziel === 0) return;  // wieder angefasst
      schleifeZeigen(von + (ziel - von) * (1 - (1 - t) ** 2));
      if (t < 1) requestAnimationFrame(schritt);
      else if (danach) danach();
    })();
  }

  function loesen() {
    if (offen) return;
    offen = true;
    startY = null;
    schleife.classList.add('zieht');
    schleifeAnimieren(1, () => {
      paket.classList.add('gelockert');
      hinweis.classList.add('weg');
      setTimeout(() => {
        if (stuecke.some(s => !s.dran)) return;
        hinweis.textContent = 'Jetzt das Papier aufreissen';
        hinweis.classList.remove('weg');
      }, 600);
    });
  }

  schleife.addEventListener('pointerdown', e => {
    if (offen) return;
    startX = e.clientX;
    startY = e.clientY;
    zeiger = e.pointerId;
    schleife.classList.add('zieht');
    schleife.setPointerCapture(zeiger);
  });
  schleife.addEventListener('pointermove', e => {
    if (startY === null || e.pointerId !== zeiger) return;
    const weg = Math.hypot(e.clientX - startX, e.clientY - startY);
    schleifeZeigen(weg / 130);
    hinweis.classList.toggle('weg', zug > 0.06);
    if (zug >= 1) loesen();
  });
  const loslassen = e => {
    if (startY === null || e.pointerId !== zeiger) return;
    startY = null;
    if (zug < 0.06) return;          // blosses Antippen: click übernimmt
    if (zug > 0.45) return loesen();
    hinweis.classList.remove('weg');
    schleifeAnimieren(0, () => schleife.classList.remove('zieht'));
  };
  schleife.addEventListener('pointerup', loslassen);
  schleife.addEventListener('pointercancel', loslassen);
  // Antippen, Tastatur und VoiceOver
  schleife.addEventListener('click', e => {
    if (offen || zug >= 0.06) return;
    loesen();
    if (e.detail === 0) setTimeout(restFaellt, 1100);
  });

  // ---------- Papier ----------
  let vorher = null;
  leinwand.addEventListener('pointerdown', e => {
    if (!offen) return;
    vorher = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    reissenBei(e.clientX, e.clientY, 0, 0);
  });
  leinwand.addEventListener('pointermove', e => {
    if (!offen || !vorher) return;
    const dx = e.clientX - vorher.x, dy = e.clientY - vorher.y;
    const dt = Math.max(8, e.timeStamp - vorher.t) / 1000;
    const n = Math.ceil(Math.hypot(dx, dy) / 12);
    for (let i = 1; i <= n; i++) reissenBei(vorher.x + dx * i / n, vorher.y + dy * i / n, dx / dt, dy / dt);
    vorher = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  });
  addEventListener('pointerup', () => { vorher = null; });
  addEventListener('pointercancel', () => { vorher = null; });
  // iOS: kein Scrollen und kein Gummiband, solange eingepackt ist
  paket.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  // ---------- Einpacken ----------
  function einpacken() {
    dichte = Math.min(devicePixelRatio || 1, 2);
    breite = paket.clientWidth;
    hoehe = paket.clientHeight;
    leinwand.width = Math.ceil(breite * dichte);
    leinwand.height = Math.ceil(hoehe * dichte);
    muster = papierMalen();
    rest = neueLeinwand(breite, hoehe)[0];
    stueckeSchneiden();
    restMalen();
    zeichnen();
    paket.classList.add('bereit');
  }

  addEventListener('resize', () => {
    // Drehen des Handys; die Safari-Leisten ändern nur die Höhe und stören nicht
    if (wurzel.classList.contains('verpackt') && !fertig && paket.clientWidth !== breite) einpacken();
  });
  document.getElementById('nochmals').addEventListener('click', () => { scrollTo(0, 0); location.reload(); });

  inhalt.inert = true;
  scrollTo(0, 0);
  einpacken();
})();
