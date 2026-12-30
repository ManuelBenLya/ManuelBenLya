// Música original de Bug Souls, al estilo de las consolas de 8 bits: dos ondas de pulso (melodía y
// arpegio), una triangular (bajo) y ruido (batería). Todo se sintetiza al vuelo, sin archivos de audio.
//
// Cada compás son 16 pasos. En la melodía, «a4:6» es la nota la4 durante 6 pasos y «r» un silencio.

const CANCIONES = {
  abismo: {
    pulso: 114,
    acordes: 'Dm Bb F C Dm Gm Bb A Gm Dm Bb F Gm Dm A A',
    melodia: `
      a4:6 d5:2 e5:4 f5:4    | e5:2 d5:6 f4:4 bb4:4   | a4:6 c5:2 f5:4 e5:4    | d5:2 c5:6 g4:8
      a4:6 d5:2 f5:4 a5:4    | bb5:6 a5:2 g5:4 d5:4   | f5:4 d5:4 bb4:4 f5:4   | e5:8 c#5:4 a4:4
      d5:4 g5:4 bb5:6 a5:2   | a5:4 f5:4 d5:8         | f5:4 bb5:4 d6:6 c6:2   | c6:4 a5:4 f5:8
      g5:3 a5:3 bb5:2 d6:4 bb5:4 | a5:3 g5:3 f5:2 d5:8 | c#5:4 e5:4 a5:4 g5:4  | e5:6 f5:2 e5:4 c#5:4`,
    bajo: '0 . 0 . 12 . 0 . 0 . 7 . 12 . 7 .',
    arpegio: '0 1 2 3 2 1 2 3 0 1 2 3 2 1 2 1',
    bombo: 'x . . . . . x . x . . . . . . .',
    caja: '. . . . x . . . . . . . x . . .',
    plato: 'x . x . x . x . x . x . x . x x',
  },
  hoguera: {
    pulso: 76,
    acordes: 'Am F C G Am F Dm E',
    melodia: `
      e5:8 c5:4 d5:4 | c5:8 a4:8 | g4:4 c5:4 e5:8           | d5:12 b4:4
      e5:8 a5:4 g5:4 | f5:8 c5:8 | d5:4 f5:4 a5:4 f5:4      | e5:8 g#4:8`,
    bajo: '0 . . . . . . . 7 . . . . . . .',
    arpegio: '0 . 1 . 2 . 3 . 2 . 1 . 2 . 1 .',
  },
  jefe: {
    pulso: 150,
    acordes: 'Em Em C D Em Em F B Am Em C G Am Em C B',
    melodia: `
      e5:2 e5:1 r:1 g5:2 e5:2 b5:4 a5:2 g5:2 | f#5:2 g5:2 a5:2 f#5:2 e5:4 b4:4
      c5:2 e5:2 g5:2 c6:2 b5:4 g5:4          | a5:2 f#5:2 d5:2 f#5:2 a5:4 d6:4
      e6:4 b5:2 g5:2 e5:2 g5:2 b5:4          | d6:2 c6:2 b5:2 a5:2 g5:4 e5:4
      f5:2 a5:2 c6:2 a5:2 f5:4 c6:4          | b5:4 a5:2 f#5:2 d#5:4 b4:4
      a5:3 b5:3 c6:2 e6:4 c6:4               | b5:3 a5:3 g5:2 e5:8
      g5:3 a5:3 b5:2 c6:4 g5:4               | b5:3 a5:3 g5:2 d5:8
      a5:2 c6:2 e6:2 c6:2 a5:2 c6:2 e6:4     | g5:2 b5:2 e6:2 b5:2 g5:2 b5:2 e6:4
      c6:4 b5:4 a5:4 g5:4                    | f#5:4 a5:4 b5:4 d#6:4`,
    bajo: '0 . 0 0 0 . 0 0 0 . 0 0 12 . 7 7',
    arpegio: '0 1 2 1 3 1 2 1 0 1 2 1 3 2 1 2',
    bombo: 'x . . . x . . . x . x . x . . .',
    caja: '. . . . x . . . . . . . x . . x',
    plato: 'x . x x x . x x x . x x x . x x',
  },
};

const crearMusica = (() => {
  const GRADOS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const altura = (letra, alt) => GRADOS[letra.toLowerCase()] + (alt === '#' ? 1 : alt === 'b' ? -1 : 0);
  const pasos = (t) => (t ? t.trim().split(/\s+/) : []);
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  /** Pasa la partitura a una lista de sucesos por paso. */
  function compila(c) {
    const acordes = pasos(c.acordes).map((a) => {
      const [, l, alt, menor] = a.match(/^([A-G])([#b]?)(m?)$/);
      const raiz = altura(l, alt), bajo = 36 + raiz + (raiz < 4 ? 12 : 0); // entre mi2 y re#3
      return { bajo, notas: [0, menor ? 3 : 4, 7, 12].map((n) => 60 + raiz - (raiz > 7 ? 12 : 0) + n) };
    });
    const total = acordes.length * 16, lista = Array.from({ length: total }, () => []);
    let p = 0;
    for (const ficha of pasos(c.melodia.replaceAll('|', ' '))) {
      const [nota, dura] = ficha.split(':');
      if (nota !== 'r') {
        const [, l, alt, oct] = nota.match(/^([a-g])([#b]?)(\d)$/);
        lista[p].push({ voz: 'melodia', midi: 12 * (Number(oct) + 1) + altura(l, alt), dura: Number(dura) });
      }
      p += Number(dura);
    }
    if (p !== total) throw new Error(`La melodía dura ${p} pasos y los acordes ${total}`);
    const bajo = pasos(c.bajo), arpegio = pasos(c.arpegio);
    for (let i = 0; i < total; i++) {
      const a = acordes[i >> 4], k = i % 16;
      if (bajo[k] !== '.') {
        let dura = 1;
        while (k + dura < 16 && bajo[k + dura] === '.') dura++;
        lista[i].push({ voz: 'bajo', midi: a.bajo + Number(bajo[k]), dura });
      }
      if (arpegio[k] !== '.') lista[i].push({ voz: 'arpegio', midi: a.notas[arpegio[k]], dura: arpegio[k + 1] === '.' ? 2 : 1 });
      for (const voz of ['bombo', 'caja', 'plato']) if (pasos(c[voz])[k] === 'x') lista[i].push({ voz });
    }
    return lista;
  }

  return function crearMusica(audio, destino) {
    const listas = {};
    for (const n in CANCIONES) listas[n] = compila(CANCIONES[n]);

    // Onda de pulso: el timbre típico de 8 bits, más nasal cuanto más estrecha
    const pulso = (ancho) => {
      const re = new Float32Array(33), im = new Float32Array(33);
      for (let n = 1; n <= 32; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * ancho);
      return audio.createPeriodicWave(re, im);
    };
    const ONDAS = { melodia: pulso(0.25), arpegio: pulso(0.125) };
    const VOLUMEN = { melodia: 0.085, arpegio: 0.03, bajo: 0.15 };

    const ruido = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.3), audio.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0, v = 0; i < datos.length; i++) { if (i % 3 === 0) v = Math.random() * 2 - 1; datos[i] = v; }

    let actual = null, sitio = null, paso = 0, siguiente = 0;

    function abre(nombre) {
      const bus = audio.createGain(), eco = audio.createDelay(1), vuelta = audio.createGain(), vibra = audio.createOscillator(), hondo = audio.createGain();
      bus.gain.setValueAtTime(0.0001, audio.currentTime);
      bus.gain.exponentialRampToValueAtTime(1, audio.currentTime + 0.25);
      bus.connect(destino);
      eco.delayTime.value = (60 / CANCIONES[nombre].pulso / 4) * 3;
      vuelta.gain.value = 0.28;
      eco.connect(vuelta).connect(bus);
      vuelta.connect(eco);
      vibra.frequency.value = 5.5; hondo.gain.value = 9;
      vibra.connect(hondo); vibra.start();
      return { bus, eco, vibra, hondo };
    }

    function cierra(s) {
      const t = audio.currentTime;
      s.bus.gain.cancelScheduledValues(t);
      s.bus.gain.setTargetAtTime(0, t, 0.09);
      s.vibra.stop(t + 0.7);
      s.vibra.onended = () => s.bus.disconnect();
    }

    function suena(e, t, unPaso) {
      const g = audio.createGain();
      if (e.voz === 'caja' || e.voz === 'plato') {
        const f = audio.createBufferSource(), filtro = audio.createBiquadFilter(), caja = e.voz === 'caja';
        f.buffer = ruido;
        filtro.type = 'highpass'; filtro.frequency.value = caja ? 900 : 6000;
        g.gain.setValueAtTime(caja ? 0.11 : 0.035, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (caja ? 0.13 : 0.035));
        f.connect(filtro).connect(g).connect(sitio.bus);
        f.start(t); f.stop(t + 0.15);
        return;
      }
      const o = audio.createOscillator();
      let fin;
      if (e.voz === 'bombo') {
        o.type = 'triangle';
        o.frequency.setValueAtTime(170, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.11);
        g.gain.setValueAtTime(0.26, t);
        fin = t + 0.14;
        g.gain.exponentialRampToValueAtTime(0.0001, fin);
      } else {
        const v = VOLUMEN[e.voz];
        if (e.voz === 'bajo') o.type = 'triangle'; else o.setPeriodicWave(ONDAS[e.voz]);
        o.frequency.setValueAtTime(hz(e.midi), t);
        fin = t + e.dura * unPaso * 0.94;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(v, t + 0.006);
        g.gain.linearRampToValueAtTime(v * 0.6, t + Math.min(0.12, (fin - t) * 0.5));
        g.gain.setValueAtTime(v * 0.6, fin - 0.015);
        g.gain.linearRampToValueAtTime(0.0001, fin);
        if (e.voz === 'melodia') { sitio.hondo.connect(o.detune); g.connect(sitio.eco); }
      }
      o.connect(g).connect(sitio.bus);
      o.start(t); o.stop(fin + 0.01);
    }

    const yo = {
      prisa: 1,
      get actual() { return actual; },
      /** Cambia de canción con un fundido; null = silencio. */
      pon(nombre) {
        if (nombre === actual) return;
        if (sitio) cierra(sitio);
        actual = nombre;
        sitio = nombre ? abre(nombre) : null;
        paso = 0;
        siguiente = audio.currentTime + 0.12;
      },
      /** Programa las notas de los próximos `margen` segundos. Hay que llamarla en cada fotograma. */
      tic(margen = 0.2) {
        if (!actual) return;
        if (siguiente < audio.currentTime - 0.05) siguiente = audio.currentTime + 0.05; // vuelve de una pausa
        while (siguiente < audio.currentTime + margen) {
          const unPaso = 60 / (CANCIONES[actual].pulso * yo.prisa) / 4;
          for (const e of listas[actual][paso]) suena(e, siguiente, unPaso);
          paso = (paso + 1) % listas[actual].length;
          siguiente += unPaso;
        }
      },
    };
    return yo;
  };
})();
