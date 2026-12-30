// Bug Souls: un caballero contra los errores del Abismo.
// Los dibujos (hoja.png y datos.js) salen de generador/juego.py; aquí solo está la lógica.
(() => {
  'use strict';

  const W = 320, H = 160, PISO = 144, MUNDO = 1180;
  const HOGUERA = 770, ARENA = MUNDO - W; // a partir de la arena, la cámara se queda fija
  const ORO = '#ffd166', CLARO = '#f5f0e6', ROJO = '#e5484d', NEGRO = '#0b0916';

  const lienzo = document.getElementById('pantalla');
  const ctx = lienzo.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const hoja = new Image();
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const azar = (a, b) => a + Math.random() * (b - a);
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------ idioma

  // Mismo criterio que las imágenes del perfil: español (o catalán, gallego y euskera); si no, inglés
  let idioma = /^(es|ca|gl|eu)/i.test(navigator.language || 'es') ? 'es' : 'en';
  try { idioma = TEXTOS[localStorage.getItem('bugsouls.idioma')] ? localStorage.getItem('bugsouls.idioma') : idioma; } catch { /* sin almacenamiento */ }
  const T = (clave) => TEXTOS[idioma][clave];
  function traduce() {
    document.documentElement.lang = idioma;
    lienzo.setAttribute('aria-label', T('pagina'));
    for (const e of document.querySelectorAll('[data-texto]')) e.textContent = T(e.dataset.texto);
    for (const e of document.querySelectorAll('[data-nombre]')) e.setAttribute('aria-label', T(e.dataset.nombre));
    rotulaSonido();
  }

  // ------------------------------------------------------------ dibujo

  /** Dibuja un sprite con (x, y) en la esquina de su celda. */
  function pinta(nombre, x, y, espejo = false, destino = ctx) {
    const [sx, sy, w, h, ox, oy, cw] = ATLAS[nombre];
    x = Math.round(x); y = Math.round(y);
    if (!espejo) return destino.drawImage(hoja, sx, sy, w, h, x + ox, y + oy, w, h);
    destino.save();
    destino.translate(x + cw, y);
    destino.scale(-1, 1);
    destino.drawImage(hoja, sx, sy, w, h, ox, oy, w, h);
    destino.restore();
  }

  /** Igual que pinta(), pero todo de un color: para el destello al recibir un golpe. */
  const aux = document.createElement('canvas');
  aux.width = 140; aux.height = 102;
  const actx = aux.getContext('2d');
  function silueta(nombre, x, y, espejo, color, alfa) {
    actx.globalCompositeOperation = 'source-over';
    actx.clearRect(0, 0, 140, 102);
    pinta(nombre, 0, 0, espejo, actx);
    actx.globalCompositeOperation = 'source-in';
    actx.fillStyle = color;
    actx.fillRect(0, 0, 140, 102);
    ctx.globalAlpha = alfa;
    ctx.drawImage(aux, Math.round(x), Math.round(y));
    ctx.globalAlpha = 1;
  }

  const ancho = (t) => [...t].reduce((n, c) => n + LETRAS[c][0] + 1, -1);
  const cacheTexto = new Map();
  /** alinea: 0 izquierda, 0.5 centro, 1 derecha */
  function escribe(t, x, y, color = CLARO, alinea = 0, zoom = 1) {
    const clave = color + t;
    let c = cacheTexto.get(clave);
    if (!c) {
      c = document.createElement('canvas');
      c.width = ancho(t) + 1; c.height = 13;
      const g = c.getContext('2d');
      for (const [tono, d] of [[NEGRO, 1], [color, 0]]) {
        g.fillStyle = tono;
        let cx = 0;
        for (const letra of t) {
          const [w, puntos] = LETRAS[letra];
          for (const p of puntos) g.fillRect(cx + (p % 8) + d, (p >> 3) + d, 1, 1);
          cx += w + 1;
        }
      }
      if (cacheTexto.size > 200) cacheTexto.clear();
      cacheTexto.set(clave, c);
    }
    ctx.drawImage(c, Math.round(x - c.width * zoom * alinea), Math.round(y), c.width * zoom, c.height * zoom);
  }

  const caja = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  // ------------------------------------------------------------ sonido (sintetizado)

  // Tres posiciones, con la tecla M o el botón: todo, solo efectos o silencio
  const VOL_MUSICA = 0.75, VOL_EFECTOS = 1.5;
  let audio = null, salida = null, busMusica = null, musica = null, nivel = 0;
  try { nivel = Number(localStorage.getItem('bugsouls.sonido')) % 3 || 0; } catch { /* sin almacenamiento */ }

  function enciendeAudio() {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!audio && Contexto) {
      audio = new Contexto();
      salida = audio.createDynamicsCompressor(); // evita que sature cuando coinciden música y golpes
      salida.connect(audio.destination);
      busMusica = audio.createGain();
      busMusica.gain.value = nivel === 0 ? VOL_MUSICA : 0;
      busMusica.connect(salida);
      musica = crearMusica(audio, busMusica);
    }
    if (audio && audio.state === 'suspended') audio.resume();
  }

  const botonSonido = document.getElementById('sonido');
  const rotulaSonido = () => { botonSonido.textContent = `${T('sonido')}: ${T('niveles')[nivel]}`; };
  function cambiaSonido() {
    nivel = (nivel + 1) % 3;
    if (busMusica) busMusica.gain.setTargetAtTime(nivel === 0 ? VOL_MUSICA : 0, audio.currentTime, 0.03);
    try { localStorage.setItem('bugsouls.sonido', String(nivel)); } catch { /* sin almacenamiento */ }
    rotulaSonido();
  }
  botonSonido.addEventListener('click', () => { enciendeAudio(); cambiaSonido(); botonSonido.blur(); });
  const botonIdioma = document.getElementById('idioma');
  botonIdioma.addEventListener('click', () => {
    idioma = idioma === 'es' ? 'en' : 'es';
    try { localStorage.setItem('bugsouls.idioma', idioma); } catch { /* sin almacenamiento */ }
    traduce();
    botonIdioma.blur();
  });
  traduce();

  /** La canción depende de lo que esté pasando. */
  function eligeMusica() {
    if (!musica || juego.pausa) return;
    const { modo, jefe, jugador } = juego;
    let cual = null;
    if (modo === 'victoria') cual = juego.finT > 150 ? 'hoguera' : null;
    else if (modo === 'juego' && jugador.estado !== 'muerto') cual = jefe ? 'jefe' : juego.encendida ? 'hoguera' : 'abismo';
    musica.prisa = jefe && modo === 'juego' && jefe.vida <= VIDA_JEFE / 2 ? 1.12 : 1;
    musica.pon(cual);
    musica.tic();
  }

  function nota(frec, dur, tipo = 'square', vol = 0.05, hasta = frec, espera = 0) {
    if (!audio || nivel === 2) return;
    const t = audio.currentTime + espera, o = audio.createOscillator(), g = audio.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(frec, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, hasta), t + dur);
    g.gain.setValueAtTime(vol * VOL_EFECTOS, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(salida);
    o.start(t); o.stop(t + dur);
  }
  const suena = {
    espada: () => nota(520, 0.12, 'sawtooth', 0.03, 130),
    acierto: () => { nota(190, 0.1, 'square', 0.06, 70); nota(900, 0.05, 'triangle', 0.05, 300); },
    dano: () => nota(150, 0.25, 'sawtooth', 0.07, 45),
    rueda: () => nota(240, 0.16, 'triangle', 0.06, 90),
    salto: () => nota(220, 0.14, 'square', 0.03, 440),
    cafe: () => [392, 494, 587].forEach((f, i) => nota(f, 0.16, 'triangle', 0.08, f, i * 0.09)),
    hoguera: () => [262, 330, 392, 523].forEach((f, i) => nota(f, 0.4, 'triangle', 0.08, f, i * 0.12)),
    aviso: () => nota(90, 0.45, 'sawtooth', 0.07, 180),
    temblor: () => nota(80, 0.4, 'square', 0.1, 25),
    muerte: () => [196, 165, 131, 98].forEach((f, i) => nota(f, 0.5, 'triangle', 0.09, f, i * 0.25)),
    victoria: () => [392, 523, 659, 784, 1047].forEach((f, i) => nota(f, 0.5, 'triangle', 0.09, f, i * 0.14)),
  };

  // ------------------------------------------------------------ entrada

  const TECLAS = {
    ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der',
    Space: 'salto', ArrowUp: 'salto', KeyW: 'salto', KeyJ: 'ataque', KeyX: 'ataque',
    KeyK: 'rodar', ShiftLeft: 'rodar', KeyE: 'cafe', Enter: 'start', NumpadEnter: 'start', KeyP: 'pausa', Escape: 'pausa', KeyM: 'mudo',
  };
  const tecla = {};   // lo que está apretado
  const pedido = {};  // pulsaciones recientes: se guardan unos fotogramas para que ninguna se pierda
  function aprieta(t) {
    enciendeAudio();
    if (t === 'mudo') { cambiaSonido(); return; }
    if (t === 'pausa') { if (juego.modo === 'juego') juego.pausa = !juego.pausa; return; }
    if (juego.pausa) { juego.pausa = false; return; }
    if (!tecla[t]) pedido[t] = 9;
    tecla[t] = true;
  }
  const pide = (t) => { if (pedido[t] > 0) { pedido[t] = 0; return true; } return false; };
  const algo = () => ['start', 'salto', 'ataque'].some(pide);

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const esperando = juego.pausa || juego.modo === 'titulo';
    const t = TECLAS[e.code] || (esperando && e.key.length === 1 ? 'start' : null); // cualquier letra vale
    if (!t) return;
    if (e.target.closest && e.target.closest('a, button') && (t === 'start' || t === 'salto')) return; // que el enlace o botón haga lo suyo
    e.preventDefault();
    if (!e.repeat) aprieta(t);
  });
  addEventListener('keyup', (e) => { const t = TECLAS[e.code]; if (t) tecla[t] = false; });
  addEventListener('blur', () => { for (const t in tecla) tecla[t] = false; if (juego.modo === 'juego') juego.pausa = true; });
  lienzo.addEventListener('pointerdown', (e) => {
    aprieta(juego.modo === 'juego' && e.pointerType === 'mouse' ? 'ataque' : 'start');
    tecla.ataque = tecla.start = false;
  });
  for (const b of document.querySelectorAll('#tactil button')) {
    const t = b.dataset.t;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('pulsado'); aprieta(t); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
      b.addEventListener(ev, () => { b.classList.remove('pulsado'); tecla[t] = false; });
    }
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ------------------------------------------------------------ estado

  const juego = {
    modo: 'titulo', pausa: false, t: 0, reloj: 0, camara: 0, temblor: 0, muertes: 0,
    encendida: false, cartel: null, jugador: null, bichos: [], jefe: null, tiros: [], ondas: [], chispas: [], mejor: null,
  };
  try { juego.mejor = Number(localStorage.getItem('bugsouls.mejor')) || null; } catch { /* sin almacenamiento */ }

  const nuevoJugador = (x) => ({
    x, y: PISO, vx: 0, vy: 0, mira: 1, vida: 100, aguante: 100, cafes: 3,
    estado: 'libre', t: 0, inmune: 0, golpeados: new Set(),
  });
  const bicho = (tipo, x) => ({
    tipo, x, y: tipo === 'NaN' ? PISO - 46 : PISO, vx: 0, vy: 0, vida: tipo === 'NaN' ? 1 : 2,
    t: Math.floor(azar(0, 60)), mira: -1, destello: 0, despierto: false,
  });

  function colocar() {
    juego.jugador = nuevoJugador(juego.encendida ? HOGUERA - 40 : 50);
    juego.bichos = juego.encendida ? [] : [
      bicho('404', 250), bicho('404', 370), bicho('NULL', 440), bicho('NaN', 530),
      bicho('404', 590), bicho('NULL', 650), bicho('NaN', 690),
    ];
    juego.jefe = null;
    juego.tiros = []; juego.ondas = []; juego.chispas = [];
    juego.camara = limita(juego.jugador.x - 110, 0, ARENA);
  }

  function empezar() {
    Object.assign(juego, { modo: 'juego', reloj: 0, muertes: 0, encendida: false, cartel: null, pausa: false });
    colocar();
    anuncia(T('inicio'), CLARO, 130);
  }

  const anuncia = (texto, color, dura) => { juego.cartel = { texto, color, dura, t: 0 }; };

  function salpica(x, y, color, n = 8, fuerza = 1.6) {
    for (let i = 0; i < n; i++) {
      juego.chispas.push({ x, y, vx: azar(-fuerza, fuerza), vy: azar(-fuerza * 1.4, 0.4), t: azar(14, 30), color });
    }
  }

  // ------------------------------------------------------------ jugador

  const ATAQUE = { total: 27, desde: 9, hasta: 15, aguante: 20 };
  const RODAR = { total: 26, aguante: 22 };

  function hiere(j, dano, desdeX) {
    if (j.inmune > 0 || j.estado === 'muerto' || (j.estado === 'rodar' && j.t < 22)) return false;
    j.vida = Math.max(0, j.vida - dano);
    j.vx = j.x < desdeX ? -2.2 : 2.2;
    j.inmune = 55;
    salpica(j.x, j.y - 34, ROJO);
    if (!quieto) juego.temblor = 7;
    if (j.vida > 0) {
      j.estado = 'golpe'; j.t = 0;
      suena.dano();
    } else {
      j.estado = 'muerto'; j.t = 0; j.vx = 0;
      juego.muertes++;
      suena.muerte();
      anuncia(T('muerte'), ROJO, 170);
    }
    return true;
  }

  function mueveJugador(j) {
    const enSuelo = j.y >= PISO;
    j.t++;
    if (j.inmune > 0) j.inmune--;
    if (j.estado !== 'ataque' && j.estado !== 'rodar') j.aguante = Math.min(100, j.aguante + 0.75);

    if (j.estado === 'libre') {
      const dir = (tecla.der ? 1 : 0) - (tecla.izq ? 1 : 0);
      j.vx = dir * 1.7;
      if (dir) j.mira = dir;
      if (pedido.rodar > 0 && enSuelo && j.aguante > 8) {
        pide('rodar');
        j.estado = 'rodar'; j.t = 0; j.aguante = Math.max(0, j.aguante - RODAR.aguante);
        suena.rueda();
      } else if (pedido.ataque > 0 && j.aguante > 8) {
        pide('ataque');
        j.estado = 'ataque'; j.t = 0; j.aguante = Math.max(0, j.aguante - ATAQUE.aguante);
        j.golpeados.clear();
      } else if (pedido.cafe > 0 && enSuelo && j.cafes > 0 && j.vida < 100) {
        pide('cafe');
        j.estado = 'cafe'; j.t = 0; j.vx = 0;
      } else if (pedido.salto > 0 && enSuelo) {
        pide('salto');
        j.vy = -4.9;
        suena.salto();
      }
    } else if (j.estado === 'ataque') {
      if (enSuelo) j.vx = j.t > 6 && j.t < 14 ? j.mira * 1.1 : 0;
      if (j.t === ATAQUE.desde - 1) suena.espada();
      if (j.t >= ATAQUE.desde && j.t <= ATAQUE.hasta) golpea(j);
      if (j.t >= ATAQUE.total) { j.estado = 'libre'; j.t = 0; }
    } else if (j.estado === 'rodar') {
      j.vx = j.mira * (j.t < 20 ? 3.1 : 1.2);
      if (j.t >= RODAR.total) { j.estado = 'libre'; j.t = 0; }
    } else if (j.estado === 'cafe') {
      if (j.t === 26) {
        j.cafes--; j.vida = Math.min(100, j.vida + 45);
        salpica(j.x + j.mira * 8, j.y - 44, ORO, 12);
        suena.cafe();
      }
      if (j.t >= 42) { j.estado = 'libre'; j.t = 0; }
    } else if (j.estado === 'golpe') {
      j.vx *= 0.9;
      if (j.t >= 20) { j.estado = 'libre'; j.t = 0; }
    } else if (j.estado === 'muerto' && j.t > 175) {
      colocar();
    }

    j.vy += 0.26;
    j.y = Math.min(PISO, j.y + j.vy);
    if (j.y >= PISO) j.vy = 0;
    j.x = limita(j.x + j.vx, juego.jefe ? ARENA + 18 : 18, MUNDO - 18);
  }

  function golpea(j) {
    const x0 = j.mira > 0 ? j.x + 4 : j.x - 62, x1 = x0 + 58, y0 = j.y - 66, y1 = j.y;
    for (const b of [...juego.bichos, juego.jefe]) {
      if (!b || b.vida <= 0 || j.golpeados.has(b)) continue;
      const mitad = b === juego.jefe ? 30 : 13, alto = b === juego.jefe ? 84 : 26;
      if (b.x + mitad < x0 || b.x - mitad > x1 || b.y < y0 || b.y - alto > y1) continue;
      j.golpeados.add(b);
      b.vida--; b.destello = 7;
      suena.acierto();
      salpica(limita(b.x, x0, x1), b.y - alto / 2, b === juego.jefe ? ORO : '#a78bfa', 9);
      if (!quieto) juego.temblor = Math.max(juego.temblor, 3);
      if (b !== juego.jefe) {
        b.vx = j.mira * 2.6; b.despierto = true;
        if (b.vida <= 0) salpica(b.x, b.y - 12, '#7fe0e8', 16, 2.2);
      } else if (b.vida <= 0) {
        b.estado = 'cae'; b.t = 0;
        juego.tiros = []; juego.ondas = [];
        victoria();
      }
    }
  }

  // ------------------------------------------------------------ errores

  function mueveBicho(b, j) {
    b.t++;
    if (b.destello > 0) b.destello--;
    const dx = j.x - b.x, lejos = Math.abs(dx);
    if (!b.despierto) { b.despierto = lejos < 190; return; }
    b.mira = dx < 0 ? -1 : 1;
    if (b.tipo === '404') {
      b.vx += (b.mira * 0.55 - b.vx) * 0.08;
    } else if (b.tipo === 'NULL') {
      if (b.y >= PISO) {
        b.vx *= 0.8;
        if (b.t % 72 === 0) { b.vy = -4.1; b.vx = b.mira * limita(lejos / 34, 0.8, 1.9); }
      }
    } else { // NaN: flota y se lanza en picado
      const fase = b.t % 170;
      if (fase === 110) b.presa = j.x;
      const meta = fase > 110 && fase < 146 ? PISO - 6 : PISO - 48 + Math.sin(b.t / 14) * 5;
      b.y += (meta - b.y) * 0.09;
      b.vx += ((fase > 110 ? Math.sign(b.presa - b.x) * 1.5 : Math.sign(dx) * 0.5) - b.vx) * 0.07;
    }
    if (b.tipo !== 'NaN') {
      b.vy += 0.24;
      b.y = Math.min(PISO, b.y + b.vy);
      if (b.y >= PISO) b.vy = 0;
    }
    b.x = limita(b.x + b.vx, 16, ARENA - 10);
    if (lejos < 19 && Math.abs(j.y - 30 - (b.y - 12)) < 40 && b.vida > 0) hiere(j, b.tipo === 'NaN' ? 16 : 14, b.x);
  }

  // ------------------------------------------------------------ jefe

  const VIDA_JEFE = 20;

  function despiertaJefe() {
    juego.jefe = { x: MUNDO - 60, y: PISO, vx: 0, vy: 0, vida: VIDA_JEFE, estado: 'camina', t: 0, mira: -1, destello: 0, ultimo: '' };
    anuncia(T('jefe'), ORO, 120);
    suena.aviso();
  }

  function mueveJefe(b, j) {
    b.t++;
    if (b.destello > 0) b.destello--;
    const rabia = b.vida <= VIDA_JEFE / 2, dx = j.x - b.x, lejos = Math.abs(dx);
    const pasa = (e) => { b.estado = e; b.t = 0; };
    if (b.estado === 'camina') {
      b.mira = dx < 0 ? -1 : 1;
      b.vx = b.t < 30 || lejos < 44 ? 0 : b.mira * (rabia ? 0.85 : 0.6);
      if (b.t > (rabia ? 54 : 80)) {
        const opciones = ['embiste', 'salta', 'escupe'].filter((o) => o !== b.ultimo);
        b.ultimo = opciones[Math.floor(Math.random() * opciones.length)];
        b.vx = 0;
        pasa('avisa');
        suena.aviso();
      }
    } else if (b.estado === 'avisa') {
      b.vx = 0;
      if (b.t > (rabia ? 32 : 44)) {
        pasa(b.ultimo);
        if (b.estado === 'embiste') b.vx = b.mira * (rabia ? 4.2 : 3.6);
        if (b.estado === 'salta') { b.vy = -6; b.vx = limita(dx / 46, -3.2, 3.2); }
      }
    } else if (b.estado === 'embiste') {
      if (b.t % 5 === 0) salpica(b.x - b.mira * 26, PISO - 2, '#8d7bb8', 3, 1);
      const tope = b.x <= ARENA + 34 || b.x >= MUNDO - 34;
      if (b.t > 60 || (tope && b.t > 4)) { b.vx = 0; if (!quieto) juego.temblor = 8; suena.temblor(); pasa('cansado'); }
    } else if (b.estado === 'salta') {
      if (b.y >= PISO && b.t > 4) {
        b.vx = 0;
        if (!quieto) juego.temblor = 12;
        suena.temblor();
        for (const s of [-1, 1]) juego.ondas.push({ x: b.x + s * 26, vx: s * (rabia ? 2.8 : 2.3), t: 0 });
        pasa('cansado');
      }
    } else if (b.estado === 'escupe') {
      if (b.t % 16 === 1 && b.t < (rabia ? 66 : 48)) {
        const vuelo = 52;
        juego.tiros.push({ x: b.x + b.mira * 14, y: b.y - 44, vx: (j.x + azar(-26, 26) - b.x) / vuelo, vy: -3.2, t: 0 });
        nota(330, 0.1, 'square', 0.05, 160);
      }
      if (b.t > 84) pasa('cansado');
    } else if (b.estado === 'cansado') {
      b.vx = 0;
      if (b.t > (rabia ? 48 : 62)) pasa('camina');
    } else if (b.estado === 'cae') {
      b.vx = 0;
      if (b.t % 6 === 0 && b.t < 130) salpica(b.x + azar(-28, 28), b.y - azar(8, 84), b.t % 12 ? ORO : ROJO, 9, 2.2);
      return;
    }
    if (b.y < PISO || b.vy < 0) b.vy += 0.24;
    b.y = Math.min(PISO, b.y + b.vy);
    if (b.y >= PISO) b.vy = 0;
    b.x = limita(b.x + b.vx, ARENA + 32, MUNDO - 32);
    const peligro = b.estado === 'embiste' || b.estado === 'salta';
    if (lejos < (peligro ? 36 : 26) && j.y > b.y - 76) hiere(j, peligro ? 26 : 12, b.x);
  }

  function victoria() {
    juego.modo = 'victoria';
    juego.finT = 0;
    const s = juego.reloj / 60;
    juego.record = !juego.mejor || s < juego.mejor;
    if (juego.record) {
      juego.mejor = s;
      try { localStorage.setItem('bugsouls.mejor', String(s)); } catch { /* sin almacenamiento */ }
    }
    anuncia(T('victoria'), ORO, 200);
    suena.victoria();
  }

  // ------------------------------------------------------------ un paso (1/60 s)

  function paso() {
    juego.t++;
    if (juego.modo === 'titulo') {
      if (algo()) empezar();
    } else if (!juego.pausa) {
      const j = juego.jugador;
      if (juego.modo === 'juego') juego.reloj++;
      else {
        juego.finT++;
        if (juego.finT > 220 && algo()) { empezar(); return; }
        tecla.izq = tecla.der = false;
        for (const t of ['ataque', 'rodar', 'cafe', 'salto']) if (juego.finT < 200) pedido[t] = 0;
      }
      mueveJugador(j);
      for (const b of juego.bichos) mueveBicho(b, j);
      juego.bichos = juego.bichos.filter((b) => b.vida > 0);

      if (!juego.encendida && Math.abs(j.x - HOGUERA) < 26 && j.estado !== 'muerto') {
        juego.encendida = true;
        j.vida = 100; j.cafes = 3;
        anuncia(T('hoguera'), ORO, 120);
        salpica(HOGUERA, PISO - 12, ORO, 24, 2.4);
        suena.hoguera();
      }
      if (!juego.jefe && j.x > ARENA + 40 && j.estado !== 'muerto') despiertaJefe();
      if (juego.jefe) mueveJefe(juego.jefe, j);

      for (const p of juego.tiros) {
        p.t++; p.vy += 0.16; p.x += p.vx; p.y += p.vy;
        if (Math.abs(p.x - j.x) < 13 && p.y > j.y - 58 && p.y < j.y) { if (hiere(j, 18, p.x)) p.fin = true; }
        if (p.y > PISO - 4) { p.fin = true; salpica(p.x, PISO - 4, ORO, 6); }
      }
      juego.tiros = juego.tiros.filter((p) => !p.fin);
      for (const o of juego.ondas) {
        o.t++; o.x += o.vx;
        if (Math.abs(o.x - j.x) < 11 && j.y > PISO - 12) hiere(j, 22, o.x);
      }
      juego.ondas = juego.ondas.filter((o) => o.t < 70 && o.x > ARENA && o.x < MUNDO);

      const meta = juego.jefe ? ARENA : limita(j.x - 130 + j.mira * 22, 0, ARENA);
      juego.camara += (meta - juego.camara) * 0.08;
    }
    for (const c of juego.chispas) { c.x += c.vx; c.y = Math.min(PISO + 6, c.y + c.vy); c.vy += 0.09; c.t--; }
    juego.chispas = juego.chispas.filter((c) => c.t > 0);
    if (juego.temblor > 0) juego.temblor--;
    if (juego.cartel && !juego.pausa && ++juego.cartel.t > juego.cartel.dura) juego.cartel = null;
    for (const t in pedido) if (pedido[t] > 0) pedido[t]--;
  }

  // ------------------------------------------------------------ pantalla

  function cualJugador(j) {
    if (j.estado === 'muerto') return 'muere0';
    if (j.estado === 'golpe') return 'golpe0';
    if (j.estado === 'cafe') return 'cafe0';
    if (j.estado === 'rodar') return 'rueda' + (Math.floor(j.t / 5) % 4);
    if (j.estado === 'ataque') return 'ataca' + (j.t < 4 ? 0 : j.t < 9 ? 1 : j.t < 11 ? 2 : j.t < 17 ? 3 : 4);
    if (j.y < PISO) return j.vy < 0 ? 'salta0' : 'salta1';
    if (j.vx) return 'corre' + (Math.floor(juego.t / 6) % 6);
    return 'quieto' + (Math.floor(juego.t / 16) % 4);
  }

  function paisaje(cam) {
    pinta('fondo', 0, 0);
    pinta('lejos', -cam * 0.22, 0);
    pinta('medio', -cam * 0.6, 0);
    for (let x = -(Math.round(cam) % W); x < W; x += W) pinta('suelo', x, 127);
  }

  function barra(x, y, w, parte, color, sombra) {
    caja(x, y, w + 2, 7, NEGRO);
    caja(x + 1, y + 1, w, 5, '#221c40');
    caja(x + 1, y + 1, w * parte, 5, color);
    caja(x + 1, y + 5, w * parte, 1, sombra);
  }

  const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function pintaTodo() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const parpadeo = juego.t % 72 < 44;
    if (juego.modo === 'titulo') {
      paisaje(0);
      pinta('hoguera' + (Math.floor(juego.t / 8) % 3), 190, PISO - 22);
      pinta('linux', 226, PISO - 16 - (juego.t % 60 < 30 ? 0 : 1));
      pinta('quieto' + (Math.floor(juego.t / 16) % 4), 50, PISO - 88);
      const [, , w] = ATLAS.titulo;
      pinta('titulo', (W - w) / 2 - ATLAS.titulo[4], 0);
      if (parpadeo) escribe('> PRESS START', W / 2, 38, CLARO, 0.5);
      if (juego.mejor) escribe(`${T('mejor')}: ${reloj(juego.mejor)}`, W / 2, 146, ORO, 0.5);
      return;
    }

    const cam = Math.round(juego.camara), j = juego.jugador;
    if (juego.temblor > 0) ctx.translate(Math.round(azar(-1.5, 1.5)), Math.round(azar(-1.5, 1.5)));
    paisaje(cam);

    pinta(juego.encendida ? 'hoguera' + (Math.floor(juego.t / 8) % 3) : 'apagada', HOGUERA - 9 - cam, PISO - 22);
    pinta('linux', HOGUERA + 18 - cam, PISO - 16 - (juego.t % 60 < 30 ? 0 : 1));
    if (!juego.jefe) { // niebla que cierra la sala del jefe
      for (let i = 0; i < 9; i++) {
        const x = ARENA + 34 + Math.sin(juego.t / 30 + i * 1.7) * 5 - cam;
        caja(x, 24 + i * 13, 12, 13, `rgba(203,166,247,${0.16 + 0.1 * Math.sin(juego.t / 22 + i)})`);
      }
    }

    for (const b of juego.bichos) {
      const n = b.tipo + (Math.floor(b.t / 10) % 3), x = b.x - 17 - cam, y = b.y - 31;
      pinta(n, x, y, b.mira < 0);
      if (b.destello) silueta(n, x, y, b.mira < 0, '#fff', 0.8);
      escribe(b.tipo, b.x - cam, y - 9, CLARO, 0.5);
    }

    const b = juego.jefe;
    if (b && !(b.estado === 'cae' && b.t > 130)) {
      const bravo = ['avisa', 'embiste', 'salta', 'escupe'].includes(b.estado);
      const n = (bravo ? 'rabia' : 'jefe') + (Math.floor(b.t / 12) % 2);
      const x = b.x - 42 - cam + (b.estado === 'avisa' || b.estado === 'cae' ? (b.t % 4 < 2 ? -1 : 1) : 0);
      const y = b.y - 91 - (b.estado === 'camina' && b.vx ? (b.t % 16 < 8 ? 1 : 0) : 0);
      if (b.estado === 'cae') ctx.globalAlpha = 1 - b.t / 135;
      pinta(n, x, y);
      ctx.globalAlpha = 1;
      if (b.destello) silueta(n, x, y, false, '#fff', 0.7);
      else if (b.estado === 'avisa' && b.t % 12 < 6) silueta(n, x, y, false, ROJO, 0.35);
      if (b.estado === 'cansado') escribe('...', b.x - cam, y - 12, CLARO, 0.5);
    }

    for (const p of juego.tiros) pinta('aviso', p.x - 7 - cam, p.y - 7);
    for (const o of juego.ondas) {
      const h = 8 + (o.t % 6 < 3 ? 3 : 0);
      caja(o.x - 5 - cam, PISO - h, 10, h, ORO);
      caja(o.x - 3 - cam, PISO - h - 3, 6, h + 3, CLARO);
    }

    const parpadea = j.inmune > 0 && j.estado !== 'muerto' && j.inmune % 8 < 3;
    if (!parpadea) {
      if (j.estado === 'muerto') ctx.globalAlpha = limita(1.6 - j.t / 80, 0, 1);
      pinta(cualJugador(j), j.x - 70 - cam, j.y - 88, j.mira < 0);
      ctx.globalAlpha = 1;
    }
    if (j.estado === 'ataque' && j.t >= 9 && j.t <= 15) { // estela del mandoble
      ctx.save();
      ctx.translate(Math.round(j.x - cam), Math.round(j.y - 36));
      ctx.scale(j.mira, 1);
      const a = 1 - (j.t - 9) / 7, corte = -1.1 + (j.t - 9) * 0.26;
      for (let k = 0; k < 26; k++) {
        const ang = corte - 0.2 + (k / 26) * 0.9, r = 50 + Math.sin((k / 26) * Math.PI) * 6;
        ctx.fillStyle = `rgba(223,229,242,${a * (k / 26) * 0.9})`;
        ctx.fillRect(Math.round(Math.cos(ang) * r), Math.round(Math.sin(ang) * r), 3, 3);
        ctx.fillRect(Math.round(Math.cos(ang) * (r - 5)), Math.round(Math.sin(ang) * (r - 5)), 2, 2);
      }
      ctx.restore();
    }
    for (const c of juego.chispas) caja(c.x - cam, c.y, c.t > 12 ? 2 : 1, c.t > 12 ? 2 : 1, c.color);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    barra(8, 8, 90, j.vida / 100, ROJO, '#9b2335');
    barra(8, 16, 70, j.aguante / 100, '#5fcf80', '#2f8f5b');
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = i < j.cafes ? 1 : 0.22;
      pinta('cafe', 6 + i * 17, 25);
    }
    ctx.globalAlpha = 1;
    escribe(reloj(juego.reloj / 60), W - 8, 5, CLARO, 1);
    if (b && b.estado !== 'cae') barra(60, H - 10, 200, b.vida / VIDA_JEFE, ROJO, '#9b2335');

    const c = juego.cartel;
    if (c) {
      const a = Math.min(1, c.t / 18, (c.dura - c.t) / 18), grande = c.texto === c.texto.toUpperCase();
      const zoom = grande ? 2 : 1, alto = grande ? 34 : 20;
      ctx.globalAlpha = Math.max(0, a);
      caja(0, 62, W, alto, 'rgba(11,9,22,.72)');
      escribe(c.texto, W / 2, grande ? 65 : 64, c.color, 0.5, zoom);
      ctx.globalAlpha = 1;
    }
    if (juego.modo === 'victoria' && juego.finT > 200) {
      caja(50, 40, 220, 78, '#a8792c');
      caja(51, 41, 218, 76, '#16122b');
      escribe(T('gracias'), W / 2, 44, ORO, 0.5);
      escribe(`${T('tiempo')}: ${reloj(juego.reloj / 60)} · ${T('muertes')}: ${juego.muertes}`, W / 2, 60, CLARO, 0.5);
      escribe(juego.record ? T('record') : `${T('mejor')}: ${reloj(juego.mejor)}`, W / 2, 74, '#7fe0e8', 0.5);
      if (parpadeo) escribe(`> ${T('otra')}`, W / 2, 96, CLARO, 0.5);
    }
    if (juego.pausa) {
      caja(0, 0, W, H, 'rgba(11,9,22,.6)');
      escribe(T('pausa'), W / 2, 56, ORO, 0.5, 2);
      escribe(T('seguir'), W / 2, 86, CLARO, 0.5);
    }
  }

  // ------------------------------------------------------------ arranque

  function ajusta() {
    const tactil = matchMedia('(pointer: coarse)').matches;
    const libreH = innerHeight - (tactil ? 210 : 130), libreW = innerWidth - 30;
    let z = Math.min(libreW / W, libreH / H);
    z = z >= 2 ? Math.floor(z) : Math.max(z, 0.9);
    lienzo.style.width = `${W * z}px`;
    lienzo.style.height = `${H * z}px`;
  }
  addEventListener('resize', ajusta);
  ajusta();

  let antes = 0, resto = 0;
  function bucle(ahora) {
    resto = Math.min(resto + (ahora - antes) / 1000, 0.1);
    antes = ahora;
    while (resto >= 1 / 60) { paso(); resto -= 1 / 60; }
    eligeMusica();
    pintaTodo();
    requestAnimationFrame(bucle);
  }
  hoja.onload = () => { pintaTodo(); requestAnimationFrame((t) => { antes = t; bucle(t); }); };
  hoja.src = 'hoja.png';

  window.bugSouls = { juego, tecla, aprieta, paso, pinta: pintaTodo, suena: () => [musica && musica.actual, T('niveles')[nivel]] }; // para probarlo desde la consola
})();
