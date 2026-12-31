// Inventario interactivo: el cursor recorre los objetos solo hasta que alguien lo usa.
(() => {
  'use strict';

  const TEXTOS = {
    es: {
      pagina: 'Inventario · Manuel Benítez', titulo: 'Inventario',
      ayuda: 'Señala o toca un objeto para ver su ficha. También funciona con las flechas del teclado.',
      cambia: 'English', jugar: 'Jugar a Bug Souls', volver: 'Volver a mi GitHub',
    },
    en: {
      pagina: 'Inventory · Manuel Benítez', titulo: 'Inventory',
      ayuda: 'Point at an item or tap it to see its card. The arrow keys work too.',
      cambia: 'Español', jugar: 'Play Bug Souls', volver: 'Back to my GitHub',
    },
  };
  const TURNO = 1600; // milisegundos que el cursor pasa en cada objeto
  const $ = (id) => document.getElementById(id);
  const tablero = $('tablero'), rejilla = $('rejilla'), cursor = $('cursor'), ficha = $('ficha');

  // ------------------------------------------------------------ idioma (el mismo criterio y la misma elección que el juego)

  const GUARDADO = 'bugsouls.idioma';
  let idioma = /^(es|ca|gl|eu)/i.test(navigator.language || 'es') ? 'es' : 'en';
  try { if (TEXTOS[localStorage.getItem(GUARDADO)]) idioma = localStorage.getItem(GUARDADO); } catch { /* sin almacenamiento */ }
  const en = (valor) => (typeof valor === 'string' ? valor : valor[idioma]);

  // ------------------------------------------------------------ dibujo

  function svg(etiqueta, atributos, hijos = []) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
    for (const k in atributos) e.setAttribute(k, atributos[k]);
    e.append(...hijos);
    return e;
  }
  const trazos = (capas) => capas.map(([fill, d]) => svg('path', { fill, d }));
  function icono(o) {
    const dentro = o.ojos
      ? Object.entries(o.ojos).map(([ojo, capas]) => svg('g', { class: `ojo-${ojo}` }, trazos(capas)))
      : trazos(o.capas);
    return svg('svg', { class: 'icono', viewBox: '0 0 16 16', 'aria-hidden': 'true' }, [svg('g', { class: `obj-${o.id}` }, dentro)]);
  }
  function crea(etiqueta, clase, ...hijos) {
    const e = document.createElement(etiqueta);
    if (clase) e.className = clase;
    e.append(...hijos);
    return e;
  }

  const botones = OBJETOS.map((o, i) => {
    const b = crea('button', 'objeto', crea('span', 'casilla', icono(o)), crea('span', 'nombre'));
    b.type = 'button';
    b.tabIndex = i ? -1 : 0; // se entra con Tab y se recorre con las flechas
    rejilla.append(crea('li', '', b));
    return b;
  });
  for (let i = 0; i < 2; i++) { // con 4 columnas sobran dos casillas, como en un inventario de verdad
    const li = crea('li', 'hueco', crea('span', 'objeto', crea('span', 'casilla')));
    li.setAttribute('aria-hidden', 'true');
    rejilla.append(li);
  }

  // ------------------------------------------------------------ cursor y ficha

  let actual = 0;
  let uso = null; // quién lo está usando: 'raton', 'teclado', 'toque' o nadie
  let reloj = 0, aLaVista = false;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');

  /** Dónde está la casilla dentro del tablero. */
  function sitio(i) {
    const c = botones[i].firstChild.getBoundingClientRect(), t = tablero.getBoundingClientRect();
    return { x: c.left - t.left, y: c.top - t.top, lado: c.width, ancho: t.width };
  }
  function coloca() {
    const s = sitio(actual);
    cursor.style.setProperty('--x', `${s.x}px`);
    cursor.style.setProperty('--y', `${s.y}px`);
    if (ficha.hidden) return;
    const columnas = cuentaColumnas();
    const ultima = Math.floor(actual / columnas) === Math.floor((botones.length - 1) / columnas);
    const x = s.x + s.lado / 2 - ficha.offsetWidth / 2;
    ficha.style.left = `${Math.round(Math.max(0, Math.min(x, s.ancho - ficha.offsetWidth)))}px`;
    ficha.style.top = `${Math.round(ultima ? s.y - ficha.offsetHeight - 16 : s.y + s.lado + 16)}px`;
  }
  const cuentaColumnas = () => getComputedStyle(rejilla).gridTemplateColumns.split(' ').length;

  function elige(i, veces) {
    if (i !== actual) botones[actual].classList.remove('elegido', 'anima');
    actual = i;
    const b = botones[i];
    b.style.setProperty('--veces', veces);
    b.classList.add('elegido', 'anima');
    coloca();
  }

  function rellena() {
    const o = OBJETOS[actual];
    $('retrato').replaceChildren(icono(o));
    $('nombre').textContent = en(o.nombre);
    $('tipo').textContent = en(o.tipo);
    $('texto').textContent = en(o.texto);
    $('etiquetas').replaceChildren(...(o.etiquetas || []).map((t) => crea('li', '', t)));
  }
  function abre() {
    rellena();
    ficha.hidden = true; // al volver a mostrarla, repite su saltito
    void ficha.offsetWidth;
    ficha.hidden = false;
    for (const b of botones) b.removeAttribute('aria-describedby');
    botones[actual].setAttribute('aria-describedby', 'ficha');
    coloca();
    if (uso !== 'raton') ficha.scrollIntoView({ block: 'nearest' });
  }
  function cierra() {
    ficha.hidden = true;
    botones[actual].removeAttribute('aria-describedby');
  }

  function usa(i, quien) {
    uso = quien;
    revisa();
    elige(i, 'infinite');
    abre();
  }
  function suelta() {
    uso = null;
    cierra();
    botones[actual].classList.remove('anima');
    revisa();
  }

  /** Pone en marcha o para el recorrido automático. */
  function revisa() {
    const anda = aLaVista && !document.hidden && !uso && !quieto.matches;
    if (anda && !reloj) reloj = setInterval(() => elige((actual + 1) % botones.length, 1), TURNO);
    if (!anda && reloj) { clearInterval(reloj); reloj = 0; }
  }

  // ------------------------------------------------------------ ratón, teclado y pantalla táctil

  let puntero = ''; // con qué se pulsó por última vez; vacío si fue con el teclado
  addEventListener('pointerdown', (e) => {
    puntero = e.pointerType;
    if (uso === 'toque' && !e.target.closest('button.objeto, #ficha')) suelta();
  }, true);
  addEventListener('keydown', () => { puntero = ''; }, true);

  botones.forEach((b, i) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') usa(i, 'raton'); });
    b.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse' || uso !== 'raton') return;
      if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('button.objeto')) suelta();
    });
    b.addEventListener('focus', () => {
      for (const otro of botones) otro.tabIndex = otro === b ? 0 : -1;
      if (b.matches(':focus-visible')) usa(i, 'teclado'); // un clic o un toque también enfocan, pero no cuentan
    });
    b.addEventListener('blur', () => { if (uso === 'teclado') suelta(); });
    b.addEventListener('click', () => {
      if (puntero === 'mouse') return; // con el ratón la ficha ya está abierta
      if (puntero === '') { if (ficha.hidden) usa(i, 'teclado'); else cierra(); return; }
      if (uso === 'toque' && actual === i) suelta(); else usa(i, 'toque');
    });
  });

  rejilla.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const desde = botones.indexOf(document.activeElement), col = cuentaColumnas();
    const paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -col, ArrowDown: col, Home: -desde, End: botones.length - 1 - desde }[e.key];
    if (paso === undefined || desde < 0) return;
    e.preventDefault();
    const hasta = desde + paso;
    if (hasta >= 0 && hasta < botones.length && hasta !== desde) botones[hasta].focus();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ficha.hidden) cierra(); });

  // ------------------------------------------------------------ arranque

  function traduce() {
    document.documentElement.lang = idioma;
    document.title = TEXTOS[idioma].pagina;
    for (const e of document.querySelectorAll('[data-texto]')) e.textContent = TEXTOS[idioma][e.dataset.texto];
    OBJETOS.forEach((o, i) => { botones[i].lastChild.textContent = en(o.nombre); });
    if (!ficha.hidden) rellena();
    coloca();
  }
  $('idioma').addEventListener('click', () => {
    idioma = idioma === 'es' ? 'en' : 'es';
    try { localStorage.setItem(GUARDADO, idioma); } catch { /* sin almacenamiento */ }
    traduce();
  });

  traduce();
  botones[0].classList.add('elegido');
  new ResizeObserver(coloca).observe(tablero);
  new IntersectionObserver(([e]) => { aLaVista = e.isIntersecting; revisa(); }).observe(tablero);
  document.addEventListener('visibilitychange', revisa);
  quieto.addEventListener('change', revisa);
})();
