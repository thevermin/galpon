/* Galpon UI — Compone tu canción: un método corto para escribir un tema (tonalidad → progresiones →
   ritmo → forma → letra), con ideas que cambian cada vez, y después grabarlo en el estudio con un
   asistente que te va diciendo qué acorde viene y qué grabar. */
(function () {
  'use strict';
  const G = window.G;
  const { el } = G;
  const C = (G.Compose = {});
  const K = () => G.LessonKit;
  const isEn = () => G.lang === 'en';
  const L2 = (es, en) => (isEn() ? en : es);
  const T2 = (pair) => (Array.isArray(pair) ? L2(pair[0], pair[1]) : pair);
  const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const pick = (a, n) => shuffle(a).slice(0, n);
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  // ------------------------------------------------------------------ the raw material
  /* A «clima» is a key with a mood: its chords by degree (only shapes a beginner can play), a tempo,
     drummers that suit it and a guitar sound. */
  const CLIMAS = [
    { id: 'sol', name: ['Alegre', 'Happy'], key: ['Sol mayor', 'G major'], root: 7, minor: false, bpm: 96,
      deg: { I: 'G', ii: 'Am', iii: 'Bm', IV: 'C', V: 'D', vi: 'Em' }, styles: ['poprock', 'folk', 'country', 'cuarteto'], tone: 'acoustic',
      desc: ['Brillante y para cantar. Casi todo con acordes abiertos.', 'Bright and singable. Almost all open chords.'] },
    { id: 'do', name: ['Luminoso', 'Sunny'], key: ['Do mayor', 'C major'], root: 0, minor: false, bpm: 88,
      deg: { I: 'C', ii: 'Dm', iii: 'Em', IV: 'F (chico)', V: 'G', vi: 'Am' }, styles: ['pop', 'ballad', 'motown', 'bossa'], tone: 'chorus',
      desc: ['Claro y simple, la tonalidad «sin alteraciones».', 'Clear and simple, the key with no sharps or flats.'] },
    { id: 're', name: ['Viajero', 'On the road'], key: ['Re mayor', 'D major'], root: 2, minor: false, bpm: 104,
      deg: { I: 'D', ii: 'Em', iii: 'F#m', IV: 'G', V: 'A', vi: 'Bm' }, styles: ['folk', 'country', 'indie', 'poprock'], tone: 'acoustic',
      desc: ['Abierto y con ganas de moverse: suena a ruta.', 'Open and restless: it sounds like a road trip.'] },
    { id: 'la', name: ['Rockero', 'Rocking'], key: ['La mayor', 'A major'], root: 9, minor: false, bpm: 120,
      deg: { I: 'A', ii: 'Bm', IV: 'D', V: 'E', vi: 'F#m' }, styles: ['rock', 'classicrock', 'poppunk', 'indie'], tone: 'british',
      desc: ['Con fuerza y brillo, ideal para guitarras con algo de saturación.', 'Strong and bright, great for slightly driven guitars.'] },
    { id: 'lam', name: ['Melancólico', 'Melancholic'], key: ['La menor', 'A minor'], root: 9, minor: true, bpm: 80,
      deg: { i: 'Am', III: 'C', iv: 'Dm', v: 'Em', V: 'E', VI: 'F (chico)', VII: 'G' }, styles: ['ballad', 'indie', 'bossa', 'cumbia'], tone: 'clean',
      desc: ['Triste pero cálido. El Mi mayor le da tensión al final de las frases.', 'Sad but warm. E major adds tension at the end of phrases.'] },
    { id: 'mim', name: ['Nostálgico', 'Nostalgic'], key: ['Mi menor', 'E minor'], root: 4, minor: true, bpm: 76,
      deg: { i: 'Em', III: 'G', iv: 'Am', V: 'B7', VI: 'C', VII: 'D' }, styles: ['folk', 'ballad', 'reggae', 'lofi'], tone: 'ambient',
      desc: ['Recuerdos y noches largas. Muy cómodo en la guitarra.', 'Memories and long nights. Very comfortable on guitar.'] },
    { id: 'rem', name: ['Épico', 'Epic'], key: ['Re menor', 'D minor'], root: 2, minor: true, bpm: 92,
      deg: { i: 'Dm', III: 'F (chico)', iv: 'Gm', v: 'Am', V: 'A7', VI: 'Bb', VII: 'C' }, styles: ['hardrock', 'ballad', 'grunge', 'classicrock'], tone: 'crunch',
      desc: ['Oscuro y grande. Tiene dos acordes con cejilla (Solm y Sib): un buen desafío.', 'Dark and big. Two barre chords (Gm and Bb): a good challenge.'] },
    { id: 'mi5', name: ['Power rock', 'Power rock'], key: ['Mi (power chords)', 'E (power chords)'], root: 4, minor: true, bpm: 132,
      deg: { i: 'E5', III: 'G5', iv: 'A5', V: 'B5', VI: 'C5', VII: 'D5' }, styles: ['hardrock', 'punk', 'grunge', 'poppunk'], tone: 'hardrock', power: true,
      desc: ['Solo power chords de dos o tres cuerdas, con distorsión.', 'Only two- or three-string power chords, with distortion.'] },
  ];
  const MAJOR = [
    { d: ['I', 'V', 'vi', 'IV'], n: ['La de mil canciones pop', 'The one in a thousand pop songs'] },
    { d: ['vi', 'IV', 'I', 'V'], n: ['La misma, empezando triste', 'Same one, starting sad'] },
    { d: ['I', 'vi', 'IV', 'V'], n: ['Años 50, doo-wop', '1950s doo-wop'] },
    { d: ['I', 'IV', 'vi', 'V'], n: ['Sube y se queda arriba', 'Rises and stays up'] },
    { d: ['I', 'IV', 'V', 'IV'], n: ['Rock and roll de tres acordes', 'Three-chord rock and roll'] },
    { d: ['I', 'iii', 'IV', 'V'], n: ['Sube de a un escalón', 'Climbs step by step'] },
    { d: ['IV', 'I', 'V', 'vi'], n: ['Empieza en el aire', 'Starts in mid-air'] },
    { d: ['I', 'V', 'IV', 'V'], n: ['Ida y vuelta', 'Back and forth'] },
    { d: ['ii', 'V', 'I', 'I'], n: ['Llega a casa (ii–V–I)', 'Coming home (ii–V–I)'] },
    { d: ['I', 'IV', 'I', 'V'], n: ['Folk de fogón', 'Campfire folk'] },
    { d: ['vi', 'V', 'IV', 'V'], n: ['Triste pero con empuje', 'Sad but driving'] },
    { d: ['I', 'vi', 'ii', 'V'], n: ['Vuelta clásica', 'Classic turnaround'] },
    { d: ['IV', 'V', 'I', 'vi'], n: ['Tensión y alivio', 'Tension and release'] },
    { d: ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'], n: ['Ocho acordes, tipo canon', 'Eight chords, canon style'] },
  ];
  const MINOR = [
    { d: ['i', 'VI', 'III', 'VII'], n: ['Épica, de estadio', 'Epic, stadium-sized'] },
    { d: ['i', 'VII', 'VI', 'VII'], n: ['Baja y vuelve a subir', 'Down and back up'] },
    { d: ['i', 'iv', 'VII', 'III'], n: ['Círculo menor', 'Minor circle'] },
    { d: ['i', 'VI', 'VII', 'i'], n: ['Siempre vuelve a casa', 'Always comes home'] },
    { d: ['i', 'iv', 'v', 'i'], n: ['Menor de libro', 'Textbook minor'] },
    { d: ['VI', 'VII', 'i', 'i'], n: ['Sube hasta el acorde triste', 'Climbs to the sad chord'] },
    { d: ['i', 'III', 'VII', 'VI'], n: ['Rock alternativo', 'Alternative rock'] },
    { d: ['i', 'VII', 'VI', 'V'], n: ['Andaluza (flamenco y rock)', 'Andalusian (flamenco and rock)'] },
    { d: ['iv', 'i', 'V', 'VI'], n: ['Empieza suspirando', 'Starts with a sigh'] },
    { d: ['i', 'i', 'iv', 'VI'], n: ['Lenta y profunda', 'Slow and deep'] },
    { d: ['i', 'iv', 'i', 'V'], n: ['Con tensión al final', 'Tension at the end'] },
    { d: ['VI', 'III', 'VII', 'i'], n: ['Abre grande y cierra triste', 'Opens wide, ends sad'] },
  ];
  const BRIDGE = {
    major: [
      { d: ['IV', 'V', 'vi', 'vi'], n: ['Se queda en el acorde triste', 'Lingers on the sad chord'] },
      { d: ['ii', 'IV', 'V', 'V'], n: ['Prepara la vuelta', 'Sets up the return'] },
      { d: ['vi', 'iii', 'IV', 'V'], n: ['Otro color', 'A different colour'] },
      { d: ['IV', 'IV', 'V', 'V'], n: ['Suspenso de dos compases', 'Two-bar suspense'] },
      { d: ['vi', 'IV', 'ii', 'V'], n: ['Baja y vuelve', 'Dips and comes back'] },
    ],
    minor: [
      { d: ['VI', 'VII', 'III', 'III'], n: ['Se abre a lo mayor', 'Opens up to major'] },
      { d: ['iv', 'VI', 'VII', 'VII'], n: ['Suspenso antes del final', 'Suspense before the end'] },
      { d: ['III', 'VII', 'iv', 'V'], n: ['Vuelta con tensión', 'Tense way back'] },
      { d: ['VI', 'iv', 'V', 'V'], n: ['Prepara la vuelta', 'Sets up the return'] },
    ],
  };
  /* Strumming in eighths (8 per bar): D down, U up, - nothing. Picked patterns use B (the chord's bass
     string), A (the next string up), 3/2/1 (those strings), S / s (strum the three thin strings down / up). */
  const STRUMS = [
    { id: 'ring', p: 'D-------', n: ['Un golpe y que suene', 'One strum, let it ring'], lvl: 1, calm: true },
    { id: 'negras', p: 'D-D-D-D-', n: ['Negras: uno por tiempo', 'Quarter notes: one per beat'], lvl: 1, calm: true },
    { id: 'balada', p: 'D---D-DU', n: ['Balada', 'Ballad'], lvl: 1, calm: true },
    { id: 'folk', p: 'D-DU-UDU', n: ['El clásico: abajo, abajo-arriba, arriba-abajo-arriba', 'The classic: down, down-up, up-down-up'], lvl: 2 },
    { id: 'pop', p: 'D-DUD-DU', n: ['Pop con empuje', 'Driving pop'], lvl: 2 },
    { id: 'sincopa', p: 'D-DU-U-U', n: ['Síncopa (se adelanta)', 'Syncopated (it pushes ahead)'], lvl: 3 },
    { id: 'rock', p: 'DDDDDDDD', m: true, n: ['Rock: corcheas abajo con palm mute', 'Rock: palm-muted down eighths'], lvl: 2, power: true },
    { id: 'galope', p: 'D-DDD-DD', m: true, n: ['Galope', 'Gallop'], lvl: 3, power: true },
    { id: 'reggae', p: '-U-U-U-U', short: true, n: ['Contratiempo (reggae, ska)', 'Off-beat (reggae, ska)'], lvl: 2 },
    { id: 'arpegio', p: 'B321232 1'.replace(' ', ''), pick: true, n: ['Arpegio: una cuerda por vez', 'Arpeggio: one string at a time'], lvl: 2, calm: true },
    { id: 'bajo', p: 'B-SsA-Ss', pick: true, n: ['Bajo y rasguido (folk, country)', 'Bass and strum (folk, country)'], lvl: 3 },
  ];
  const FORMS = [
    { f: ['intro', 'verse', 'chorus', 'verse', 'chorus', 'outro'], n: ['Corta y directa', 'Short and direct'] },
    { f: ['intro', 'verse', 'verse', 'chorus', 'verse', 'chorus', 'chorus', 'outro'], n: ['Dos versos antes del estribillo', 'Two verses before the chorus'] },
    { f: ['intro', 'verse', 'chorus', 'verse', 'chorus', 'bridge', 'chorus', 'outro'], n: ['La forma pop de siempre', 'The classic pop form'], bridge: true },
    { f: ['verse', 'chorus', 'verse', 'chorus', 'bridge', 'chorus', 'chorus'], n: ['Arranca cantando', 'Starts with the singing'], bridge: true },
    { f: ['intro', 'chorus', 'verse', 'chorus', 'verse', 'chorus', 'outro'], n: ['Empieza por el estribillo', 'Starts with the chorus'] },
    { f: ['intro', 'verse', 'chorus', 'verse', 'chorus', 'solo', 'chorus', 'outro'], n: ['Con un solo (sobre el verso)', 'With a solo (over the verse)'] },
    { f: ['intro', 'verse', 'chorus', 'bridge', 'verse', 'chorus', 'outro'], n: ['El puente en el medio', 'Bridge in the middle'], bridge: true },
  ];
  const PART_NAME = { intro: ['Intro', 'Intro'], verse: ['Verso', 'Verse'], chorus: ['Estribillo', 'Chorus'], bridge: ['Puente', 'Bridge'], solo: ['Solo', 'Solo'], outro: ['Final', 'Outro'] };
  const THEMES = [
    ['Un viaje en ruta que no quieres que termine', 'A road trip you don\'t want to end'],
    ['La primera vez que te animaste a algo', 'The first time you dared to do something'],
    ['Tu ciudad de noche, cuando todos duermen', 'Your city at night, when everyone is asleep'],
    ['Alguien que se fue y lo que quedó en la casa', 'Someone who left and what stayed in the house'],
    ['Un domingo sin hacer nada', 'A Sunday doing nothing'],
    ['El verano del año pasado', 'Last year\'s summer'],
    ['Una carta a tu yo de chico', 'A letter to your younger self'],
    ['Lo que piensas antes de subir al escenario', 'What goes through your head before going on stage'],
    ['Un perro que te espera en la puerta', 'A dog waiting for you at the door'],
    ['Volver al barrio después de mucho tiempo', 'Going back to your old neighbourhood'],
    ['Una canción para levantarte a la mañana', 'A song to get you out of bed'],
    ['El ruido de la lluvia en el techo', 'The sound of rain on the roof'],
    ['Una amistad que aguantó todo', 'A friendship that survived everything'],
    ['El último colectivo de la noche', 'The last bus of the night'],
    ['Escaparse a las sierras un fin de semana', 'Running off to the hills for a weekend'],
    ['Algo que nunca te animaste a decir', 'Something you never dared to say'],
    ['Una fiesta que se termina', 'A party that\'s ending'],
    ['Empezar de cero', 'Starting from scratch'],
  ];
  const RHYMES = [
    { s: 'AABB', n: ['Riman de a pares: 1 con 2, 3 con 4', 'Rhyme in pairs: 1 with 2, 3 with 4'] },
    { s: 'ABAB', n: ['Riman salteadas: 1 con 3, 2 con 4', 'Alternate: 1 with 3, 2 with 4'] },
    { s: 'ABCB', n: ['Solo riman la 2 y la 4 (lo más fácil)', 'Only lines 2 and 4 rhyme (easiest)'] },
    { s: 'AAAA', n: ['Todas con la misma rima (fuerte para un estribillo)', 'All the same rhyme (strong for a chorus)'] },
  ];
  const MELODY_TIPS = [
    ['Tararea sobre los acordes antes de poner palabras: «na na na» alcanza.', 'Hum over the chords before writing words: «na na na» is enough.'],
    ['Empieza las frases en una nota del acorde que suena. Cualquier cuerda al aire del acorde te da una.', 'Start phrases on a note of the chord that\'s playing. Any open string of the chord gives you one.'],
    ['Haz el estribillo un poco más agudo que el verso: así se siente que «sube».', 'Sing the chorus a bit higher than the verse: that\'s how it «lifts».'],
    ['Repite una frase corta en el estribillo. Ese es el gancho que se queda pegado.', 'Repeat a short phrase in the chorus. That\'s the hook that sticks.'],
    ['Deja silencios: respirar entre frases también es parte de la melodía.', 'Leave gaps: breathing between phrases is part of the melody too.'],
    ['Pon la palabra más importante en el primer tiempo del compás.', 'Put the most important word on beat one.'],
    ['Si te trabas, canta la melodía de otra canción sobre tus acordes y cámbiale una nota por frase.', 'Stuck? Sing another song\'s melody over your chords and change one note per phrase.'],
  ];
  const TITLE_A = [['Luces', 'Lights'], ['Ruta', 'Road'], ['Domingo', 'Sunday'], ['Verano', 'Summer'], ['Ventana', 'Window'], ['Fuego', 'Fire'], ['Lluvia', 'Rain'], ['Norte', 'North'], ['Viento', 'Wind'], ['Noche', 'Night']];
  const TITLE_B = [['de madrugada', 'at dawn'], ['que no vuelve', 'that won\'t come back'], ['en el barrio', 'in the neighbourhood'], ['sin apuro', 'in no hurry'], ['de papel', 'made of paper'], ['al sur', 'down south'], ['para dos', 'for two'], ['de siempre', 'as always']];
  const STYLE_NAMES = { poprock: 'Pop rock', folk: 'Folk', country: 'Country', cuarteto: 'Cuarteto', pop: 'Pop', ballad: ['Balada', 'Ballad'], motown: 'Soul', bossa: 'Bossa nova', indie: 'Indie', rock: 'Rock', classicrock: ['Rock clásico', 'Classic rock'], poppunk: 'Pop punk', cumbia: 'Cumbia', reggae: 'Reggae', lofi: 'Lo-fi', hardrock: 'Hard rock', grunge: 'Grunge', punk: 'Punk' };
  const ROCKISH = ['rock', 'classicrock', 'poppunk', 'hardrock', 'grunge', 'punk', 'indie', 'poprock'];

  // ------------------------------------------------------------------ saved songs
  const KEY = 'galpon.compose.v1';
  let saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || { songs: [] }; } catch (e) { return { songs: [] }; } })();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* storage unavailable */ } };
  let song = null;           // the one being written
  let root = null;

  const climaOf = (s) => CLIMAS.find((c) => c.id === s.clima) || CLIMAS[0];
  const chordOf = (s, deg) => climaOf(s).deg[deg];
  const progsFor = (cl, list) => list.filter((p) => p.d.every((d) => cl.deg[d]));
  const strumsFor = (cl) => STRUMS.filter((x) => (cl.power ? x.power || ['ring', 'negras', 'pop', 'folk', 'sincopa'].includes(x.id) : !x.power || x.id === 'rock'));
  const strumOf = (id) => STRUMS.find((x) => x.id === id) || STRUMS[1];

  function newSong() {
    return {
      id: 'c' + Date.now().toString(36), created: Date.now(), title: '', step: 1,
      clima: null, bpm: 90, style: null, tone: null,
      parts: { verse: null, chorus: null, bridge: null },
      form: null, theme: '', rhyme: '', lyrics: { verse: '', chorus: '', bridge: '' },
      offers: {}, folder: '', tracks: null, guitarInput: null, voiceInput: null,
    };
  }
  function commit() {
    song.updated = Date.now();
    const i = saved.songs.findIndex((x) => x.id === song.id);
    if (i >= 0) saved.songs[i] = song; else saved.songs.unshift(song);
    saved.songs = saved.songs.slice(0, 30);
    persist();
  }
  /** What's offered stays the same until you ask for other ideas (so going back doesn't reshuffle). */
  function offer(key, make, again) {
    if (again || !song.offers[key]) { song.offers[key] = make(); commit(); }
    return song.offers[key];
  }

  // ------------------------------------------------------------------ from choices to music
  function chordRoot(name) {
    const m = /^([A-G])([#b]?)/.exec(name);
    if (!m) return 0;
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    return (base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  }
  function chordQuality(name) {
    const n = name.replace(/ \(.*\)$/, '');
    if (/m7$/.test(n)) return 3;
    if (/^[A-G][#b]?m/.test(n) && !/maj/.test(n)) return 1;
    if (/7$/.test(n)) return 2;
    return 0;
  }
  const label = (name) => K().chordLabel(name);
  const romanLine = (d) => d.join(' – ');
  const chordLine = (s, d) => d.map((x) => label(chordOf(s, x))).join(' – ');

  /** The whole song laid out in bars: parts, and each chord with where it starts and how long. */
  function timeline(s) {
    const out = [];
    let beat = 0;
    const count = {};
    const partOf = (kind) => (kind === 'solo' || kind === 'intro' ? s.parts.verse : kind === 'outro' ? s.parts.chorus : s.parts[kind]);
    for (const kind of s.form || []) {
      const p = partOf(kind);
      if (!p) continue;
      count[kind] = (count[kind] || 0) + 1;
      const chords = [];
      let len;
      const per = (p.per || 1) * 4;
      if (kind === 'intro' || kind === 'outro') {
        // the intro plays the verse once, letting each chord ring; the outro ends on the home chord
        const d = p.d.slice(0, 4);
        d.forEach((x, i) => chords.push({ beat: beat + i * 4, len: 4, name: chordOf(s, x), strum: 'ring' }));
        len = d.length * 4;
        if (kind === 'outro') { chords.push({ beat: beat + len, len: 4, name: chordOf(s, climaOf(s).minor ? 'i' : 'I'), strum: 'ring', end: true }); len += 4; }
      } else {
        const one = p.d.length * per;
        const target = kind === 'bridge' ? 16 : 32;
        const reps = Math.max(1, Math.round(target / one));
        for (let r = 0; r < reps; r++) p.d.forEach((x, i) => chords.push({ beat: beat + r * one + i * per, len: per, name: chordOf(s, x), strum: p.strum }));
        len = reps * one;
      }
      const total = (s.form || []).filter((k) => k === kind).length;
      out.push({ kind, label: T2(PART_NAME[kind]) + (total > 1 ? ' ' + count[kind] : ''), n: count[kind], beat, len, chords });
      beat += len;
    }
    return out;
  }
  const songBeats = (tl) => (tl.length ? tl[tl.length - 1].beat + tl[tl.length - 1].len : 0);

  /** A strum pattern over one chord as hits: [{at (beats from the chord), dir, strings (1–6 or null = all), dur, mute}]. */
  function hitsOf(strumId, name, beats) {
    const st = strumOf(strumId);
    const shape = K().CHORDS[name][0];
    const has = (str) => shape[6 - str] >= 0;
    let bass = 6; while (bass > 1 && !has(bass)) bass--;
    const alt = has(bass - 1) ? bass - 1 : bass;
    const slots = Math.round(beats * 2);
    const raw = [];
    for (let i = 0; i < slots; i++) {
      const c = st.p[i % st.p.length];
      if (c === '-') continue;
      if (st.pick) {
        if (c === 'B') raw.push({ at: i / 2, strings: [bass], dir: 'd' });
        else if (c === 'A') raw.push({ at: i / 2, strings: [alt], dir: 'd' });
        else if (c === 'S') raw.push({ at: i / 2, strings: [3, 2, 1].filter(has), dir: 'd' });
        else if (c === 's') raw.push({ at: i / 2, strings: [3, 2, 1].filter(has), dir: 'u' });
        else if (/[1-6]/.test(c)) raw.push({ at: i / 2, strings: has(+c) ? [+c] : [bass], dir: 'd' });
      } else raw.push({ at: i / 2, strings: null, dir: c === 'U' ? 'u' : 'd' });
    }
    raw.forEach((h, i) => { h.dur = (i + 1 < raw.length ? raw[i + 1].at : beats) - h.at; if (st.short) h.dur = Math.min(h.dur, 0.25); h.mute = !!st.m; });
    return { hits: raw, lead: raw.length ? raw[0].at : beats };
  }
  /** The exercise language of the lessons for a run of chords (to hear it or play it on the highway). */
  function chartSeq(chords) {
    const toks = [];
    for (const ch of chords) {
      const { hits, lead } = hitsOf(ch.strum, ch.name, ch.len);
      if (lead > 0) toks.push('-:' + lead);
      for (const h of hits) {
        const only = h.strings ? ':' + h.strings.join('') : '';
        toks.push(`[${ch.name}${only}]${h.dir}${h.mute ? 'm' : ''}:${h.dur}`);
      }
    }
    return toks.join(' ');
  }
  const drumsKind = (s) => (ROCKISH.includes(s.style) ? 'rock' : 'soft');

  /** The studio's guide track (piano or guitar notes) and bass line, in beats. */
  function guideNotes(tl) {
    const out = [];
    const OPEN = K().OPEN;
    for (const part of tl)
      for (const ch of part.chords) {
        const shape = K().CHORDS[ch.name][0];
        const { hits } = hitsOf(ch.strum, ch.name, ch.len);
        for (const h of hits) {
          let strs = h.strings || [6, 5, 4, 3, 2, 1].filter((x) => shape[6 - x] >= 0);
          if (!h.strings && h.dir === 'u') strs = strs.filter((x) => x <= 4);
          if (h.dir === 'u') strs = strs.slice().reverse();
          strs.forEach((str, k) => {
            const pitch = OPEN[6 - str] + shape[6 - str];
            const accent = Math.abs(h.at - Math.round(h.at)) < 0.01 && Math.round(h.at) % 2 === 0;
            out.push([part.beat + (ch.beat - part.beat) + h.at + k * 0.02, Math.max(0.1, (h.mute ? 0.3 : 1) * h.dur - k * 0.02), pitch, (h.dir === 'u' ? 0.5 : 0.62) + (accent ? 0.12 : 0)]);
          });
        }
      }
    return out;
  }
  function bassNotes(tl, s) {
    const out = [];
    for (const part of tl)
      for (const ch of part.chords) {
        const root = 28 + ((chordRoot(ch.name) - 4 + 12) % 12);
        const fifth = root + 7 <= 50 ? root + 7 : root - 5;
        if (part.kind === 'intro' || part.kind === 'outro' || ch.strum === 'ring') { out.push([ch.beat, ch.len * 0.95, root, 0.7]); continue; }
        const busy = ROCKISH.includes(s.style) && (part.kind === 'chorus' || part.kind === 'solo');
        for (let b = 0; b < ch.len; b += busy ? 0.5 : 2) out.push([ch.beat + b, (busy ? 0.45 : 1.9), !busy && b % 4 === 2 ? fifth : root, busy ? 0.75 : 0.8]);
      }
    return out;
  }

  // ------------------------------------------------------------------ listening in the composer
  let preview = null;
  C.stop = function () {
    if (!preview) return;
    preview = null;
    G.call('gameClose');
    document.querySelectorAll('.cp-playing').forEach((b) => b.classList.remove('cp-playing'));
  };
  /** A few bars with the band (drums, bass, guide) without leaving the composer. */
  async function listen(chords, btn, opts) {
    const wasMe = preview && preview.btn === btn;
    C.stop();
    K().stopSound();
    if (wasMe) return;
    const s = song;
    const bpm = (opts && opts.bpm) || s.bpm;
    const spec = { bpm, beats: 4, countIn: 0, drums: opts && opts.noDrums ? 'none' : drumsKind(s), seq: chartSeq(chords), repeat: (opts && opts.repeat) || 1 };
    let chart;
    try { chart = K().buildChart(spec, ''); } catch (e) { G.toast(String(e.message || e), true); return; }
    if (opts && opts.noDrums) { K().playGuide(chart.guide); return; }
    // the bass under it, like in the studio
    const spb = 60 / bpm;
    const tl = [{ kind: 'verse', beat: 0, chords: chords.map((c, i, a) => Object.assign({}, c, { beat: a.slice(0, i).reduce((x, y) => x + y.len, 0) })) }];
    const bass = bassNotes(tl, s).map(([b, l, p]) => ({ t: b * spb, p: [p], d: l * spb * 0.95, v: 0.9 }));
    preview = { btn };
    if (btn) btn.classList.add('cp-playing');
    const r = await G.call('gameOpenLesson', { data: { arrangements: {} }, length: chart.audio.length, clicks: [], drums: chart.audio.drums, guide: chart.audio.guide, clickOn: false, guideOn: true,
      extra: [{ id: 'bass', name: 'Bajo', guide: bass, gain: 0.9 }] });
    if (!preview || preview.btn !== btn) return;
    if (!r || !r.ok) { preview = null; if (btn) btn.classList.remove('cp-playing'); K().playGuide(chart.guide); return; }
    await G.call('gamePlay');
    const ms = chart.audio.length * 1000;
    setTimeout(() => { if (preview && preview.btn === btn) C.stop(); }, ms);
  }
  const hearBtn = (text, fn) => { const b = el('button.l-hear.cp-hear', { onclick: () => fn(b) }, G.icon('play', 12), text); return b; };

  // ------------------------------------------------------------------ screens
  const STEPS = [
    ['Clima', 'Mood'], ['Verso', 'Verse'], ['Estribillo', 'Chorus'], ['Puente', 'Bridge'], ['Ritmo', 'Rhythm'], ['Forma', 'Form'], ['Letra', 'Lyrics'], ['Tocar y grabar', 'Play & record'],
  ];
  function ready(step) {
    const s = song;
    return [true, !!s.clima, !!s.parts.verse, !!s.parts.chorus, !!s.parts.chorus, !!s.parts.chorus, !!s.form, !!s.form, !!s.form][step];
  }
  function screen(content) {
    const k = K();
    const steps = el('nav.cp-steps', { 'aria-label': L2('Pasos', 'Steps') }, STEPS.map((n, i) => {
      const st = i + 1;
      return el('button' + (song.step === st ? '.on' : '') + (ready(st) ? '' : '.off'), { disabled: !ready(st), 'aria-current': song.step === st ? 'step' : null, onclick: () => go(st) },
        el('i', { text: String(st) }), el('span', { text: T2(n) }));
    }));
    k.subScreen(L2('Compone tu canción', 'Write your song'), song.title || L2('Canción nueva', 'New song'), [steps, ...content]);
    const page = root.querySelector('.l-page');
    if (page) page.classList.add('cp-page');
  }
  function go(step) { C.stop(); song.step = step; commit(); render(); }
  function nav(canNext, nextLabel) {
    return el('div.row.cp-nav', null,
      song.step > 1 ? el('button.btn', { onclick: () => go(song.step - 1) }, '← ' + L2('Atrás', 'Back')) : null,
      el('div.spacer'),
      el('button.btn.primary', { disabled: !canNext, onclick: () => go(song.step + 1) }, (nextLabel || L2('Siguiente', 'Next')) + ' →'));
  }
  const again = (fn) => el('button.btn.cp-again', { onclick: fn }, '↻ ' + L2('Otras ideas', 'Other ideas'));
  const tip = (title, text) => el('div.l-tip', null, el('b', { text: title }), el('p', null, ...K().rich(text)));

  C.show = function (r) {
    root = r || root || K().root();
    K().setRoot(root);
    K().stopTrainers();
    if (song && song.step) return render();
    home();
  };
  function home() {
    song = null;
    const list = saved.songs.map((s) => el('div.l-card.cp-saved', null,
      el('b', { text: s.title || L2('Sin título', 'Untitled') }),
      el('small', { text: (s.clima ? T2(climaOf(s).key) + ' · ' : '') + (s.form ? s.form.length + L2(' partes', ' parts') : L2('a medio hacer', 'in progress')) + (s.folder ? L2(' · grabada en el estudio', ' · in the studio') : '') }),
      el('div.row', null,
        el('button.btn.primary', { onclick: () => { song = s; render(); } }, L2('Seguir', 'Continue')),
        s.folder ? el('button.btn', { onclick: () => openInStudio(s) }, L2('Abrir en el estudio', 'Open in the studio')) : null,
        el('div.spacer'),
        el('button.icon-btn', { title: L2('Borrar', 'Delete'), 'aria-label': L2('Borrar', 'Delete'), onclick: () => { saved.songs = saved.songs.filter((x) => x !== s); persist(); home(); } }, G.icon('close', 14)))));
    K().subScreen(L2('Compone tu canción', 'Write your song'), L2('Práctica', 'Practice'), [
      el('h2', { text: '✍️ ' + L2('Compone tu canción', 'Write your song') }),
      el('p', null, ...K().rich(L2('Una canción en media hora, con el método de siempre: **una tonalidad**, **una progresión para el verso y otra para el estribillo**, **un ritmo**, **una forma** y **una letra**. Te ofrezco ideas (cada vez distintas), eliges las que te gustan y al final la **grabas en el estudio** con batería, bajo y una guía que te dice qué acorde viene.', 'A song in half an hour, the time-tested way: **a key**, **one progression for the verse and another for the chorus**, **a rhythm**, **a form** and **lyrics**. I offer ideas (different every time), you pick the ones you like, and at the end you **record it in the studio** with drums, bass and a guide that tells you which chord comes next.'))),
      el('div.row', null, el('button.btn.primary', { onclick: () => { song = newSong(); commit(); render(); } }, G.icon('plus', 14), L2('Empezar una canción', 'Start a song'))),
      saved.songs.length ? el('h3', { text: L2('Tus canciones', 'Your songs') }) : null,
      saved.songs.length ? el('div.l-cards', null, list) : null,
    ]);
  }
  function render() {
    if (!song) return home();
    const fn = [null, stepClima, () => stepProg('verse'), () => stepProg('chorus'), () => stepProg('bridge'), stepRhythm, stepForm, stepLyrics, stepRecord][song.step] || stepClima;
    fn();
  }

  // 1 · mood and key
  function stepClima() {
    const opts = offer('climas', () => pick(CLIMAS, 4).map((c) => c.id));
    const cards = opts.map((id) => {
      const cl = CLIMAS.find((c) => c.id === id);
      const on = song.clima === id;
      const chords = Object.values(cl.deg);
      return el('div.l-card.cp-opt' + (on ? '.on' : ''), { role: 'button', tabindex: 0, 'aria-pressed': String(on),
        onclick: (e) => { if (e.target.closest('.cp-hear')) return; chooseClima(cl); }, onkeydown: (e) => { if (e.key === 'Enter') chooseClima(cl); } },
        el('b', { text: T2(cl.name) + ' · ' + T2(cl.key) }),
        el('small', { text: T2(cl.desc) }),
        el('span.cp-chords', { text: chords.map(label).join('  ') }),
        hearBtn(L2('Escuchar', 'Listen'), (b) => listen(cl.minor ? ['i', 'VI', 'VII', 'i'].filter((d) => cl.deg[d]).map((d) => ({ name: cl.deg[d], len: 2, strum: 'negras' })) : ['I', 'IV', 'V', 'I'].map((d) => ({ name: cl.deg[d], len: 2, strum: 'negras' })), b, { noDrums: true })));
    });
    const cl = song.clima && climaOf(song);
    screen([
      el('h2', { text: L2('1. ¿Cómo quieres que se sienta?', '1. How should it feel?') }),
      el('p', null, ...K().rich(L2('Cada clima es una **tonalidad**: un grupo de acordes que suenan bien juntos porque comparten notas. Elige el que te pida el cuerpo; después todo sale de ahí.', 'Each mood is a **key**: a family of chords that sound good together because they share notes. Pick the one you feel like; everything else comes from it.'))),
      el('div.l-cards.cp-opts', null, cards),
      el('div.row', null, again(() => { offer('climas', () => pick(CLIMAS, 4).map((c) => c.id), true); render(); })),
      cl ? el('div.cp-keychords', null, el('h3', { text: L2('Los acordes de tu tonalidad', 'The chords in your key') }),
        el('div.l-chords', null, Object.entries(cl.deg).map(([d, name]) => el('button.l-chordbtn.cp-deg', { title: L2('Escuchar ', 'Hear ') + label(name), onclick: () => K().playGuide([{ t: 0, p: K().chordPitches(name), d: 2 }]) },
          K().chordBox(name), el('small', { text: d })))),
        el('p.note', { text: L2('Los números romanos dicen qué lugar ocupa cada acorde en la tonalidad: mayúscula = mayor, minúscula = menor. Así una progresión sirve en cualquier tonalidad.', 'Roman numerals say where each chord sits in the key: uppercase = major, lowercase = minor. That way a progression works in any key.') })) : null,
      nav(!!song.clima),
    ]);
  }
  function chooseClima(cl) {
    if (song.clima !== cl.id) {
      song.clima = cl.id;
      song.bpm = cl.bpm;
      song.style = cl.styles[0];
      song.tone = cl.tone;
      song.parts = { verse: null, chorus: null, bridge: null };
      song.form = null;
      for (const k of Object.keys(song.offers)) if (k !== 'climas' && k !== 'themes') delete song.offers[k];
      commit();
    }
    render();
  }

  // 2–4 · progressions
  function stepProg(part) {
    const cl = climaOf(song);
    const pool = part === 'bridge' ? progsFor(cl, BRIDGE[cl.minor ? 'minor' : 'major']) : progsFor(cl, cl.minor ? MINOR : MAJOR);
    const make = () => {
      let list = pool.slice();
      if (part === 'chorus' && song.parts.verse) {
        list = list.filter((p) => !same(p.d, song.parts.verse.d));
        // a chorus that starts somewhere else lifts more: those first
        const other = shuffle(list.filter((p) => p.d[0] !== song.parts.verse.d[0])), rest = shuffle(list.filter((p) => p.d[0] === song.parts.verse.d[0]));
        return other.concat(rest).slice(0, 4).map((p) => p.d.join(','));
      }
      return pick(list, part === 'bridge' ? 3 : 4).map((p) => p.d.join(','));
    };
    const offered = offer('prog-' + part, make);
    const cur = song.parts[part];
    const defStrum = part === 'verse' ? (cl.power ? 'rock' : 'negras') : part === 'chorus' ? (cl.power ? 'galope' : 'pop') : 'balada';
    const choose = (d) => {
      const prev = song.parts[part];
      song.parts[part] = { d, per: prev ? prev.per : 1, strum: prev ? prev.strum : defStrum };
      commit();
      render();
    };
    const cards = offered.map((key) => {
      const d = key.split(',');
      const p = pool.find((x) => x.d.join(',') === key);
      const on = cur && same(cur.d, d);
      return el('div.l-card.cp-opt' + (on ? '.on' : ''), { role: 'button', tabindex: 0, 'aria-pressed': String(!!on),
        onclick: (e) => { if (e.target.closest('.cp-hear')) return; choose(d); }, onkeydown: (e) => { if (e.key === 'Enter') choose(d); } },
        el('b', { text: chordLine(song, d) }),
        el('span.cp-roman', { text: romanLine(d) }),
        el('small', { text: p ? T2(p.n) : '' }),
        hearBtn(L2('Escuchar', 'Listen'), (b) => listen(d.map((x) => ({ name: chordOf(song, x), len: 4, strum: (cur && cur.strum) || defStrum })), b)));
    });
    // build your own: four (or eight) chords from the key
    const degs = Object.keys(cl.deg);
    const own = (cur && !offered.includes(cur.d.join(','))) ? cur.d.slice() : (cur ? cur.d.slice() : [degs[0], degs[3] || degs[1], degs[4] || degs[2], degs[0]]);
    const selects = own.map((d, i) => el('select.sel', { 'aria-label': L2('Acorde ', 'Chord ') + (i + 1), onchange: (e) => { own[i] = e.target.value; } },
      degs.map((x) => el('option', { value: x, selected: x === d, text: `${label(cl.deg[x])} (${x})` }))));
    const titles = {
      verse: [L2('2. El verso', '2. The verse'), L2('El verso cuenta la historia: suele ser tranquilo y empezar en el acorde de casa (I, o i en menor). Elige una progresión; se repite durante todo el verso.', 'The verse tells the story: it\'s usually calmer and starts on the home chord (I, or i in minor). Pick a progression; it repeats through the whole verse.')],
      chorus: [L2('3. El estribillo', '3. The chorus'), L2('El estribillo es la parte que todos cantan. Para que se note el cambio, conviene que **empiece en otro acorde** que el verso o que tenga más energía. Las primeras ideas ya vienen así.', 'The chorus is the part everyone sings. To make the change noticeable, it helps if it **starts on a different chord** from the verse or has more energy. The first ideas already do.')],
      bridge: [L2('4. El puente (si quieres)', '4. The bridge (optional)'), L2('Un puente es una parte distinta que aparece una sola vez, casi siempre antes del último estribillo. Le da aire a la canción. Muchas canciones no tienen: puedes saltearlo.', 'A bridge is a different part that appears only once, usually before the last chorus. It gives the song some air. Many songs don\'t have one: you can skip it.')],
    }[part];
    screen([
      el('h2', { text: titles[0] }),
      el('p', null, ...K().rich(titles[1])),
      el('div.l-cards.cp-opts', null, cards, part === 'bridge' ? el('div.l-card.cp-opt' + (song.parts.bridge === null && song.noBridge ? '.on' : ''), { role: 'button', tabindex: 0,
        onclick: () => { song.parts.bridge = null; song.noBridge = true; if (song.form && song.form.includes('bridge')) song.form = null; commit(); render(); } },
        el('b', { text: L2('Sin puente', 'No bridge') }), el('small', { text: L2('Verso y estribillo alcanzan.', 'Verse and chorus are enough.') })) : null),
      el('div.row', null, again(() => { offer('prog-' + part, make, true); render(); })),
      el('details.cp-own', null, el('summary', { text: L2('O ármala tú', 'Or build your own') }),
        el('div.row', null, ...selects,
          el('button.btn', { onclick: (e) => listen(own.map((x) => ({ name: chordOf(song, x), len: 4, strum: (cur && cur.strum) || defStrum })), e.currentTarget) }, G.icon('play', 12), L2('Escuchar', 'Listen')),
          el('button.btn.primary', { onclick: () => { song.noBridge = false; choose(own.slice()); } }, L2('Usar esta', 'Use this one')))),
      cur ? el('div.row.cp-per', null, el('span.note', { text: L2('Cada acorde dura:', 'Each chord lasts:') }),
        el('div.seg', { role: 'group' }, [[0.5, L2('medio compás', 'half a bar')], [1, L2('un compás', 'one bar')], [2, L2('dos compases', 'two bars')]].map(([v, t]) =>
          el('button' + ((cur.per || 1) === v ? '.on' : ''), { 'aria-pressed': String((cur.per || 1) === v), onclick: () => { cur.per = v; commit(); render(); } }, t)))) : null,
      part === 'chorus' ? tip(L2('Truco', 'Tip'), L2('Si el verso empieza en I, prueba un estribillo que empiece en IV o en vi. Si el verso es menor, uno que empiece en VI suena a «se abre el cielo».', 'If the verse starts on I, try a chorus that starts on IV or vi. If the verse is minor, one starting on VI sounds like «the sky opens up».')) : null,
      nav(part === 'bridge' ? true : !!cur, part === 'bridge' && !song.parts.bridge ? L2('Seguir sin puente', 'Go on without a bridge') : null),
    ]);
  }

  // 5 · rhythm: a strum for each part, the band and the tempo
  function stepRhythm() {
    const cl = climaOf(song);
    const parts = ['verse', 'chorus', 'bridge'].filter((p) => song.parts[p]);
    const pool = strumsFor(cl);
    const blocks = parts.map((part) => {
      const p = song.parts[part];
      const offered = offer('strum-' + part, () => {
        const calm = pool.filter((x) => x.calm), rest = pool.filter((x) => !x.calm);
        const list = part === 'chorus' ? shuffle(rest).slice(0, 3).concat(pick(calm, 1)) : pick(calm, 2).concat(pick(rest, 2));
        if (!list.find((x) => x.id === p.strum)) list[list.length - 1] = strumOf(p.strum);
        return list.map((x) => x.id);
      });
      return el('section.cp-strums', null,
        el('h3', { text: T2(PART_NAME[part]) + ' · ' + chordLine(song, p.d) }),
        el('div.l-cards.cp-opts', null, offered.map((id) => {
          const st = strumOf(id);
          const on = p.strum === id;
          return el('div.l-card.cp-opt' + (on ? '.on' : ''), { role: 'button', tabindex: 0, 'aria-pressed': String(on),
            onclick: (e) => { if (e.target.closest('.cp-hear')) return; p.strum = id; commit(); render(); }, onkeydown: (e) => { if (e.key === 'Enter') { p.strum = id; commit(); render(); } } },
            patternView(st), el('b', { text: T2(st.n) }), el('small', { text: '★'.repeat(st.lvl) + '☆'.repeat(3 - st.lvl) + (st.pick ? L2(' · B = cuerda grave, A = la siguiente, números = cuerdas', ' · B = low string, A = the next, numbers = strings') : '') }),
            hearBtn(L2('Escuchar', 'Listen'), (b) => listen(p.d.map((x) => ({ name: chordOf(song, x), len: 4 * (p.per || 1), strum: id })), b)));
        })),
        el('div.row', null, again(() => { offer('strum-' + part, () => pick(pool, 4).map((x) => x.id), true); render(); })));
    });
    const styles = offer('styles', () => shuffle(cl.styles));
    screen([
      el('h2', { text: L2('5. El ritmo', '5. The rhythm') }),
      el('p', null, ...K().rich(L2('Cada parte puede tener su rasguido. Un truco de siempre: **el verso más tranquilo, el estribillo con más golpes**. ↓ es abajo, ↑ es arriba, · es dejar pasar la mano sin tocar (pero moviéndola igual).', 'Each part can have its own strum. An old trick: **a calmer verse, a busier chorus**. ↓ is down, ↑ is up, · means the hand moves without hitting the strings.'))),
      ...blocks,
      el('h3', { text: L2('La banda', 'The band') }),
      el('div.row.cp-band', null,
        el('div.seg', { role: 'group', 'aria-label': L2('Estilo de la batería', 'Drum style') }, styles.map((st) => el('button' + (song.style === st ? '.on' : ''), { 'aria-pressed': String(song.style === st), onclick: () => { song.style = st; commit(); render(); } }, T2(STYLE_NAMES[st] || st)))),
        el('label.cp-bpm', null, el('span', { text: L2('Tempo', 'Tempo') }),
          el('input', { type: 'range', min: 60, max: 160, step: 2, value: song.bpm, oninput: (e) => { song.bpm = +e.target.value; e.target.nextSibling.textContent = song.bpm + ' BPM'; }, onchange: () => commit() }),
          el('b', { text: song.bpm + ' BPM' }))),
      el('div.row', null, hearBtn(L2('Escuchar verso y estribillo con la banda', 'Hear verse and chorus with the band'), (b) => {
        const v = song.parts.verse, c = song.parts.chorus;
        listen(v.d.map((x) => ({ name: chordOf(song, x), len: 4 * (v.per || 1), strum: v.strum })).concat(c.d.map((x) => ({ name: chordOf(song, x), len: 4 * (c.per || 1), strum: c.strum }))), b);
      })),
      nav(true),
    ]);
  }
  function patternView(st) {
    const map = { D: '↓', U: '↑', '-': '·', B: 'B', A: 'A', S: '↓', s: '↑' };
    const pat = el('div.cp-pat', { 'aria-label': st.p, title: st.pick ? L2('B: la cuerda más grave del acorde · A: la siguiente · números: esa cuerda · ↓↑: las tres cuerdas finas', 'B: the chord\'s lowest string · A: the next one · numbers: that string · ↓↑: the three thin strings') : '' },
      st.p.split('').map((c, i) => el('span' + (c === '-' ? '' : '.hit') + (i % 2 ? '.and' : ''), { text: map[c] || c })));
    return pat;
  }

  // 6 · form
  function stepForm() {
    const forms = FORMS.filter((f) => !f.bridge || song.parts.bridge);
    const offered = offer('forms-' + (song.parts.bridge ? 'b' : 'n'), () => pick(forms, 3).map((f) => f.f.join(',')));
    const cards = offered.map((key) => {
      const f = FORMS.find((x) => x.f.join(',') === key);
      const on = song.form && song.form.join(',') === key;
      const tl = timeline(Object.assign({}, song, { form: f.f }));
      const secs = Math.round(songBeats(tl) * 60 / song.bpm);
      return el('div.l-card.cp-opt.cp-form' + (on ? '.on' : ''), { role: 'button', tabindex: 0, 'aria-pressed': String(!!on),
        onclick: () => { song.form = f.f.slice(); commit(); render(); }, onkeydown: (e) => { if (e.key === 'Enter') { song.form = f.f.slice(); commit(); render(); } } },
        el('b', { text: T2(f.n) }),
        el('div.cp-blocks', null, tl.map((p) => el('span.cp-block.k-' + p.kind, { style: { flexGrow: p.len }, title: p.label + ' · ' + p.len / 4 + L2(' compases', ' bars'), text: T2(PART_NAME[p.kind]).slice(0, 3) }))),
        el('small', { text: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · ${songBeats(tl) / 4} ${L2('compases', 'bars')}` }));
    });
    screen([
      el('h2', { text: L2('6. La forma', '6. The form') }),
      el('p', null, ...K().rich(L2('La forma es el orden de las partes. La intro toca el verso dejando sonar los acordes y el final cierra en el acorde de casa.', 'The form is the order of the parts. The intro plays the verse letting the chords ring, and the outro ends on the home chord.'))),
      el('div.l-cards.cp-opts', null, cards),
      el('div.row', null, again(() => { offer('forms-' + (song.parts.bridge ? 'b' : 'n'), () => pick(forms, 3).map((f) => f.f.join(',')), true); render(); })),
      nav(!!song.form),
    ]);
  }

  // 7 · lyrics and melody
  function stepLyrics() {
    const themes = offer('themes', () => pick(THEMES, 3).map((t) => THEMES.indexOf(t)));
    const rhyme = offer('rhyme', () => pick(RHYMES, 1)[0].s);
    const tips = offer('mtips', () => pick(MELODY_TIPS, 3).map((t) => MELODY_TIPS.indexOf(t)));
    const titleIdea = () => T2(TITLE_A[Math.floor(Math.random() * TITLE_A.length)]) + ' ' + T2(TITLE_B[Math.floor(Math.random() * TITLE_B.length)]);
    const title = el('input.text.cp-title', { value: song.title, placeholder: L2('Título', 'Title'), oninput: (e) => { song.title = e.target.value; }, onchange: () => commit() });
    const area = (part, hint) => el('label.cp-lyr', null, el('span', { text: T2(PART_NAME[part]) }),
      el('textarea.text', { rows: 5, placeholder: hint, value: song.lyrics[part] || '', oninput: (e) => { song.lyrics[part] = e.target.value; }, onchange: () => commit() }));
    const rh = RHYMES.find((x) => x.s === rhyme);
    screen([
      el('h2', { text: L2('7. Letra y melodía', '7. Lyrics and melody') }),
      el('p', null, ...K().rich(L2('No hace falta tenerla completa para grabar: puedes grabar la guitarra hoy y la voz otro día. Pero una idea ayuda a que todo tenga sentido.', 'You don\'t need it finished to record: you can record the guitar today and the voice another day. But an idea helps everything make sense.'))),
      el('h3', { text: L2('¿De qué habla?', 'What is it about?') }),
      el('div.tb-pills.cp-themes', null, themes.map((i) => el('button.btn' + (song.theme === T2(THEMES[i]) ? '.on' : ''), { onclick: () => { song.theme = T2(THEMES[i]); commit(); render(); } }, T2(THEMES[i]))),
        again(() => { offer('themes', () => pick(THEMES, 3).map((t) => THEMES.indexOf(t)), true); render(); })),
      el('div.row', null, title, el('button.btn', { onclick: () => { title.value = titleIdea(); song.title = title.value; commit(); } }, '🎲 ' + L2('Una idea de título', 'A title idea'))),
      tip(L2('Rima para probar: ', 'Rhyme scheme to try: ') + rhyme, T2(rh.n) + L2('. Escribe 4 líneas por estrofa; deja una línea en blanco entre el verso 1 y el 2.', '. Write 4 lines per stanza; leave a blank line between verse 1 and 2.')),
      el('div.cp-lyrics', null,
        area('verse', L2('Verso 1 (4 líneas)\n…\n\nVerso 2', 'Verse 1 (4 lines)\n…\n\nVerse 2')),
        area('chorus', L2('El estribillo: corto, con una frase que se repite', 'The chorus: short, with a line that repeats')),
        song.parts.bridge ? area('bridge', L2('Algo distinto: otra mirada sobre lo mismo', 'Something different: another angle on the same thing')) : null),
      el('h3', { text: L2('Para la melodía', 'For the melody') }),
      el('ul.cp-tips', null, tips.map((i) => el('li', { text: T2(MELODY_TIPS[i]) }))),
      nav(true),
    ]);
  }

  // 8 · play it and record it
  function stepRecord() {
    const tl = timeline(song);
    const sheet = el('div.cp-sheet', null, uniqueParts(tl).map((p) => {
      const chords = [...new Set(p.chords.map((c) => c.name))];
      const part = song.parts[p.kind === 'solo' || p.kind === 'intro' ? 'verse' : p.kind === 'outro' ? 'chorus' : p.kind];
      const prog = p.chords.slice(0, Math.min(p.chords.length, (part && part.d.length) || 4));
      return el('section.cp-part.k-' + p.kind, null,
        el('div.cp-parthead', null, el('b', { text: T2(PART_NAME[p.kind]) }), el('span.note', { text: (p.len / 4) + L2(' compases', ' bars') }), el('div.spacer'),
          hearBtn(L2('Escuchar', 'Listen'), (b) => listen(prog, b))),
        el('div.cp-bars', null, prog.map((c) => el('div.cp-bar', { style: { flexGrow: c.len } }, el('b', { text: label(c.name) }), patternView(strumOf(c.strum))))),
        el('div.l-chords.cp-boxes', null, chords.map((n) => el('button.l-chordbtn', { title: L2('Escuchar ', 'Hear ') + label(n), onclick: () => K().playGuide([{ t: 0, p: K().chordPitches(n), d: 2 }]) }, K().chordBox(n)))));
    }));
    const sources = (G.audio && G.audio.sources) || [];
    const inSel = (key, def) => sources.length ? el('select.sel', { onchange: (e) => { song[key] = +e.target.value; commit(); } },
      sources.map((n, i) => el('option', { value: i, selected: i === (song[key] !== null && song[key] !== undefined ? song[key] : def), text: n }))) : el('span.note', { text: L2('(sin entradas activas)', '(no active inputs)') });
    const secs = Math.round(songBeats(tl) * 60 / song.bpm);
    screen([
      el('h2', { text: L2('8. Tócala y grábala', '8. Play it and record it') }),
      el('p', null, ...K().rich(L2(`Tu canción: **${T2(climaOf(song).key)}**, ${song.bpm} BPM, ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} de largo. Practica cada parte en la autopista hasta que salga sin mirar, y después grábala en el estudio.`, `Your song: **${T2(climaOf(song).key)}**, ${song.bpm} BPM, ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} long. Practise each part on the highway until you can play it without looking, then record it in the studio.`))),
      sheet,
      el('h3', { text: L2('Practicar', 'Practise') }),
      el('div.row', null, ...uniqueParts(tl).filter((p) => p.kind !== 'outro').map((p) => el('button.btn', { onclick: () => practise([p], T2(PART_NAME[p.kind])) }, G.icon('play', 12), T2(PART_NAME[p.kind]))),
        el('button.btn', { onclick: () => practise(tl, L2('La canción entera', 'The whole song')) }, G.icon('play', 12), L2('La canción entera', 'The whole song'))),
      el('h3', { text: L2('Grabar en el estudio', 'Record in the studio') }),
      el('p.note', { text: L2('Armo una canción nueva en el estudio con tus partes, los acordes arriba, un baterista que toca cada parte distinto, un bajo y una guía de acordes. Te dejo lista una pista para tu guitarra y otra para tu voz, y un asistente al costado te dice qué tocar.', 'I build a new studio song with your parts, the chords on top, a drummer who plays each part differently, a bass and a chord guide. A track for your guitar and one for your voice are ready, and a helper on the side tells you what to play.') }),
      el('div.row.cp-inputs', null, el('span', { text: L2('Guitarra entra por', 'Guitar comes in on') }), inSel('guitarInput', 0), el('span', { text: L2('Voz por', 'Voice on') }), inSel('voiceInput', Math.min(1, Math.max(0, sources.length - 1)))),
      el('div.row', null,
        el('button.btn.primary', { onclick: () => toStudio() }, '🎙️ ' + (song.folder ? L2('Armarla de nuevo en el estudio', 'Build it again in the studio') : L2('Grabar en el estudio', 'Record in the studio'))),
        song.folder ? el('button.btn', { onclick: () => openInStudio(song) }, L2('Abrir la que ya armé', 'Open the one I built')) : null),
      nav(false, L2('Listo', 'Done')),
    ]);
    root.querySelector('.cp-nav .btn.primary').remove();
  }
  function uniqueParts(tl) {
    const seen = new Set();
    return tl.filter((p) => !seen.has(p.kind) && seen.add(p.kind));
  }
  function practise(parts, name) {
    C.stop();
    // the parts back to back from beat 0
    let at = 0;
    const chords = [];
    for (const p of parts) for (const c of p.chords) { chords.push(Object.assign({}, c, { beat: at + (c.beat - p.beat) })); }
    for (const p of parts) at += p.len;
    let chart;
    try { chart = K().buildChart({ bpm: song.bpm, beats: 4, countIn: 1, drums: drumsKind(song), seq: chartSeq(chords) }, name); } catch (e) { G.toast(String(e.message || e), true); return; }
    // the bass plays along on the highway too
    const spb = 60 / song.bpm;
    const tl = [{ kind: parts.length > 1 ? 'verse' : parts[0].kind, beat: 0, chords }];
    const bass = bassNotes(tl, song).map(([b, l, p]) => ({ t: (b + 4) * spb, p: [p], d: l * spb * 0.95, v: 0.9 }));
    chart.audio.extra = [{ id: 'bass', name: L2('Bajo', 'Bass'), guide: bass, gain: 0.9 }];
    G.Game.openLesson({ title: (song.title || L2('Tu canción', 'Your song')) + ' · ' + name, lessonId: '#compose', data: chart.data, audio: chart.audio, onResult: () => null });
  }

  async function toStudio() {
    C.stop();
    const s = song;
    const tl = timeline(s);
    const cl = climaOf(s);
    const sources = (G.audio && G.audio.sources) || [];
    const gIn = s.guitarInput !== null && s.guitarInput !== undefined ? s.guitarInput : 0;
    const vIn = s.voiceInput !== null && s.voiceInput !== undefined ? s.voiceInput : Math.min(1, Math.max(0, sources.length - 1));
    if (G.state && G.state.dirty) G.toast(L2('Guardo la canción que tenías abierta y armo la nueva…', 'Saving the song you had open and building the new one…'));
    const r = await G.call('composeSong', {
      name: s.title || L2('Mi canción', 'My song'), bpm: s.bpm, key: cl.root, minor: cl.minor,
      sections: tl.map((p) => ({ beat: p.beat, length: p.len, kind: p.kind, label: p.label })),
      chords: tl.flatMap((p) => p.chords.map((c) => [c.beat, c.len, chordRoot(c.name), chordQuality(c.name)])),
      drummer: { style: s.style || 'pop', complexity: 0.35, loudness: cl.power ? 0.8 : 0.55, fills: 0.3 },
      guide: { preset: cl.power ? 'Piano eléctrico sucio' : 'Piano eléctrico', name: L2('Guía de acordes', 'Chord guide'), notes: guideNotes(tl) },
      bass: { notes: bassNotes(tl, s) },
      guitar: { input: gIn, tone: s.tone || cl.tone, name: L2('Tu guitarra', 'Your guitar') }, voice: { input: vIn },
    });
    if (!r || !r.ok) { G.toast((r && r.error) || L2('No se pudo armar la canción', 'Couldn\'t build the song'), true); return; }
    // the real acoustic guitar for the guide, if it's downloaded
    if (!cl.power) await G.call('useSound', { id: 'shiny-guitar', trackId: r.data.guide });
    s.folder = r.data.folder;
    s.tracks = r.data;
    s.timeline = tl;
    s.coachStep = 0;
    s.coachHidden = false;
    commit();
    G.Game.leave();
    if (G.App && G.App.refresh) await G.App.refresh();
    Coach.open(s);
  }
  async function openInStudio(s) {
    const r = await G.call('loadSong', { path: s.folder });
    if (!r || !r.ok) { G.toast((r && r.error) || L2('No encuentro esa canción en el estudio', 'Can\'t find that song in the studio'), true); return; }
    s.coachHidden = false;
    commit();
    G.Game.leave();
    if (G.App && G.App.refresh) await G.App.refresh();
    Coach.open(s);
  }

  // ------------------------------------------------------------------ the helper in the studio
  const Coach = {
    s: null, node: null, min: false,
    open(s) {
      this.s = s;
      if (!s.timeline) s.timeline = timeline(s);
      this.min = false;
      this.render();
    },
    close() { if (this.s) { this.s.coachHidden = true; commit(); } this.s = null; if (this.node) this.node.remove(); this.node = null; },
    track(key) { const id = this.s && this.s.tracks && this.s.tracks[key]; return G.state && G.state.tracks.find((t) => t.id === id); },
    async arm(key) {
      for (const k of ['guitar', 'voice']) { const t = this.track(k); if (t) await G.call('setTrack', { trackId: t.id, armed: k === key }); }
      const t = this.track(key);
      if (t) { G.sel = { trackId: t.id, clipId: 0 }; await G.call('selectTrack', { id: t.id }); }
      await G.App.refresh();
    },
    async record(key, beat) {
      if (G.tick && G.tick.recording) { await G.call('stop'); return; }
      await this.arm(key);
      await G.call('setPosition', { beat: Math.max(0, beat || 0) });
      G.App.record();
    },
    steps() {
      const s = this.s;
      const gt = this.track('guitar'), vt = this.track('voice'), guide = this.track('guide');
      const hasG = gt && gt.clips && gt.clips.length > 0, hasV = vt && vt.clips && vt.clips.length > 0;
      return [
        { t: L2('Escucha la base', 'Listen to the backing'), done: !!s.heard, body: L2('Dale play (Espacio). Batería, bajo y la guía de acordes ya tocan tu canción. Arriba ves las partes y los acordes.', 'Press play (Space). Drums, bass and the chord guide already play your song. The parts and chords are on top.'),
          actions: [['▶ ' + L2('Escuchar desde el principio', 'Play from the start'), async () => { s.heard = true; commit(); await G.call('setPosition', { beat: 0 }); await G.call('play'); }]] },
        { t: L2('Graba tu guitarra', 'Record your guitar'), done: hasG, body: L2('Vas a escuchar un compás de cuenta y arranca. Sigue los acordes de este cuadro. Si te equivocas, sigue: después puedes grabar solo esa parte encima.', 'You\'ll hear a bar of count-in and off it goes. Follow the chords in this box. If you slip, keep going: you can re-record just that part later.'),
          actions: [['⏺ ' + L2('Grabar toda la canción', 'Record the whole song'), () => this.record('guitar', 0)]].concat(uniqueParts(s.timeline).map((p) => ['⏺ ' + p.label, () => this.record('guitar', p.beat)])) },
        { t: L2('Escúchala sin la guía', 'Listen without the guide'), done: !!(guide && guide.mute), body: L2('Apaga la guía de acordes y escucha tu guitarra con la banda. ¿Hay una parte que quieras repetir? Grábala encima: Galpon guarda las tomas y puedes elegir la mejor.', 'Mute the chord guide and listen to your guitar with the band. A part you want to redo? Record over it: Galpon keeps the takes and you can pick the best one.'),
          actions: [[guide && guide.mute ? L2('Prender la guía', 'Unmute the guide') : L2('Apagar la guía', 'Mute the guide'), async () => { if (guide) { await G.call('setTrack', { trackId: guide.id, mute: !guide.mute }); await G.App.refresh(); this.render(); } }],
            ['▶ ' + L2('Escuchar', 'Play'), async () => { await G.call('setPosition', { beat: 0 }); await G.call('play'); }]] },
        { t: L2('Graba la voz o una melodía', 'Record the voice or a melody'), done: hasV, body: L2('Usa auriculares para que el micrófono no grabe la base. Si todavía no tienes letra, tararea o graba una melodía con la guitarra: ya es tu canción.', 'Use headphones so the mic doesn\'t pick up the backing. No lyrics yet? Hum, or record a melody on the guitar: it\'s already your song.'),
          actions: [['⏺ ' + L2('Grabar la voz', 'Record the voice'), () => this.record('voice', 0)]].concat(uniqueParts(s.timeline).filter((p) => p.kind === 'verse' || p.kind === 'chorus').map((p) => ['⏺ ' + p.label, () => this.record('voice', p.beat)])) },
        { t: L2('Mézclala y compártela', 'Mix it and share it'), done: !!s.exported, body: L2('Ajusta volúmenes en el mezclador (tu guitarra y tu voz arriba de todo) y expórtala como MP3 o WAV.', 'Adjust levels in the mixer (your guitar and voice on top) and export it as MP3 or WAV.'),
          actions: [[L2('Exportar…', 'Export…'), async () => { s.exported = true; commit(); G.App.exportSong(); }]] },
      ];
    },
    render() {
      if (!this.s) return;
      if (!this.node) {
        this.node = el('aside.cp-coach', { 'aria-label': L2('Asistente de tu canción', 'Your song helper') });
        document.body.appendChild(this.node);
      }
      const s = this.s;
      const steps = this.steps();
      const cur = Math.min(steps.length - 1, Math.max(0, steps.findIndex((x) => !x.done) < 0 ? steps.length - 1 : steps.findIndex((x) => !x.done)));
      const open = s.coachStep !== undefined && s.coachStep !== null && s.coachOpen ? s.coachStep : cur;
      this.live = { section: el('b.cp-now-part'), chord: el('div.cp-now-chord'), next: el('div.cp-now-next'), pat: el('div.cp-now-pat'), lyric: el('div.cp-now-lyric') };
      this.node.classList.toggle('min', this.min);
      this.node.replaceChildren(
        el('div.cp-coach-head', null,
          el('b', { text: '✍️ ' + (s.title || L2('Tu canción', 'Your song')) }),
          el('div.spacer'),
          el('button.icon-btn', { title: this.min ? L2('Mostrar', 'Show') : L2('Achicar', 'Minimise'), 'aria-label': this.min ? L2('Mostrar', 'Show') : L2('Achicar', 'Minimise'), onclick: () => { this.min = !this.min; this.render(); } }, this.min ? '▢' : '–'),
          el('button.icon-btn', { title: L2('Cerrar el asistente', 'Close the helper'), 'aria-label': L2('Cerrar', 'Close'), onclick: () => this.close() }, G.icon('close', 13))),
        this.min ? null : el('div.cp-now', null, this.live.section, el('div.cp-now-row', null, this.live.chord, this.live.next), this.live.pat, this.live.lyric),
        this.min ? null : el('ol.cp-coach-steps', null, steps.map((st, i) => el('li' + (st.done ? '.done' : '') + (i === open ? '.open' : ''), null,
          el('button.cp-step-t', { 'aria-expanded': String(i === open), onclick: () => { s.coachStep = i; s.coachOpen = true; commit(); this.render(); } }, el('i', { text: st.done ? '✓' : String(i + 1) }), st.t),
          i === open ? el('div.cp-step-body', null, el('p', { text: st.body }), el('div.cp-step-actions', null, st.actions.map(([t, fn]) => el('button.btn' + (t.startsWith('⏺') ? '.cp-rec' : ''), { onclick: fn }, t)))) : null))));
      this.update(G.tick ? G.tick.beat : 0, true);
    },
    update(beat, force) {
      if (!this.live || this.min || !this.s) return;
      const tl = this.s.timeline;
      const part = tl.find((p) => beat >= p.beat - 1e-6 && beat < p.beat + p.len) || (beat < 0 ? tl[0] : tl[tl.length - 1]);
      if (!part) return;
      const all = tl.flatMap((p) => p.chords);
      let i = all.findIndex((c) => beat >= c.beat - 1e-6 && beat < c.beat + c.len);
      if (i < 0) i = beat < 0 ? 0 : all.length - 1;
      const ch = all[i], nx = all[i + 1];
      const key = part.label + '|' + i;
      if (force || key !== this.lastKey) {
        this.lastKey = key;
        this.live.section.textContent = part.label;
        this.live.chord.replaceChildren(el('small', { text: L2('Ahora', 'Now') }), el('b', { text: label(ch.name) }));
        this.live.next.replaceChildren(el('small', { text: L2('Después', 'Next') }), el('b', { text: nx ? label(nx.name) : '—' }));
        this.live.pat.replaceChildren(patternView(strumOf(ch.strum)));
        const lyr = (this.s.lyrics && this.s.lyrics[part.kind === 'solo' ? '' : part.kind]) || '';
        const stanza = part.kind === 'verse' ? (lyr.split(/\n\s*\n/)[part.n - 1] || '') : lyr;
        this.live.lyric.textContent = stanza.trim();
        this.live.lyric.hidden = !stanza.trim();
      }
      // which eighth of the pattern is sounding
      const slot = Math.floor((beat - ch.beat) * 2 + 1e-6) % 8;
      const spans = this.live.pat.querySelectorAll('span');
      spans.forEach((sp, k) => sp.classList.toggle('now', !!(G.tick && G.tick.playing) && k === slot));
    },
  };
  G.on('tick', (t) => {
    if (!Coach.s && !Coach.checked) return;
    if (Coach.node) Coach.node.hidden = document.body.classList.contains('in-game');
    if (Coach.s) {
      Coach.update(t.beat);
      // the studio changed songs: the helper goes with its own song
      if (G.state && G.state.folder && G.state.folder !== Coach.s.folder) { if (Coach.node) Coach.node.remove(); Coach.node = null; Coach.s = null; }
    }
  });
  // reopening a song made here brings its helper back
  let lastFolder = null, lastVersion = null;
  setInterval(() => {
    if (!G.state) return;
    if (Coach.s && G.state.version !== lastVersion) { lastVersion = G.state.version; Coach.render(); }
    if (G.state.folder === lastFolder) return;
    lastFolder = G.state.folder;
    const s = saved.songs.find((x) => x.folder && x.folder === G.state.folder && !x.coachHidden);
    if (s && (!Coach.s || Coach.s !== s)) Coach.open(s);
  }, 1000);
  C.coach = Coach;
  // for tests
  C._internals = { timeline, chartSeq, guideNotes, bassNotes, hitsOf, chordRoot, chordQuality, CLIMAS, STRUMS, progsFor, MAJOR, MINOR, set song(v) { song = v; }, get song() { return song; } };
})();
