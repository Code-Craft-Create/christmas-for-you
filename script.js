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
  const inhalt = document.getElementById('inhalt');
  const themenfarbe = document.querySelector('meta[name=theme-color]');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const teil = id => document.getElementById(id);

  let breite, hoehe, dichte, mitte;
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

  // Ein Tannenzweig: gebogener Stiel, Nadeln zu beiden Seiten
  function tannenzweig(x, laenge, farbe, bogen) {
    const n = Math.round(laenge / 3.1);
    const y = d => bogen * d * d / laenge;
    x.strokeStyle = farbe;
    x.lineCap = 'round';
    x.lineWidth = 1.9;
    x.beginPath();
    for (let i = -3; i <= n; i++) x.lineTo(laenge * i / n, y(laenge * i / n));
    x.stroke();
    x.lineWidth = 1.35;
    x.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = i / n, d = laenge * t, nadel = (13 * (1 - t) ** 0.6 + 4) * zufall(0.86, 1.1);
      for (const seite of [-1, 1]) {
        const w = seite * zufall(0.72, 0.9) * (1 - 0.45 * t) + 2 * bogen * t;
        x.moveTo(d, y(d));
        x.lineTo(d + nadel * Math.cos(w), y(d) + nadel * Math.sin(w));
      }
    }
    x.stroke();
  }

  function beeren(x) {
    for (const [bx, by, r] of [[-4, 0, 3.6], [3.5, -3, 3.2], [2.5, 4.5, 3.4]]) {
      x.fillStyle = '#c4473a';
      x.beginPath();
      x.arc(bx, by, r, 0, 7);
      x.fill();
      x.fillStyle = 'rgba(255,240,225,.75)';
      x.beginPath();
      x.arc(bx - 1.1, by - 1.2, 0.8, 0, 7);
      x.fill();
    }
  }

  // Tannengrünes Papier mit verstreuten Zweigen und Beeren
  function papierMalen() {
    const [c, x] = neueLeinwand(breite, hoehe);
    x.fillStyle = '#1d4633';
    x.fillRect(0, 0, breite, hoehe);
    const spalte = breite / Math.max(4, Math.round(breite / 88)), zeile = 76;
    const farben = ['#6f9c78', '#b9cfae', '#4c7d5d'];
    let reihe = 0;
    for (let py = 0; py < hoehe + zeile; py += zeile, reihe++) {
      let nr = reihe;
      for (let px = reihe % 2 ? 0 : spalte / 2; px < breite + spalte; px += spalte, nr++) {
        const laenge = zufall(46, 56);
        x.save();
        x.translate(px + zufall(-5, 5), py + zufall(-5, 5));
        // Nachbarn zeigen in verschiedene Richtungen
        x.rotate((nr * 2.4 + reihe * 1.1) % (Math.PI * 2) + zufall(-0.25, 0.25));
        x.save();
        x.translate(-laenge / 2, 0);
        tannenzweig(x, laenge, farben[(nr + reihe) % 3], zufall(-0.22, 0.22));
        x.restore();
        if ((nr + reihe * 2) % 3 === 0) { x.translate(-laenge / 2 - 2, 0); beeren(x); }
        x.restore();
      }
    }
    // zwei weiche Falzkanten
    for (const fx of [breite * 0.2, breite * 0.83]) {
      const g = x.createLinearGradient(fx - 16, 0, fx + 16, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.49, 'rgba(255,255,255,.09)');
      g.addColorStop(0.51, 'rgba(0,20,10,.24)');
      g.addColorStop(1, 'rgba(0,20,10,0)');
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
    restMalen();
    anstossen();
    // Nur zählen, was sie mit dem Finger erreicht; das Papier ragt unten hinaus
    const erreichbar = stuecke.filter(s => (s.y0 + s.y1) / 2 < innerHeight);
    if (erreichbar.filter(s => s.dran).length <= erreichbar.length * 0.42) restFaellt();
  }

  function restFaellt() {
    if (fertig) return;
    fertig = true;
    wurzel.classList.add('reisst');
    const uebrig = stuecke.filter(s => s.dran).sort(() => Math.random() - 0.5);
    uebrig.forEach((s, i) => setTimeout(() => {
      abreissen(s, 0, 0);
      restMalen();
      anstossen();
    }, 250 + i * 45));
  }

  function auspackenBeenden() {
    wurzel.classList.remove('verpackt', 'reisst');
    themenfarbe.content = '#8ea8c9';
    inhalt.inert = false;
    scrollTo(0, 0);
  }

  // ---------- Schleife ----------
  let zug = 0, startY = null, startX = 0, zeiger = null, zugX = 0;

  function schleifeZeigen(z) {
    zug = Math.max(0, Math.min(1, z));
    const rest = 1 - zug;
    teil('oese-l').style.transform = `rotate(${-24 * zug}deg) scale(${0.04 + 0.96 * rest},${0.12 + 0.88 * rest})`;
    teil('oese-r').style.transform = `rotate(${34 * zug}deg) scale(${0.04 + 0.96 * rest},${0.12 + 0.88 * rest})`;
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
      if (!ruhig) baenderFallen();
      // Wer nach einer Weile noch nichts aufgerissen hat, sieht ein Stück von selbst abfallen
      setTimeout(() => {
        if (!fertig && stuecke.every(s => s.dran)) reissenBei(breite * 0.72, mitte * 0.8, 0, 0);
      }, 6500);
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
    zugX = Math.max(-1, Math.min(1, (e.clientX - startX) / 130));
    if (zug >= 1) loesen();
  });
  const loslassen = e => {
    if (startY === null || e.pointerId !== zeiger) return;
    startY = null;
    if (zug < 0.06) return;          // blosses Antippen: click übernimmt
    if (zug > 0.45) return loesen();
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

  // ---------- Fallende Bänder ----------
  // Es gibt nur dort Bandenden, wo die Schleife war. Alles andere läuft immer
  // über den Bildschirmrand hinaus, als ginge es hinter dem Paket weiter.
  const GLIED = 11, FEIN = 3;

  // Ein Band, das ausserhalb des Bildes hängt und am anderen Ende frei ist
  function strang(ecken, stossX, stossY) {
    const p = [];
    let uebrig = 0;
    for (let i = 1; i < ecken.length; i++) {
      const [ax, ay] = ecken[i - 1], [bx, by] = ecken[i];
      const l = Math.hypot(bx - ax, by - ay);
      let d = uebrig;
      for (; d < l; d += GLIED) {
        const x = ax + (bx - ax) * d / l, y = ay + (by - ay) * d / l;
        p.push({ x, y, ax: x, ay: y });
      }
      uebrig = d - l;
    }
    p.forEach((q, i) => {
      const f = (i / p.length) ** 2 / 120;
      q.ax -= stossX * f;
      q.ay -= stossY * f;
    });
    return p;
  }

  function strangBewegen(p, t, dt) {
    for (let i = 1; i < p.length; i++) {
      const q = p[i], vx = (q.x - q.ax) * 0.994, vy = (q.y - q.ay) * 0.994;
      q.ax = q.x;
      q.ay = q.y;
      q.x += vx;
      q.y += vy + 2300 * dt * dt;
    }
    // Der Halt hinter dem Paket gibt nach und rutscht nach unten weg
    p[0].y += Math.max(0, t - 0.28) * 2600 * dt;
    for (let k = 0; k < 14; k++) {
      // Glieder halten zusammen; die weiten Paare machen das Band etwas steif
      for (const [weite, kraft] of [[1, 1], [3, 0.12]]) {
        for (let i = weite; i < p.length; i++) {
          const a = p[i - weite], b = p[i], soll = GLIED * weite;
          const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
          if (weite > 1 && l > soll) continue;
          const fest = i === weite;
          const z = (l - soll) / l * kraft * (fest ? 1 : 0.5);
          b.x -= dx * z;
          b.y -= dy * z;
          if (!fest) { a.x += dx * z; a.y += dy * z; }
        }
      }
    }
  }

  // Das senkrechte Band rutscht seitlich vom Paket, vom Knoten her
  function hochband(t, richtung) {
    const p = [];
    for (let y = -50; y <= hoehe + 50; y += GLIED) {
      const s = Math.max(0, t - (Math.hypot(y - mitte, 70) - 70) * 0.00042);
      p.push({ x: breite / 2 + richtung * (s * s * 620 + Math.sin(s * 9) * 7 * Math.min(1, s * 4)), y });
    }
    return p;
  }

  // Zwischenpunkte auf einer weichen Kurve (Catmull-Rom)
  function glaetten(p) {
    const aus = [];
    const k = (a, b, c, d, u) => b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      for (let j = 0; j < FEIN; j++) aus.push({ x: k(a.x, b.x, c.x, d.x, j / FEIN), y: k(a.y, b.y, c.y, d.y, j / FEIN) });
    }
    aus.push(p[p.length - 1]);
    return aus;
  }

  function bandMalen(x, grob, breiteBei, t, freiesEnde) {
    const p = glaetten(grob);
    const n = p.length, links = [], rechts = [], nahtL = [], nahtR = [], licht = [];
    const los = Math.min(1, t / 0.4);
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 5)], b = p[Math.min(n - 1, i + 5)], q = p[i];
      const w = Math.atan2(b.y - a.y, b.x - a.x);
      // Beim Fallen dreht sich das Band leicht um sich selbst
      const dreh = Math.cos(los * 0.95 * Math.sin(i / FEIN * 0.17 + t * 5));
      const h = breiteBei(i / (n - 1)) / 2 * dreh, s = h * 0.79;
      const nx = -Math.sin(w), ny = Math.cos(w);
      links.push([q.x + nx * h, q.y + ny * h]);
      rechts.push([q.x - nx * h, q.y - ny * h]);
      nahtL.push([q.x + nx * s, q.y + ny * s]);
      nahtR.push([q.x - nx * s, q.y - ny * s]);
      licht.push(1 - (1 - dreh) * 0.42);
    }
    const linie = punkte => {
      const l = new Path2D();
      punkte.forEach(q => l.lineTo(q[0], q[1]));
      return l;
    };
    const kerbe = freiesEnde ? [[p[n - 4].x, p[n - 4].y]] : [];  // eingeschnittenes Bandende
    const umriss = linie([...links, ...kerbe, ...rechts.slice().reverse()]);
    umriss.closePath();
    x.save();
    x.shadowColor = 'rgba(0,20,10,.5)';
    x.shadowBlur = 7 * dichte;
    x.shadowOffsetY = 3 * dichte;
    x.fillStyle = '#f1e6d2';
    x.fill(umriss, 'nonzero');
    x.restore();
    x.save();
    x.clip(umriss, 'nonzero');
    for (let i = 1; i < n; i++) {
      const l = licht[i], stueck = linie([links[i - 1], links[i], rechts[i], rechts[i - 1]]);
      stueck.closePath();
      x.fillStyle = x.strokeStyle = `rgb(${Math.round(241 * l)},${Math.round(230 * l)},${Math.round(210 * l)})`;
      x.lineWidth = 0.6;
      x.fill(stueck);
      x.stroke(stueck);
    }
    x.strokeStyle = '#c9b594';
    x.lineWidth = 1;
    x.stroke(linie(nahtL));
    x.stroke(linie(nahtR));
    x.restore();
  }

  function baenderFallen() {
    const flaeche = teil('baender'), x = flaeche.getContext('2d');
    flaeche.width = Math.ceil(breite * dichte);
    flaeche.height = Math.ceil(hoehe * dichte);
    x.scale(dichte, dichte);
    const m = breite / 2, richtung = zugX < -0.15 ? -1 : 1;
    // Gleiche Lage wie die gezeichnete Schleife im Moment, in dem sie aufgeht
    const vonLinks = strang([[-45, mitte], [m - 8, mitte], [m + 4, mitte + 24], [m + 10, mitte + 98],
      [m + 33, mitte + 202], [m + 54, mitte + 307]], zugX * 500, 700);
    const vonRechts = strang([[breite + 45, mitte], [m + 8, mitte], [m - 4, mitte + 18],
      [m - 18, mitte + 63], [m - 42, mitte + 115], [m - 58, mitte + 170]], -120, 160);
    const breiteQuer = f => 42 - 14 * Math.min(1, Math.max(0, (f - 0.3) / 0.25));
    const imBild = q => q.y < hoehe + 40 && q.x > -40 && q.x < breite + 40;
    const start = performance.now();
    let gerechnet = 0;
    (function bild() {
      const t = (performance.now() - start) / 1000;
      if (t - gerechnet > 0.1) gerechnet = t - 0.1;  // nach einem Ruckler nicht alles nachholen
      for (; gerechnet < t; gerechnet += 1 / 120) {
        strangBewegen(vonLinks, gerechnet, 1 / 120);
        strangBewegen(vonRechts, gerechnet, 1 / 120);
      }
      const senkrecht = hochband(t, richtung);
      if (t > 4 || ![...vonLinks, ...vonRechts, ...senkrecht].some(imBild)) {
        flaeche.width = flaeche.height = 0;
        return;
      }
      x.clearRect(0, 0, breite, hoehe);
      bandMalen(x, senkrecht, () => 42, t, false);
      bandMalen(x, vonRechts, breiteQuer, t, true);
      bandMalen(x, vonLinks, breiteQuer, t, true);
      requestAnimationFrame(bild);
    })();
  }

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
    mitte = schleife.offsetTop + 110;  // Höhe des Knotens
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
