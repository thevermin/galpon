/* Galpon UI — Editor de tablaturas: escribe tus propias canciones (o corrige una que ya tienes)
   nota por nota, escúchalas, y tócalas en el modo Juego. Se guardan como .feedpak. */
(function () {
  'use strict';
  const G = window.G;
  const { el } = G;
  const Tabs = (G.Tabs = { active: false });

  const store = {
    get(k, d) { try { const v = localStorage.getItem('galpon.tabs.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('galpon.tabs.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  const isEn = () => G.lang === 'en';
  const L2 = (es, en) => (isEn() ? en : es);
  const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const OPEN = { guitar: [40, 45, 50, 55, 59, 64], bass: [28, 33, 38, 43] };

  // durations in beats (a beat = a quarter note)
  const DURS = [
    { d: 4, es: 'Redonda', en: 'Whole', sym: '𝅝' },
    { d: 2, es: 'Blanca', en: 'Half', sym: '𝅗𝅥' },
    { d: 1, es: 'Negra', en: 'Quarter', sym: '♩' },
    { d: 0.5, es: 'Corchea', en: 'Eighth', sym: '♪' },
    { d: 0.25, es: 'Semicorchea', en: 'Sixteenth', sym: '𝅘𝅥𝅯' },
    { d: 0.125, es: 'Fusa', en: 'Thirty-second', sym: '𝅘𝅥𝅰' },
  ];
  // techniques: key on the note, keyboard letter, label on the toolbar, what it means
  const TECH = [
    { k: 'h', key: 'h', label: 'h/p', es: 'Ligado (hammer-on / pull-off desde la nota anterior en esa cuerda)', en: 'Legato (hammer-on / pull-off from the previous note on that string)' },
    { k: 'sl', key: 's', label: '/', es: 'Slide hasta la nota siguiente en esa cuerda', en: 'Slide to the next note on that string' },
    { k: 'bn', key: 'b', label: 'b', es: 'Bend: ½ tono, 1 tono, 1½… (vuelve a tocar B para subirlo)', en: 'Bend: ½ step, full, 1½… (press B again for more)' },
    { k: 'v', key: 'v', label: '~', es: 'Vibrato', en: 'Vibrato' },
    { k: 'pm', key: 'p', label: 'P.M.', es: 'Palm mute (apagado con la palma)', en: 'Palm mute' },
    { k: 'x', key: 'x', label: 'x', es: 'Nota muerta (cuerda apagada con la mano izquierda)', en: 'Dead note (string muted by the fretting hand)' },
    { k: 'hm', key: 'n', label: '◇', es: 'Armónico natural', en: 'Natural harmonic' },
    { k: 'tp', key: 't', label: 'T', es: 'Tapping', en: 'Tapping' },
    { k: 'ac', key: 'a', label: '>', es: 'Acento', en: 'Accent' },
  ];
  const SECTION_NAMES = ['Intro', 'Verso', 'Pre-estribillo', 'Estribillo', 'Puente', 'Solo', 'Riff', 'Interludio', 'Final'];
  const SECTION_WIRE = { intro: 'intro', verso: 'verse', 'pre-estribillo': 'prechorus', estribillo: 'chorus', puente: 'bridge', solo: 'solo', riff: 'riff', interludio: 'interlude', final: 'outro' };

  let root = null;
  let doc = null;           // the song being edited (saved inside the pack as galpon_tab.json)
  let ed = null;            // editor state: cursor, selection, history, layout…
  const opts = { zoom: store.get('zoom', 1), metro: store.get('metro', true), guide: true, backing: true };

  // ------------------------------------------------------------------ document
  function newDoc() {
    return {
      version: 1, title: '', artist: '', album: '', year: 0,
      bpm: 120, num: 4, offset: 0, bars: 16,
      beatTimes: null, barStarts: null,       // a song's own beat grid (imported); null = from the tempo
      audio: '',                               // a backing audio file chosen for the song
      sections: [{ b: 0, name: 'Intro' }],
      tracks: [newTrack('guitar', 'Lead')],
    };
  }
  function newTrack(type, name) {
    return { id: name.toLowerCase().replace(/[^a-z0-9]/g, '') || type, name, type, tuning: type === 'bass' ? [0, 0, 0, 0] : [0, 0, 0, 0, 0, 0], capo: 0, notes: [], names: {} };
  }
  const nStrings = (t) => (t.type === 'bass' ? 4 : 6);
  const track = () => doc.tracks[ed.track];
  const bkey = (b) => (Math.round(b * 1000) / 1000).toFixed(3);
  const q48 = (b) => Math.round(b * 48) / 48;
  const near = (a, b) => Math.abs(a - b) < 1e-4;

  // the beat grid: times of every beat, and where the bars start
  let grid = { times: [0, 0.5], bars: [{ start: 0, len: 4 }], total: 4 };
  function rebuildGrid() {
    const bars = [];
    let times;
    if (doc.beatTimes && doc.beatTimes.length > 1) {
      times = doc.beatTimes.slice();
      const starts = (doc.barStarts && doc.barStarts.length ? doc.barStarts : [0]).filter((i) => i < times.length - 1);
      if (starts[0] !== 0) starts.unshift(0);
      for (let i = 0; i < starts.length; i++) bars.push({ start: starts[i], len: (i + 1 < starts.length ? starts[i + 1] : times.length - 1) - starts[i] });
    } else {
      const spb = 60 / doc.bpm;
      const n = doc.bars * doc.num;
      times = Array.from({ length: n + 1 }, (_, i) => doc.offset + i * spb);
      for (let i = 0; i < doc.bars; i++) bars.push({ start: i * doc.num, len: doc.num });
    }
    grid = { times, bars: bars.filter((b) => b.len > 0), total: times.length - 1 };
  }
  function timeOf(b) {
    const T = grid.times, n = T.length;
    if (n < 2) return b * 0.5;
    if (b <= 0) return T[0] + b * (T[1] - T[0]);
    if (b >= n - 1) return T[n - 1] + (b - (n - 1)) * (T[n - 1] - T[n - 2]);
    const i = Math.floor(b);
    return T[i] + (b - i) * (T[i + 1] - T[i]);
  }
  function beatOf(t) {
    const T = grid.times, n = T.length;
    if (n < 2) return t / 0.5;
    if (t <= T[0]) return (t - T[0]) / (T[1] - T[0]);
    if (t >= T[n - 1]) return n - 1 + (t - T[n - 1]) / (T[n - 1] - T[n - 2]);
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    return lo + (t - T[lo]) / (T[hi] - T[lo]);
  }
  function barAt(b) {
    let lo = 0, hi = grid.bars.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (grid.bars[m].start <= b + 1e-6) lo = m; else hi = m - 1; }
    return lo;
  }
  /** Make room: more bars when you write past the end (only songs on a tempo grid grow). */
  function ensureBars(b) {
    if (doc.beatTimes) return;
    const need = Math.ceil((b + 1) / doc.num) + 1;
    if (need > doc.bars) { doc.bars = need; rebuildGrid(); if (ui.scroll) layout(); }
  }

  // ------------------------------------------------------------------ from a song (feedpak) to the document
  function fromGame(d) {
    const out = newDoc();
    const man = d.manifest || {};
    Object.assign(out, { title: man.title || '', artist: man.artist || '', album: man.album || '', year: +man.year || 0, sections: [], tracks: [] });
    const beats = (d.beats || []).slice().sort((x, y) => x.time - y.time);
    rebuildGridFor(out, beats, d.length || +man.duration || 0);
    for (const s of d.sections || []) out.sections.push({ b: q48(beatOf(s.time)), name: sectionLabel(s.name) });
    const arrs = d.arrangements || {};
    for (const id of Object.keys(arrs)) {
      const a = arrs[id];
      const bass = String(a.type || '').toLowerCase() === 'bass' || /bass|bajo/i.test(a.name || id);
      const t = newTrack(bass ? 'bass' : 'guitar', a.name || id);
      t.id = id;
      t.tuning = (a.tuning && a.tuning.length ? a.tuning : [0, 0, 0, 0, 0, 0]).slice(0, bass ? 4 : 6);
      while (t.tuning.length < (bass ? 4 : 6)) t.tuning.push(0);
      t.capo = a.capo || 0;
      const add = (n, time) => {
        const b = q48(beatOf(time));
        const note = { b, s: n.s, f: n.f, d: 0.5 };
        if (n.sus > 0) { note.d = Math.max(1 / 12, q48(beatOf(time + n.sus) - b)); note.su = 1; }
        if (n.ho || n.po) note.h = 1;
        if (n.sl >= 0 && n.sl !== undefined && n.sl !== null) note.sl = 1;
        if (n.slu >= 0 && n.slu !== undefined && n.slu !== null) note.sl = 1;
        if (n.bn > 0) note.bn = n.bn;
        if (n.vb) note.v = 1;
        if (n.pm) note.pm = 1;
        if (n.mt || n.fhm) note.x = 1;
        if (n.hm || n.hp) note.hm = 1;
        if (n.tp) note.tp = 1;
        if (n.ac) note.ac = 1;
        if (n.s >= 0 && n.s < nStrings(t)) t.notes.push(note);
      };
      for (const n of a.notes || []) add(n, n.t);
      for (const c of a.chords || []) {
        const notes = c.notes && c.notes.length ? c.notes : [];
        for (const n of notes) add(n, c.t);
        const tpl = (a.templates || [])[c.id];
        if (tpl && tpl.name) t.names[bkey(q48(beatOf(c.t)))] = String(tpl.name);
      }
      // notes without a sustain last until the next one (shown as their rhythm), at most a beat
      t.notes.sort((x, y) => x.b - y.b || x.s - y.s);
      const onsets = [...new Set(t.notes.map((n) => n.b))];
      for (const n of t.notes) {
        if (n.su) continue;
        const i = onsets.indexOf(n.b);
        const gap = i + 1 < onsets.length ? onsets[i + 1] - n.b : 1;
        n.d = snapDur(Math.min(gap, 0.75));
      }
      out.tracks.push(t);
    }
    if (!out.tracks.length) out.tracks.push(newTrack('guitar', 'Lead'));
    if (!out.sections.length) out.sections.push({ b: 0, name: 'Intro' });
    return out;
  }
  function rebuildGridFor(out, beats, length) {
    if (beats.length > 1) {
      out.beatTimes = beats.map((b) => b.time);
      out.barStarts = beats.map((b, i) => (b.measure !== undefined && b.measure !== null && b.measure >= 0 ? i : -1)).filter((i) => i >= 0);
      // the tempo it starts with, for the settings
      const span = Math.min(8, beats.length - 1);
      out.bpm = Math.round(60 / ((beats[span].time - beats[0].time) / span));
      out.offset = beats[0].time;
    } else {
      out.bars = Math.max(8, Math.ceil(length / (60 / out.bpm * out.num)) + 1);
    }
    const save = doc;
    doc = out;
    rebuildGrid();
    doc = save;
  }
  function sectionLabel(name) {
    const k = String(name || '').toLowerCase().replace(/[^a-z]/g, '');
    const map = { intro: 'Intro', verse: 'Verso', prechorus: 'Pre-estribillo', chorus: 'Estribillo', bridge: 'Puente', solo: 'Solo', riff: 'Riff', interlude: 'Interludio', outro: 'Final', breakdown: 'Puente', hook: 'Estribillo', transition: 'Interludio', noguitar: 'Sin guitarra', silence: 'Silencio' };
    return map[k] || name || 'Parte';
  }
  function snapDur(d) {
    const list = [4, 3, 2, 1.5, 1, 0.75, 2 / 3, 0.5, 0.375, 1 / 3, 0.25, 1 / 6, 0.125];
    let best = list[0];
    for (const x of list) if (Math.abs(x - d) < Math.abs(best - d)) best = x;
    return best;
  }

  // ------------------------------------------------------------------ from the document to the game's format
  function pitchesOf(t) {
    const base = OPEN[t.type === 'bass' ? 'bass' : 'guitar'];
    return base.map((p, i) => p + (t.tuning[i] || 0) + (t.capo || 0));
  }
  const CHORD_KINDS = [
    ['', [0, 4, 7]], ['m', [0, 3, 7]], ['5', [0, 7]], ['7', [0, 4, 7, 10]], ['m7', [0, 3, 7, 10]], ['maj7', [0, 4, 7, 11]],
    ['sus2', [0, 2, 7]], ['sus4', [0, 5, 7]], ['dim', [0, 3, 6]], ['aug', [0, 4, 8]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]],
    ['add9', [0, 2, 4, 7]], ['7sus4', [0, 5, 7, 10]], ['m7b5', [0, 3, 6, 10]], ['9', [0, 2, 4, 7, 10]],
  ];
  /** A chord's name from its notes (the bass note first; other roots give a slash chord). */
  function nameChord(midis) {
    if (midis.length < 2) return '';
    const pcs = [...new Set(midis.map((m) => m % 12))];
    const bass = Math.min(...midis) % 12;
    const tryRoot = (r) => {
      const set = pcs.map((p) => (p - r + 12) % 12).sort((a, b) => a - b);
      for (const [suffix, iv] of CHORD_KINDS) if (set.length === iv.length && set.every((x, i) => x === iv[i])) return NOTE[r] + suffix;
      // a power chord or triad with a doubled note is still that chord
      for (const [suffix, iv] of CHORD_KINDS) if (set.every((x) => iv.includes(x)) && iv.every((x) => set.includes(x))) return NOTE[r] + suffix;
      return '';
    };
    const direct = tryRoot(bass);
    if (direct) return direct;
    for (const r of pcs) { const n = tryRoot(r); if (n) return n + '/' + NOTE[bass]; }
    return '';
  }
  function groupsOf(t) {
    const sorted = t.notes.slice().sort((x, y) => x.b - y.b || x.s - y.s);
    const groups = [];
    for (const n of sorted) {
      const g = groups[groups.length - 1];
      if (g && near(g.b, n.b)) g.notes.push(n); else groups.push({ b: n.b, notes: [n] });
    }
    return groups;
  }
  const r3 = (x) => Math.round(x * 1000) / 1000;
  /** One part as the game reads it (the feedpak arrangement JSON). */
  function toWire(t) {
    const groups = groupsOf(t);
    const pitches = pitchesOf(t);
    const byString = {};
    for (const n of t.notes) (byString[n.s] = byString[n.s] || []).push(n);
    for (const s in byString) byString[s].sort((x, y) => x.b - y.b);
    const prevOn = (n) => { const l = byString[n.s]; const i = l.indexOf(n); return i > 0 ? l[i - 1] : null; };
    const nextOn = (n) => { const l = byString[n.s]; const i = l.indexOf(n); return i >= 0 && i + 1 < l.length ? l[i + 1] : null; };
    const wireNote = (n, withTime) => {
      const t0 = timeOf(n.b), len = timeOf(n.b + n.d) - t0;
      const o = withTime ? { t: r3(t0) } : {};
      o.s = n.s; o.f = n.f;
      if (n.su || n.d >= 1 || n.sl || n.bn || n.v) o.sus = r3(Math.max(0.05, len * 0.95));
      if (n.sl) {
        const nx = nextOn(n);
        if (nx && nx.b - n.b <= 4 && nx.f !== n.f) o.sl = nx.f;
        else o.slu = n.f > 4 ? n.f - 4 : n.f + 3;
      }
      if (n.bn) o.bn = n.bn;
      if (n.h) { const p = prevOn(n); if (p && p.f !== n.f) o[p.f < n.f ? 'ho' : 'po'] = true; else o.ho = true; }
      if (n.hm) o.hm = true;
      if (n.pm) o.pm = true;
      if (n.x) o.mt = true;
      if (n.v) o.vb = true;
      if (n.tp) o.tp = true;
      if (n.ac) o.ac = true;
      return o;
    };
    const notes = [], chords = [], templates = [], handshapes = [], anchors = [];
    const tplIndex = {};
    let anchor = null;
    for (const g of groups) {
      const time = timeOf(g.b);
      // where the hand is: a new anchor when the frets leave the current four
      const frets = g.notes.filter((n) => n.f > 0 && !n.x).map((n) => n.f);
      if (frets.length) {
        const lo = Math.min(...frets), hi = Math.max(...frets);
        if (!anchor || lo < anchor.fret || hi > anchor.fret + anchor.width - 1) {
          anchor = { time: r3(time), fret: lo, width: Math.max(4, hi - lo + 1) };
          if (!anchors.length && anchor.time > 0) anchor.time = 0;
          anchors.push(anchor);
        }
      }
      if (g.notes.length === 1) { notes.push(wireNote(g.notes[0], true)); continue; }
      const fretsAll = Array(6).fill(-1);
      for (const n of g.notes) fretsAll[n.s] = n.f;
      const name = t.names[bkey(g.b)] || nameChord(g.notes.filter((n) => !n.x).map((n) => pitches[n.s] + n.f));
      const key = fretsAll.join(',') + '|' + name;
      if (tplIndex[key] === undefined) { tplIndex[key] = templates.length; templates.push({ name, frets: fretsAll, fingers: Array(6).fill(-1) }); }
      const id = tplIndex[key];
      chords.push({ t: r3(time), id, notes: g.notes.map((n) => wireNote(n, false)) });
      const dur = Math.max(...g.notes.map((n) => n.d));
      handshapes.push({ chord_id: id, start_time: r3(time), end_time: r3(timeOf(g.b + dur)) });
    }
    if (!anchors.length) anchors.push({ time: 0, fret: 1, width: 4 });
    const tl = timeline();
    const out = { name: t.name, tuning: t.tuning.slice(), capo: t.capo || 0, notes, chords, anchors, handshapes, templates, phrases: [], beats: tl.beats, sections: tl.sections };
    out.stats = { events: notes.length + chords.length, notes: notes.length + chords.reduce((s, c) => s + c.notes.length, 0) };
    return out;
  }
  function timeline() {
    const beats = [];
    const startOf = new Map(grid.bars.map((b, i) => [b.start, i + 1]));
    for (let i = 0; i <= lastBeat(); i++) beats.push({ time: r3(timeOf(i)), measure: startOf.has(i) ? startOf.get(i) : -1 });
    const count = {};
    const sections = doc.sections.slice().sort((a, b) => a.b - b.b).map((s) => {
      const wire = SECTION_WIRE[s.name.toLowerCase()] || s.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'riff';
      count[wire] = (count[wire] || 0) + 1;
      return { name: wire, time: r3(timeOf(s.b)), number: count[wire] };
    });
    return { beats, sections };
  }
  /** Where the song ends: the last note (rounded up to its bar), or the grid. */
  function lastBeat() {
    if (doc.beatTimes) return grid.total;
    let end = 0;
    for (const t of doc.tracks) for (const n of t.notes) end = Math.max(end, n.b + n.d);
    const bar = grid.bars[barAt(Math.max(0, end - 1e-6))];
    return Math.max(doc.num, Math.min(grid.total, bar.start + bar.len));
  }
  /** What the synth plays: every part, a chord strummed. */
  function renderList() {
    const guide = [];
    for (const t of doc.tracks) {
      const pitches = pitchesOf(t);
      for (const g of groupsOf(t)) {
        const t0 = timeOf(g.b);
        const d = Math.max(0.12, Math.min(4, timeOf(g.b + Math.max(...g.notes.map((n) => n.d))) - t0));
        const sounding = g.notes.filter((n) => !n.x);
        if (sounding.length) guide.push({ t: t0, p: sounding.map((n) => pitches[n.s] + n.f + (n.hm ? 12 : 0)), d, m: sounding.some((n) => n.pm) });
        else guide.push({ t: t0, p: g.notes.map((n) => pitches[n.s]), d: 0.06, m: true });
      }
    }
    const clicks = [];
    const starts = new Set(grid.bars.map((b) => b.start));
    for (let i = 0; i <= lastBeat(); i++) clicks.push({ t: timeOf(i), a: starts.has(i) });
    return { guide, clicks, length: timeOf(lastBeat()) + 1.5 };
  }

  // ------------------------------------------------------------------ history
  function snapshot() { return JSON.stringify(doc); }
  function commit() {
    ed.undo.push(ed.last);
    if (ed.undo.length > 200) ed.undo.shift();
    ed.redo = [];
    ed.last = snapshot();
    ed.dirty = true;
    ed.rev++;
    updateTitle();
  }
  function undo() {
    if (!ed.undo.length) return;
    ed.redo.push(ed.last);
    ed.last = ed.undo.pop();
    doc = JSON.parse(ed.last);
    afterLoad();
  }
  function redo() {
    if (!ed.redo.length) return;
    ed.undo.push(ed.last);
    ed.last = ed.redo.pop();
    doc = JSON.parse(ed.last);
    afterLoad();
  }
  function afterLoad() {
    ed.track = Math.min(ed.track, doc.tracks.length - 1);
    ed.dirty = true;
    ed.rev++;
    rebuildGrid();
    renderTracks();
    updateTitle();
    layout();
    draw();
  }

  // ------------------------------------------------------------------ editing
  const step = () => ed.dur * (ed.dotted ? 1.5 : 1) * (ed.triplet ? 2 / 3 : 1);
  const notesAt = (b) => track().notes.filter((n) => near(n.b, b));
  const noteAt = (b, s) => track().notes.find((n) => near(n.b, b) && n.s === s);
  /** The note under the cursor, or the one that is still sounding there on that string. */
  function cursorNote() { return noteAt(ed.b, ed.s); }

  function putFret(f) {
    ensureBars(ed.b + step());
    let n = cursorNote();
    if (n) n.f = f;
    else { n = { b: ed.b, s: ed.s, f, d: step() }; track().notes.push(n); }
    commit();
    playNote(n);
    draw();
  }
  function removeAtCursor() {
    if (ed.sel) return removeSelection();
    const n = cursorNote();
    if (!n) { moveBy(-1); return; }
    track().notes.splice(track().notes.indexOf(n), 1);
    commit();
    draw();
  }
  function toggleTech(k) {
    const targets = ed.sel ? selectedNotes() : (cursorNote() ? [cursorNote()] : []);
    if (!targets.length) { G.toast(L2('Pon primero una nota (escribe el traste con los números)', 'Put a note first (type the fret with the number keys)')); return; }
    const on = !targets.every((n) => n[k]);
    for (const n of targets) {
      if (k === 'bn') {
        // ½ → 1 → 1½ → 2 → off
        const seq = [0.5, 1, 1.5, 2];
        const cur = n.bn || 0;
        const i = seq.indexOf(cur);
        if (targets.length > 1) { if (on) n.bn = 1; else delete n.bn; }
        else if (i < 0) n.bn = 0.5; else if (i + 1 < seq.length) n.bn = seq[i + 1]; else delete n.bn;
      } else if (on) n[k] = 1; else delete n[k];
    }
    commit();
    renderToolbar();
    draw();
  }
  function setDuration(d) {
    ed.dur = d;
    store.set('dur', d);
    const targets = ed.sel ? selectedNotes() : notesAt(ed.b);
    if (targets.length) { for (const n of targets) n.d = step(); commit(); }
    renderToolbar();
    draw();
  }
  function setDotted() { ed.dotted = !ed.dotted; setDuration(ed.dur); }
  function setTriplet() { ed.triplet = !ed.triplet; setDuration(ed.dur); }

  function moveBy(dir) {
    // to the next note start or grid step, whichever comes first
    // the note under the cursor sets the step (after a half note, move a half note); a note on the way stops it
    const here = notesAt(ed.b);
    let target = ed.b + dir * (dir > 0 && here.length ? Math.min(...here.map((n) => n.d)) : step());
    const onsets = [...new Set(track().notes.map((n) => n.b))].sort((a, b) => a - b);
    if (dir > 0) { const nx = onsets.find((b) => b > ed.b + 1e-6 && b < target - 1e-6); if (nx !== undefined) target = nx; }
    else {
      const pv = onsets.filter((b) => b < ed.b - 1e-6).pop();
      // going back lands on the previous note if it is right there
      if (pv !== undefined && pv > target - 1e-6) target = pv;
    }
    setCursor(Math.max(0, q48(target)), ed.s);
  }
  function moveBar(dir) {
    const i = barAt(ed.b) + dir;
    if (i < 0) return setCursor(0, ed.s);
    if (i >= grid.bars.length) { ensureBars(grid.total + 1); }
    const bar = grid.bars[Math.min(i, grid.bars.length - 1)];
    setCursor(bar.start, ed.s);
  }
  function setCursor(b, s, extend) {
    ensureBars(b);
    if (extend) {
      if (!ed.selFrom && ed.selFrom !== 0) ed.selFrom = ed.b;
    } else ed.selFrom = null;
    ed.b = Math.max(0, b);
    ed.s = Math.max(0, Math.min(nStrings(track()) - 1, s));
    ed.sel = extend && !near(ed.selFrom, ed.b) ? { a: Math.min(ed.selFrom, ed.b), z: Math.max(ed.selFrom, ed.b) } : null;
    ed.digits = '';
    renderToolbar();
    scrollToCursor();
    draw();
  }
  function selectedNotes() {
    if (!ed.sel) return [];
    return track().notes.filter((n) => n.b >= ed.sel.a - 1e-6 && n.b < ed.sel.z - 1e-6);
  }
  function removeSelection() {
    const del = new Set(selectedNotes());
    if (!del.size) return;
    doc.tracks[ed.track].notes = track().notes.filter((n) => !del.has(n));
    commit();
    draw();
  }
  function copySel(cut) {
    if (!ed.sel) { G.toast(L2('Selecciona con Shift + flechas', 'Select with Shift + arrows')); return; }
    ed.clip = { len: ed.sel.z - ed.sel.a, notes: selectedNotes().map((n) => Object.assign({}, n, { b: n.b - ed.sel.a })) };
    if (cut) removeSelection();
    G.toast(cut ? L2('Cortado', 'Cut') : L2('Copiado', 'Copied'));
  }
  function paste() {
    if (!ed.clip) return;
    const at = ed.b;
    ensureBars(at + ed.clip.len);
    const t = track();
    // what was there is replaced
    t.notes = t.notes.filter((n) => !(n.b >= at - 1e-6 && n.b < at + ed.clip.len - 1e-6));
    for (const n of ed.clip.notes) if (n.s < nStrings(t)) t.notes.push(Object.assign({}, n, { b: q48(at + n.b) }));
    commit();
    setCursor(q48(at + ed.clip.len), ed.s);
  }
  function transpose(dir) {
    const targets = ed.sel ? selectedNotes() : notesAt(ed.b);
    if (!targets.length) return;
    for (const n of targets) n.f = Math.max(0, Math.min(24, n.f + dir));
    commit();
    draw();
  }
  function moveString(dir) {
    // the note goes to the next string keeping its pitch (like Guitar Pro's Alt + arrows)
    const n = cursorNote();
    if (!n) return;
    const p = pitchesOf(track());
    const s2 = n.s + dir;
    if (s2 < 0 || s2 >= nStrings(track()) || noteAt(n.b, s2)) return;
    const f2 = p[n.s] + n.f - p[s2];
    if (f2 < 0 || f2 > 24) return;
    n.s = s2; n.f = f2;
    commit();
    setCursor(ed.b, s2);
  }
  function insertBar(where) {
    if (doc.beatTimes) { G.toast(L2('Esta canción sigue el tempo de su audio: sus compases no se pueden mover', 'This song follows its audio\'s tempo: its bars can\'t move'), true); return; }
    const bar = grid.bars[barAt(ed.b)];
    const at = where === 'after' ? bar.start + bar.len : bar.start;
    const len = doc.num;
    for (const t of doc.tracks) for (const n of t.notes) if (n.b >= at - 1e-6) n.b += len;
    for (const t of doc.tracks) t.names = shiftNames(t.names, at, len);
    for (const s of doc.sections) if (s.b >= at - 1e-6 && s.b > 0) s.b += len;
    doc.bars++;
    rebuildGrid();
    commit();
    setCursor(at, ed.s);
  }
  function deleteBar() {
    if (doc.beatTimes) { G.toast(L2('Esta canción sigue el tempo de su audio: sus compases no se pueden mover', 'This song follows its audio\'s tempo: its bars can\'t move'), true); return; }
    if (doc.bars <= 1) return;
    const bar = grid.bars[barAt(ed.b)];
    const a = bar.start, len = bar.len;
    for (const t of doc.tracks) {
      t.notes = t.notes.filter((n) => !(n.b >= a - 1e-6 && n.b < a + len - 1e-6));
      for (const n of t.notes) if (n.b >= a + len - 1e-6) n.b -= len;
      t.names = shiftNames(t.names, a + len, -len, a);
    }
    doc.sections = doc.sections.filter((s) => !(s.b > a - 1e-6 && s.b < a + len - 1e-6) || s.b === 0).map((s) => (s.b >= a + len - 1e-6 ? Object.assign(s, { b: s.b - len }) : s));
    doc.bars--;
    rebuildGrid();
    commit();
    setCursor(Math.min(a, grid.total - 1), ed.s);
  }
  function shiftNames(names, from, by, dropFrom) {
    const out = {};
    for (const k of Object.keys(names)) {
      const b = +k;
      if (dropFrom !== undefined && b >= dropFrom - 1e-6 && b < from - 1e-6) continue;
      out[bkey(b >= from - 1e-6 ? b + by : b)] = names[k];
    }
    return out;
  }

  // ------------------------------------------------------------------ dialogs
  function chordDialog() {
    const shapes = G.CHORD_SHAPES || {};
    const t = track();
    if (t.type === 'bass') { G.toast(L2('Los acordes son para guitarra', 'Chords are for guitar')); return; }
    G.modal(L2('Poner un acorde', 'Insert a chord'), (body, close) => {
      const custom = el('input.text', { placeholder: L2('Nombre (opcional, p. ej. Am7)', 'Name (optional, e.g. Am7)'), value: t.names[bkey(ed.b)] || '' });
      const put = (name, frets) => {
        ensureBars(ed.b + step());
        t.notes = t.notes.filter((n) => !near(n.b, ed.b));
        frets.forEach((f, s) => { if (f >= 0) t.notes.push({ b: ed.b, s, f, d: step() }); });
        if (name) t.names[bkey(ed.b)] = name; else delete t.names[bkey(ed.b)];
        commit();
        close();
        playGroup(ed.b);
        draw();
      };
      const grid2 = el('div.tb-chords');
      for (const [name, [frets]] of Object.entries(shapes)) {
        const label = name.replace(/ \(.*\)$/, '');
        grid2.append(el('button.tb-chord', { title: frets.map((f) => (f < 0 ? 'x' : f)).join(' '), onclick: () => put(label, frets) },
          el('b', { text: name }), el('small', { text: frets.map((f) => (f < 0 ? 'x' : f)).join(' ') })));
      }
      body.append(
        el('p.note', { text: L2('Elige una forma: reemplaza lo que haya en ese tiempo. También puedes escribir las notas una por una (↑ ↓ para cambiar de cuerda): el nombre del acorde sale solo.', 'Pick a shape: it replaces what is on that beat. You can also type the notes one by one (↑ ↓ to change string): the chord name comes out by itself.') }),
        grid2,
        el('div.row', null, el('span.note', { text: L2('Nombre del acorde en este tiempo:', 'Chord name on this beat:') }), custom,
          el('button.btn', { onclick: () => { const v = custom.value.trim(); if (v) t.names[bkey(ed.b)] = v; else delete t.names[bkey(ed.b)]; commit(); close(); draw(); } }, L2('Cambiar el nombre', 'Rename'))));
    }, { wide: true });
  }
  function sectionDialog() {
    const bar = grid.bars[barAt(ed.b)];
    const existing = doc.sections.find((s) => near(s.b, bar.start));
    G.modal(L2('Parte de la canción', 'Song section'), (body, close) => {
      const input = el('input.text', { value: existing ? existing.name : '', placeholder: L2('Nombre', 'Name') });
      const set = (name) => {
        doc.sections = doc.sections.filter((s) => !near(s.b, bar.start));
        if (name) doc.sections.push({ b: bar.start, name });
        doc.sections.sort((a, b) => a.b - b.b);
        commit(); close(); draw();
      };
      body.append(el('p.note', { text: L2(`Empieza en el compás ${barAt(ed.b) + 1}. En el juego sirve para repetir una parte.`, `Starts at bar ${barAt(ed.b) + 1}. In the game you can loop it.`) }),
        el('div.tb-pills', null, SECTION_NAMES.map((n) => el('button.btn', { onclick: () => set(n) }, n))),
        el('div.row', null, input, el('button.btn.primary', { onclick: () => set(input.value.trim()) }, L2('Poner', 'Set')),
          existing && bar.start > 0 ? el('button.btn', { onclick: () => set('') }, L2('Quitar', 'Remove')) : null));
      setTimeout(() => input.focus(), 30);
    });
  }
  function songDialog() {
    G.modal(L2('Canción', 'Song'), (body, close) => {
      const f = {
        title: el('input.text', { value: doc.title }), artist: el('input.text', { value: doc.artist }),
        album: el('input.text', { value: doc.album }), year: el('input.text', { value: doc.year || '', inputmode: 'numeric' }),
        bpm: el('input.text', { value: doc.bpm, inputmode: 'decimal', disabled: !!doc.beatTimes }),
        num: el('select.sel', { disabled: !!doc.beatTimes }, [2, 3, 4, 5, 6, 7].map((n) => el('option', { value: n, selected: n === doc.num, text: n + '/4' }))),
        offset: el('input.text', { value: doc.offset.toFixed(3), inputmode: 'decimal', disabled: !!doc.beatTimes }),
      };
      const taps = [];
      const tap = el('button.btn', { onclick: () => {
        const now = performance.now();
        if (taps.length && now - taps[taps.length - 1] > 2000) taps.length = 0;
        taps.push(now);
        if (taps.length > 8) taps.shift();
        if (taps.length >= 3) f.bpm.value = Math.round(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)));
      } }, L2('Marcar el tempo', 'Tap tempo'));
      const audioName = el('span.note', { text: doc.audio ? doc.audio.split(/[\\/]/).pop() : (ed.packAudio ? L2('El audio de la canción', 'The song\'s audio') : L2('Sin audio: suena la guitarra de la tablatura', 'No audio: the tab\'s guitar plays')) });
      const row = (label, ...kids) => el('label.tb-field', null, el('span', { text: label }), ...kids);
      body.append(...[
        el('div.tb-form', null,
          row(L2('Título', 'Title'), f.title), row(L2('Artista', 'Artist'), f.artist),
          row(L2('Álbum', 'Album'), f.album), row(L2('Año', 'Year'), f.year)),
        el('h3', { text: L2('Tempo', 'Tempo') }),
        doc.beatTimes ? el('p.note', { text: L2('Esta canción ya trae su propio tempo (sigue a su audio), así que no se cambia acá.', 'This song brings its own tempo (it follows its audio), so it isn\'t changed here.') }) : null,
        el('div.tb-form', null,
          row(L2('Pulsos por minuto', 'Beats per minute'), f.bpm, doc.beatTimes ? null : tap),
          row(L2('Compás', 'Time signature'), f.num),
          row(L2('Primer pulso (segundos)', 'First beat (seconds)'), f.offset)),
        el('p.note', { text: L2('Con audio: pon el tempo de la canción y el segundo exacto del primer pulso; después escucha con el click (botón del metrónomo) y ajusta hasta que coincidan.', 'With audio: set the song\'s tempo and the exact second of the first beat; then listen with the click (metronome button) and nudge until they match.') }),
        el('h3', { text: L2('Audio y tapa', 'Audio and cover') }),
        el('div.row', null, audioName, el('div.spacer'),
          el('button.btn', { onclick: async () => {
            const r = await G.call('choose', { mode: 'open', title: L2('Elige el audio de la canción', 'Pick the song\'s audio'), patterns: '*.ogg;*.wav;*.mp3;*.m4a;*.flac;*.aif;*.aiff' });
            if (r && r.ok) { doc.audio = r.path; audioName.textContent = r.path.split(/[\\/]/).pop(); ed.playRev = -1; commit(); }
          } }, L2('Elegir audio…', 'Choose audio…')),
          doc.audio ? el('button.btn', { onclick: () => { doc.audio = ''; ed.playRev = -1; commit(); audioName.textContent = L2('Sin audio', 'No audio'); } }, L2('Quitar', 'Remove')) : null),
        el('div.row', null, el('span.note', { text: ed.cover ? ed.cover.split(/[\\/]/).pop() : L2('Tapa: la que tenga, o ninguna', 'Cover: whatever it has, or none') }), el('div.spacer'),
          el('button.btn', { onclick: async () => {
            const r = await G.call('choose', { mode: 'open', title: L2('Elige una imagen para la tapa', 'Pick an image for the cover'), patterns: '*.png;*.jpg;*.jpeg' });
            if (r && r.ok) { ed.cover = r.path; ed.dirty = true; updateTitle(); close(); songDialog(); }
          } }, L2('Elegir imagen…', 'Choose image…'))),
        el('div.row.end', null,
          el('button.btn', { onclick: close }, L2('Cancelar', 'Cancel')),
          el('button.btn.primary', { onclick: () => {
            doc.title = f.title.value.trim(); doc.artist = f.artist.value.trim(); doc.album = f.album.value.trim(); doc.year = parseInt(f.year.value, 10) || 0;
            if (!doc.beatTimes) {
              const bpm = parseFloat(String(f.bpm.value).replace(',', '.'));
              if (bpm >= 20 && bpm <= 400) doc.bpm = bpm;
              doc.num = +f.num.value;
              const off = parseFloat(String(f.offset.value).replace(',', '.'));
              if (isFinite(off) && off >= 0) doc.offset = off;
            }
            rebuildGrid(); commit(); close(); layout(); draw();
          } }, L2('Listo', 'Done')))].filter(Boolean));
      setTimeout(() => f.title.focus(), 30);
    }, { wide: true });
  }
  function trackDialog(i) {
    const isNew = i === undefined;
    const t = isNew ? newTrack('guitar', doc.tracks.some((x) => /lead/i.test(x.name)) ? 'Rhythm' : 'Lead') : doc.tracks[i];
    G.modal(isNew ? L2('Nueva parte', 'New part') : L2('Parte', 'Part'), (body, close) => {
      const name = el('input.text', { value: t.name });
      const type = el('select.sel', null, el('option', { value: 'guitar', selected: t.type === 'guitar', text: L2('Guitarra', 'Guitar') }), el('option', { value: 'bass', selected: t.type === 'bass', text: L2('Bajo', 'Bass') }));
      const tuningSel = el('select.sel');
      const fillTunings = () => {
        const bass = type.value === 'bass';
        const cur = G.tuningName(t.tuning, bass);
        tuningSel.replaceChildren(...G.TUNINGS
          .map(([nm, o]) => el('option', { value: JSON.stringify(o), selected: nm === cur, text: nm })), cur === 'Personalizada' ? el('option', { value: JSON.stringify(t.tuning), selected: true, text: L2('Personalizada', 'Custom') }) : null);
      };
      fillTunings();
      type.onchange = () => { if (/^(lead|rhythm|bass|bajo)$/i.test(name.value)) name.value = type.value === 'bass' ? 'Bass' : 'Lead'; fillTunings(); };
      const capo = el('select.sel', null, Array.from({ length: 10 }, (_, k) => el('option', { value: k, selected: k === (t.capo || 0), text: k ? L2('Cejilla en el ' + k, 'Capo on ' + k) : L2('Sin cejilla', 'No capo') })));
      const row = (label, ...kids) => el('label.tb-field', null, el('span', { text: label }), ...kids);
      body.append(
        el('div.tb-form', null, row(L2('Nombre', 'Name'), name), row(L2('Instrumento', 'Instrument'), type), row(L2('Afinación', 'Tuning'), tuningSel), row(L2('Cejilla', 'Capo'), capo)),
        el('p.note', { text: L2('En el juego, Lead / Rhythm / Bass aparecen como guitarra principal, rítmica y bajo.', 'In the game, Lead / Rhythm / Bass show as lead guitar, rhythm guitar and bass.') }),
        el('div.row.end', null,
          !isNew && doc.tracks.length > 1 ? el('button.btn.danger', { onclick: () => {
            G.toast(L2('Parte borrada (Ctrl+Z la recupera)', 'Part deleted (Ctrl+Z brings it back)'));
            doc.tracks.splice(i, 1); ed.track = 0; commit(); close(); renderTracks(); layout(); draw();
          } }, L2('Borrar la parte', 'Delete part')) : null,
          el('div.spacer'),
          el('button.btn', { onclick: close }, L2('Cancelar', 'Cancel')),
          el('button.btn.primary', { onclick: () => {
            const bass = type.value === 'bass';
            t.name = name.value.trim() || (bass ? 'Bass' : 'Lead');
            if (isNew) t.id = t.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'part';
            t.type = bass ? 'bass' : 'guitar';
            const tun = JSON.parse(tuningSel.value || '[0,0,0,0,0,0]');
            t.tuning = tun.slice(0, bass ? 4 : 6);
            while (t.tuning.length < (bass ? 4 : 6)) t.tuning.push(0);
            t.capo = +capo.value;
            t.notes = t.notes.filter((n) => n.s < nStrings(t));
            if (isNew) { doc.tracks.push(t); ed.track = doc.tracks.length - 1; }
            ed.s = Math.min(ed.s, nStrings(t) - 1);
            commit(); close(); renderTracks(); layout(); draw();
          } }, isNew ? L2('Agregar', 'Add') : L2('Listo', 'Done'))));
    });
  }
  function helpDialog() {
    const rows = [
      ['0 … 24', L2('Traste en la cuerda del cursor (dos cifras seguidas: 12)', 'Fret on the cursor\'s string (two digits in a row: 12)')],
      ['← →', L2('Moverse por tiempos · con Alt: de compás en compás', 'Move by beats · with Alt: bar by bar')],
      ['↑ ↓', L2('Cambiar de cuerda · con Alt: mover la nota a otra cuerda (mismo sonido)', 'Change string · with Alt: move the note to another string (same pitch)')],
      ['Shift + ← →', L2('Seleccionar', 'Select')],
      ['+ / −', L2('Duración más larga / más corta', 'Longer / shorter duration')],
      ['.', L2('Con puntillo', 'Dotted')],
      ['Ctrl + ↑ ↓', L2('Subir / bajar un traste (lo seleccionado)', 'Up / down a fret (the selection)')],
      ['H S B V P X N T A', L2('Técnicas: ligado, slide, bend, vibrato, palm mute, muerta, armónico, tapping, acento', 'Techniques: legato, slide, bend, vibrato, palm mute, dead, harmonic, tapping, accent')],
      ['C', L2('Poner un acorde', 'Insert a chord')],
      ['M', L2('Parte de la canción (Intro, Estribillo…)', 'Song section (Intro, Chorus…)')],
      ['Supr / ⌫', L2('Borrar la nota (o lo seleccionado)', 'Delete the note (or the selection)')],
      ['Ctrl + C / X / V', L2('Copiar, cortar, pegar', 'Copy, cut, paste')],
      ['Ctrl + Z / Shift + Z', L2('Deshacer, rehacer', 'Undo, redo')],
      [L2('Espacio', 'Space'), L2('Escuchar desde el cursor / parar', 'Play from the cursor / stop')],
      ['Ctrl + S', L2('Guardar', 'Save')],
    ];
    G.modal(L2('Atajos del editor', 'Editor shortcuts'), (body) => {
      body.append(el('table.tb-keys', null, rows.map(([k, v]) => el('tr', null, el('td', null, el('kbd', { text: k })), el('td', { text: v })))),
        el('p.note', { text: L2('Con el mouse: clic en una cuerda para poner el cursor; doble clic en una nota para cambiar su traste.', 'With the mouse: click a string to place the cursor; double-click a note to change its fret.') }));
    }, { wide: true });
  }

  // ------------------------------------------------------------------ sound
  function playNote(n) {
    if (ed.playing) return;
    const p = pitchesOf(track())[n.s] + n.f;
    G.call('lessonSound', { guide: [{ t: 0, p: [n.x ? pitchesOf(track())[n.s] : p], d: n.x ? 0.08 : 0.6, m: !!(n.pm || n.x) }] });
  }
  function playGroup(b) {
    const g = notesAt(b).filter((n) => !n.x);
    if (!g.length || ed.playing) return;
    const p = pitchesOf(track());
    G.call('lessonSound', { guide: [{ t: 0, p: g.map((n) => p[n.s] + n.f), d: 1.2, m: g.some((n) => n.pm) }] });
  }
  async function togglePlay() {
    if (ed.playing) { await G.call('gamePause'); ed.playing = false; renderToolbar(); draw(); return; }
    if (ed.playRev !== ed.rev || ed.playMetro !== opts.metro) {
      const r = renderList();
      const args = { data: { arrangements: {} }, length: r.length, clicks: r.clicks, guide: r.guide, clickOn: opts.metro, guideOn: opts.guide };
      if (doc.audio) args.backingFile = doc.audio; else if (ed.packAudio) args.backingPack = ed.path;
      const res = await G.call('gameOpenLesson', args);
      if (!res || !res.ok) { G.toast((res && res.error) || L2('No se pudo preparar el audio', 'Couldn\'t prepare the audio'), true); return; }
      ed.opened = true;
      ed.playRev = ed.rev; ed.playMetro = opts.metro;
      ed.hasBacking = (res.data.stems || []).some((s) => s.id === 'full' || (s.id !== 'click' && s.id !== 'guitar'));
      if (ed.hasBacking) G.call('gameStemVolume', { id: 'guitar', gain: 0.55 });
      for (const s of res.data.stems || []) if (s.id !== 'click' && s.id !== 'guitar') G.call('gameStem', { id: s.id, on: opts.backing });
    }
    const from = ed.sel ? ed.sel.a : ed.b;
    ed.playFrom = from;
    await G.call('gameSeek', { time: Math.max(0, timeOf(from) - 0.05) });
    await G.call('gamePlay');
    ed.playing = true;
    ed.pos = timeOf(from);
    ed.posAt = performance.now();
    renderToolbar();
    loop();
  }
  function loop() {
    cancelAnimationFrame(ed.raf);
    const tick = () => {
      if (!ed || !ed.playing) return;
      draw();
      ed.raf = requestAnimationFrame(tick);
    };
    ed.raf = requestAnimationFrame(tick);
  }
  G.on('tick', (t) => {
    if (!Tabs.active || !ed || !t.game) return;
    if (ed.playing && !t.game.playing && performance.now() - ed.posAt > 400) { ed.playing = false; renderToolbar(); draw(); }
    if (t.game.playing) { ed.pos = t.game.pos; ed.posAt = performance.now(); }
  });
  function playheadBeat() {
    if (!ed.playing) return null;
    return beatOf(ed.pos + (performance.now() - ed.posAt) / 1000);
  }
  async function stopSound() {
    if (ed && ed.opened) { ed.playing = false; ed.opened = false; await G.call('gameClose'); }
  }

  // ------------------------------------------------------------------ save
  function saveArgs() {
    const t0 = doc.tracks;
    const length = timeOf(lastBeat());
    const tl = timeline();
    const r = renderList();
    return {
      source: ed.path || '',
      title: doc.title || L2('Sin título', 'Untitled'), artist: doc.artist, album: doc.album, year: doc.year,
      duration: length,
      arrangements: (t0.some((t) => t.notes.length) ? t0.filter((t) => t.notes.length) : t0).map((t) => ({ id: t.id || t.name, name: t.name, type: t.type, tuning: t.tuning, capo: t.capo || 0, json: toWire(t) })),
      timeline: tl,
      tab: doc,
      backingFile: doc.audio || '',
      cover: ed.cover || '',
      render: { guide: r.guide, clicks: r.clicks },
    };
  }
  async function save(quiet) {
    if (!doc.title) {
      const v = await G.prompt(L2('Ponle un nombre a la canción', 'Name the song'), '');
      if (!v || !v.trim()) return null;
      doc.title = v.trim();
      updateTitle();
    }
    if (!doc.tracks.some((t) => t.notes.length)) { G.toast(L2('Escribe al menos una nota antes de guardar', 'Write at least one note before saving'), true); return null; }
    ed.saving = true;
    updateTitle();
    const r = await G.call('tabSave', saveArgs());
    ed.saving = false;
    if (!r || !r.ok) { G.toast((r && r.error) || L2('No se pudo guardar', 'Couldn\'t save'), true); updateTitle(); return null; }
    const copy = r.data.copy && ed.path;
    ed.path = r.data.path;
    ed.editable = true;
    ed.cover = '';
    // after the first save, its audio lives in the pack
    if (doc.audio) { doc.audio = ''; ed.packAudio = true; ed.last = snapshot(); }
    else if (!ed.packAudio) ed.packAudio = false;
    ed.dirty = false;
    updateTitle();
    if (!quiet) G.toast(copy ? L2('Guardada como una canción nueva en tu biblioteca (la original no se toca)', 'Saved as a new song in your library (the original stays as it was)') : L2('Guardada', 'Saved'));
    return r.data.path;
  }
  async function tryInGame() {
    const path = ed.dirty || !ed.path ? await save(true) : ed.path;
    if (!path) return;
    const back = { path, b: ed.b, track: ed.track };
    await stopSound();
    Tabs.active = false;
    const t = track();
    G.Game.openSong({ path, title: doc.title, onClose: () => Tabs.edit(back.path, back) }, t.id);
  }

  // ------------------------------------------------------------------ screens
  Tabs.show = async function (r) {
    root = r || root;
    await leaveEditor();
    Tabs.active = false;
    root.replaceChildren(el('div.g-loading', { text: L2('Buscando canciones…', 'Looking for songs…') }));
    const res = await G.call('gameLibrary');
    const songs = (res && res.ok ? res.data.songs : []).filter((s) => !s.error).sort((a, b) => String(a.title).localeCompare(String(b.title)));
    const head = el('header.g-head', null,
      el('button.g-mode', { title: 'Volver al estudio', onclick: G.Game.leave }, G.icon('back', 16), 'Estudio'),
      el('h1', { text: 'Juego' }),
      G.Game.tabs('editor'),
      el('div.spacer'));
    const list = el('div.tb-songs');
    for (const s of songs) {
      list.append(el('button.tb-song', { onclick: () => Tabs.edit(s.path) },
        el('b', { text: s.title || L2('Sin título', 'Untitled') }), el('small', { text: s.artist || '' }), el('span.tb-song-go', { text: L2('Editar', 'Edit') })));
    }
    root.replaceChildren(el('div.g-lib', null, head,
      el('div.tb-home', null,
        el('section.tb-hero', null,
          el('h2', { text: L2('Escribe tus canciones', 'Write your own songs') }),
          el('p', { text: L2('Una tablatura como en Guitar Pro: escribes los trastes con el teclado, la escuchas, y la tocas en el juego con puntaje. Puedes ponerle el audio de la canción o dejar que suene la guitarra de la tablatura.', 'A tab like in Guitar Pro: type the frets with the keyboard, listen to it, and play it in the game with scoring. You can add the song\'s audio or let the tab\'s own guitar play.') }),
          el('div.row', null, el('button.btn.primary', { onclick: () => Tabs.edit(null) }, G.icon('plus', 15), L2('Nueva canción', 'New song')))),
        songs.length ? el('h3', { text: L2('O corrige una que ya tienes', 'Or fix one you already have') }) : null,
        songs.length ? el('p.note', { text: L2('Las canciones que no hiciste acá se guardan como una copia: la original queda igual.', 'Songs you didn\'t make here are saved as a copy: the original stays as it was.') }) : null,
        list)));
  };

  Tabs.edit = async function (path, at) {
    root = root || G.Game.root();
    Tabs.active = true;
    ed = {
      path: path || '', editable: !path, packAudio: false, track: 0, b: 0, s: 0, sel: null, selFrom: null, digits: '', digitAt: 0,
      dur: store.get('dur', 0.5), dotted: false, triplet: false, undo: [], redo: [], dirty: false, rev: 0, playRev: -1,
      playing: false, pos: 0, posAt: 0, raf: 0, rows: [], clip: null, cover: '', scrollY: 0,
    };
    if (path) {
      root.replaceChildren(el('div.g-loading', { text: L2('Abriendo…', 'Opening…') }));
      const r = await G.call('tabLoad', { path });
      if (!r || !r.ok) { G.toast((r && r.error) || L2('No se pudo abrir', 'Couldn\'t open it'), true); return Tabs.show(); }
      const d = r.data;
      doc = d.tab && d.tab.version ? d.tab : fromGame(d);
      doc.audio = '';
      ed.editable = d.editable;
      ed.packAudio = (d.manifest.stems || []).some((s) => s.id !== 'guide' && s.id !== 'click') || !!d.manifest.original_audio;
    } else doc = newDoc();
    rebuildGrid();
    if (at) { ed.track = Math.min(at.track || 0, doc.tracks.length - 1); ed.b = at.b || 0; }
    ed.last = snapshot();
    buildEditor();
  };

  async function leaveEditor() {
    if (!ed) return;
    await stopSound();
    cancelAnimationFrame(ed.raf);
    ed = null;
  }
  async function closeEditor() {
    if (ed && ed.dirty) {
      const ok = await new Promise((res) => {
        G.modal(L2('¿Guardar los cambios?', 'Save your changes?'), (body, close) => {
          body.append(el('p', { text: L2('Si sales sin guardar, se pierden.', 'If you leave without saving, they\'re lost.') }),
            el('div.row.end', null,
              el('button.btn', { onclick: () => { close(); res('discard'); } }, L2('Salir sin guardar', 'Leave without saving')),
              el('button.btn', { onclick: () => { close(); res(null); } }, L2('Cancelar', 'Cancel')),
              el('button.btn.primary', { onclick: () => { close(); res('save'); } }, L2('Guardar', 'Save'))));
        });
      });
      if (!ok) return;
      if (ok === 'save' && !(await save())) return;
    }
    await Tabs.show();
  }

  // ------------------------------------------------------------------ the editor screen
  const ui = {};
  function buildEditor() {
    ui.title = el('div.tb-title');
    ui.tracks = el('div.seg.tb-tracks', { role: 'group', 'aria-label': L2('Partes', 'Parts') });
    ui.play = el('button.btn.tb-play', { onclick: togglePlay });
    ui.metro = el('button.btn.tb-tog', { title: L2('Click del metrónomo al escuchar', 'Metronome click while listening'), onclick: () => { opts.metro = !opts.metro; store.set('metro', opts.metro); renderToolbar(); if (ed.opened) G.call('gameStem', { id: 'click', on: opts.metro }); } }, G.icon('metronome', 15));
    const head = el('header.g-head.tb-head', null,
      el('button.g-mode', { title: L2('Volver a la lista', 'Back to the list'), onclick: closeEditor }, G.icon('back', 16), L2('Canciones', 'Songs')),
      ui.title,
      el('button.btn', { onclick: songDialog }, G.icon('settings', 15), L2('Canción', 'Song')),
      ui.tracks,
      el('div.spacer'),
      ui.metro, ui.play,
      el('button.btn', { title: L2('Guardar y tocarla en el juego', 'Save and play it in the game'), onclick: tryInGame }, G.icon('game', 15), L2('Tocar en el juego', 'Play in the game')),
      el('button.btn.primary', { onclick: () => save() }, L2('Guardar', 'Save')),
      el('button.icon-btn', { title: L2('Atajos', 'Shortcuts'), 'aria-label': L2('Atajos', 'Shortcuts'), onclick: helpDialog, text: '?' }));
    ui.tools = el('div.tb-tools');
    ui.canvas = el('canvas.tb-canvas');
    ui.spacer = el('div.tb-spacer');
    ui.scroll = el('div.tb-scroll', { tabindex: 0 }, ui.canvas, ui.spacer);
    ui.status = el('div.tb-status');
    ui.scroll.addEventListener('scroll', () => draw());
    ui.scroll.addEventListener('pointerdown', onPointer);
    ui.scroll.addEventListener('dblclick', onDouble);
    root.replaceChildren(el('div.tb-editor', null, head, ui.tools, ui.scroll, ui.status));
    renderTracks();
    updateTitle();
    renderToolbar();
    layout();
    scrollToCursor();
    draw();
    ui.scroll.focus();
    if (!store.get('seenHelp', false)) { store.set('seenHelp', true); helpDialog(); }
  }
  function updateTitle() {
    if (!ui.title || !ed) return;
    ui.title.replaceChildren(el('b', { text: doc.title || L2('Canción nueva', 'New song') }),
      el('small', { text: (doc.artist ? doc.artist + ' · ' : '') + (ed.saving ? L2('guardando…', 'saving…') : ed.dirty ? L2('sin guardar', 'not saved') : ed.path ? L2('guardada', 'saved') : '') }));
  }
  function renderTracks() {
    ui.tracks.replaceChildren(...doc.tracks.map((t, i) => el('button' + (i === ed.track ? '.on' : ''), {
      'aria-pressed': String(i === ed.track),
      onclick: () => { if (i === ed.track) trackDialog(i); else { ed.track = i; ed.s = Math.min(ed.s, nStrings(t) - 1); renderTracks(); layout(); draw(); } },
      title: i === ed.track ? L2('Clic otra vez: afinación, cejilla, nombre', 'Click again: tuning, capo, name') : '',
    }, t.name)), el('button', { title: L2('Agregar una parte (otra guitarra, bajo)', 'Add a part (another guitar, bass)'), 'aria-label': L2('Agregar parte', 'Add part'), onclick: () => trackDialog() }, '+'));
  }
  function renderToolbar() {
    if (!ui.tools || !ed) return;
    ui.play.replaceChildren(G.icon(ed.playing ? 'stop' : 'play', 15), ed.playing ? L2('Parar', 'Stop') : L2('Escuchar', 'Listen'));
    ui.metro.classList.toggle('on', opts.metro);
    const n = cursorNote();
    const here = ed.sel ? selectedNotes() : notesAt(ed.b);
    const curD = here.length ? here[0].d : step();
    const durBtns = DURS.map((x) => el('button.tb-dur' + (near(ed.dur, x.d) ? '.on' : ''), { title: L2(x.es, x.en) + ' (+ / −)', onclick: () => setDuration(x.d) }, x.sym));
    const techBtns = TECH.map((x) => {
      const on = ed.sel ? selectedNotes().length && selectedNotes().every((m) => m[x.k]) : n && n[x.k];
      return el('button.tb-tech' + (on ? '.on' : ''), { title: L2(x.es, x.en) + ' (' + x.key.toUpperCase() + ')', onclick: () => toggleTech(x.k) },
        x.k === 'bn' && n && n.bn ? 'b' + bendLabel(n.bn) : x.label);
    });
    ui.tools.replaceChildren(
      el('div.seg.tb-durs', { role: 'group', 'aria-label': L2('Duración', 'Duration') }, durBtns,
        el('button.tb-dur' + (ed.dotted ? '.on' : ''), { title: L2('Con puntillo (.)', 'Dotted (.)'), onclick: setDotted }, '•'),
        el('button.tb-dur' + (ed.triplet ? '.on' : ''), { title: L2('Tresillo', 'Triplet'), onclick: setTriplet }, '3')),
      el('div.seg.tb-techs', { role: 'group', 'aria-label': L2('Técnicas', 'Techniques') }, techBtns),
      el('button.btn', { title: L2('Poner un acorde (C)', 'Insert a chord (C)'), onclick: chordDialog }, L2('Acorde', 'Chord')),
      el('button.btn', { title: L2('Marcar una parte: Intro, Estribillo… (M)', 'Mark a section: Intro, Chorus… (M)'), onclick: sectionDialog }, L2('Parte', 'Section')),
      el('button.btn', { title: L2('Insertar un compás antes del cursor', 'Insert a bar before the cursor'), onclick: () => insertBar('before') }, L2('+ Compás', '+ Bar')),
      el('button.btn', { title: L2('Borrar el compás del cursor', 'Delete the cursor\'s bar'), onclick: deleteBar }, L2('− Compás', '− Bar')),
      el('div.spacer'),
      el('button.icon-btn', { title: L2('Deshacer (Ctrl+Z)', 'Undo (Ctrl+Z)'), 'aria-label': L2('Deshacer', 'Undo'), disabled: !ed.undo.length, onclick: undo }, G.icon('undo', 15)),
      el('div.seg', { role: 'group', 'aria-label': 'Zoom' },
        el('button', { onclick: () => setZoom(opts.zoom - 0.15), 'aria-label': L2('Alejar', 'Zoom out') }, '−'),
        el('button', { onclick: () => setZoom(opts.zoom + 0.15), 'aria-label': L2('Acercar', 'Zoom in') }, '+')));
    const bar = barAt(ed.b);
    const inBar = ed.b - grid.bars[bar].start;
    const durName = (DURS.find((x) => near(x.d, curD)) || DURS.find((x) => near(x.d * 1.5, curD)) || {});
    ui.status.replaceChildren(...[
      el('span', { text: L2(`Compás ${bar + 1} · tiempo ${fmtBeat(inBar + 1)}`, `Bar ${bar + 1} · beat ${fmtBeat(inBar + 1)}`) }),
      el('span', { text: L2('Cuerda ', 'String ') + (nStrings(track()) - ed.s) + ' (' + NOTE[pitchesOf(track())[ed.s] % 12] + ')' }),
      n ? el('span', { text: L2('Nota: ', 'Note: ') + NOTE[(pitchesOf(track())[n.s] + n.f) % 12] + ' · ' + L2((durName.es || '') + (near(durName.d * 1.5, curD) ? ' con puntillo' : ''), (durName.en || '') + (near(durName.d * 1.5, curD) ? ' dotted' : '')) }) : null,
      ed.sel ? el('span', { text: L2(`${selectedNotes().length} notas seleccionadas`, `${selectedNotes().length} notes selected`) }) : null,
      el('span.tb-hint', { text: L2('Números: traste · ← → ↑ ↓: moverse · Espacio: escuchar · ?: atajos', 'Numbers: fret · ← → ↑ ↓: move · Space: listen · ?: shortcuts') })].filter(Boolean));
  }
  const fmtBeat = (x) => (Math.abs(x - Math.round(x)) < 1e-6 ? String(Math.round(x)) : x.toFixed(2).replace(/0$/, ''));
  const bendLabel = (bn) => ({ 0.5: '½', 1: '1', 1.5: '1½', 2: '2' }[bn] || String(bn));
  function setZoom(z) { opts.zoom = Math.max(0.6, Math.min(2.2, z)); store.set('zoom', opts.zoom); layout(); scrollToCursor(); draw(); }

  // ------------------------------------------------------------------ layout & drawing
  const M = () => {
    const z = opts.zoom;
    const n = nStrings(track());
    return { z, line: 14 * z, top: 56 * z, bottom: 30 * z, gap: 16 * z, beatW: 58 * z, pad: 12 * z, left: 34 * z, n, staff: (n - 1) * 14 * z };
  };
  function layout() {
    if (!ui.scroll || !ed) return;
    const m = M();
    const W = ui.scroll.clientWidth - 24;
    const rows = [];
    let row = { bars: [], w: 0 };
    grid.bars.forEach((bar, i) => {
      const w = bar.len * m.beatW + m.pad;
      if (row.bars.length && m.left + row.w + w > W) { rows.push(row); row = { bars: [], w: 0 }; }
      row.bars.push({ i, x: row.w, w });
      row.w += w;
    });
    if (row.bars.length) rows.push(row);
    const rowH = m.top + m.staff + m.bottom + m.gap;
    rows.forEach((r, k) => { r.y = 16 + k * rowH; });
    ed.rows = rows;
    ed.rowH = rowH;
    ui.spacer.style.height = (16 + rows.length * rowH + 60) + 'px';
  }
  function posOf(b) {
    const bi = barAt(b);
    for (const r of ed.rows) {
      const hit = r.bars.find((x) => x.i === bi);
      if (hit) {
        const m = M();
        const bar = grid.bars[bi];
        return { x: 12 + m.left + hit.x + m.pad + (b - bar.start) * m.beatW, y: r.y, row: r };
      }
    }
    return null;
  }
  const lineY = (m, rowY, s) => rowY + m.top + (m.n - 1 - s) * m.line;
  function scrollToCursor() {
    if (!ui.scroll || !ed) return;
    const p = posOf(ed.b);
    if (!p) return;
    const top = ui.scroll.scrollTop, h = ui.scroll.clientHeight;
    if (p.y < top + 10) ui.scroll.scrollTop = Math.max(0, p.y - 20);
    else if (p.y + ed.rowH > top + h - 10) ui.scroll.scrollTop = p.y + ed.rowH - h + 20;
  }
  function hit(e) {
    const rect = ui.scroll.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top + ui.scroll.scrollTop;
    const m = M();
    const r = ed.rows.find((row) => y >= row.y && y < row.y + ed.rowH);
    if (!r) return null;
    const bx = x - 12 - m.left;
    const bb = r.bars.find((b) => bx >= b.x && bx < b.x + b.w) || (bx < 0 ? r.bars[0] : r.bars[r.bars.length - 1]);
    const bar = grid.bars[bb.i];
    const st = step();
    let rel = (bx - bb.x - m.pad + m.beatW * st * 0.5) / m.beatW;
    rel = Math.max(0, Math.min(bar.len - st, Math.floor(rel / st) * st));
    // a note near the click wins over the grid
    const b = q48(bar.start + rel);
    const s = Math.max(0, Math.min(m.n - 1, Math.round((m.n - 1) - (y - r.y - m.top) / m.line)));
    const exact = track().notes.find((n) => n.s === s && n.b >= bar.start && n.b < bar.start + bar.len && Math.abs((n.b - bar.start) * m.beatW + m.pad + bb.x - bx) < 9 * m.z);
    return { b: exact ? exact.b : b, s };
  }
  function onPointer(e) {
    if (e.button !== 0) return;
    const h = hit(e);
    if (!h) return;
    ui.scroll.focus();
    setCursor(h.b, h.s, e.shiftKey);
  }
  async function onDouble(e) {
    const h = hit(e);
    if (!h) return;
    const n = noteAt(h.b, h.s);
    const v = await G.prompt(L2('Traste', 'Fret'), n ? String(n.f) : '');
    if (v === null || v === undefined) return;
    const f = parseInt(v, 10);
    setCursor(h.b, h.s);
    if (isFinite(f) && f >= 0 && f <= 24) putFret(f); else if (String(v).trim().toLowerCase() === 'x') { putFret(0); toggleTech('x'); }
  }

  function draw() {
    if (!ui.canvas || !ed || !ui.scroll.isConnected) return;
    const cv = ui.canvas, dpr = window.devicePixelRatio || 1;
    const W = ui.scroll.clientWidth, H = ui.scroll.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const top = ui.scroll.scrollTop;
    cv.style.transform = `translateY(${top}px)`;
    ctx.translate(0, -top);
    const m = M();
    const t = track();
    const css = getComputedStyle(document.documentElement);
    const C = { bg: '#151517', line: '#55555c', bar: '#8a8a92', text: '#f2f2f3', dim: '#9a9aa2', accent: css.getPropertyValue('--accent').trim() || '#e6a84a', sel: 'rgba(230,168,74,0.16)', cursor: 'rgba(96,165,250,0.22)', cursorLine: '#60a5fa', tech: '#f7d9a3' };
    const pitches = pitchesOf(t);
    const sectionsAt = new Map(doc.sections.map((s) => [bkey(s.b), s.name]));
    const groups = groupsOf(t);
    const byString = {};
    for (const n of t.notes) (byString[n.s] = byString[n.s] || []).push(n);
    for (const s in byString) byString[s].sort((a, b) => a.b - b.b);
    const fontPx = Math.round(12 * m.z);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const play = playheadBeat();

    for (const r of ed.rows) {
      if (r.y + ed.rowH < top || r.y > top + H) continue;
      const x0 = 12 + m.left, x1 = x0 + r.w;
      // tuning letters
      ctx.font = `600 ${Math.round(10 * m.z)}px system-ui, sans-serif`;
      ctx.fillStyle = C.dim;
      for (let s = 0; s < m.n; s++) ctx.fillText(NOTE[pitches[s] % 12].replace('#', '♯'), 12 + m.left / 2, lineY(m, r.y, s));
      // selection and cursor
      if (ed.sel) {
        const a = Math.max(ed.sel.a, grid.bars[r.bars[0].i].start), z = Math.min(ed.sel.z, grid.bars[r.bars[r.bars.length - 1].i].start + grid.bars[r.bars[r.bars.length - 1].i].len);
        if (z > a) {
          const pa = posOf(a), pz = posOf(z - 1e-6);
          if (pa && pz && pa.row === r) { ctx.fillStyle = C.sel; ctx.fillRect(pa.x - 6 * m.z, r.y + m.top - 10 * m.z, pz.x - pa.x + 6 * m.z, m.staff + 20 * m.z); }
        }
      }
      const pc = posOf(ed.b);
      if (pc && pc.row === r) {
        const w = Math.max(10 * m.z, step() * m.beatW);
        ctx.fillStyle = C.cursor;
        ctx.fillRect(pc.x - 7 * m.z, r.y + m.top - 8 * m.z, w, m.staff + 16 * m.z);
        ctx.strokeStyle = C.cursorLine;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pc.x - 8 * m.z, lineY(m, r.y, ed.s) - 7.5 * m.z, 16 * m.z, 15 * m.z);
      }
      // strings
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      for (let s = 0; s < m.n; s++) { const y = Math.round(lineY(m, r.y, s)) + 0.5; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
      // bars: lines, numbers, sections, beat ticks
      for (const bb of r.bars) {
        const bar = grid.bars[bb.i];
        const bx = Math.round(x0 + bb.x) + 0.5;
        ctx.strokeStyle = C.bar;
        ctx.beginPath(); ctx.moveTo(bx, lineY(m, r.y, m.n - 1)); ctx.lineTo(bx, lineY(m, r.y, 0)); ctx.stroke();
        ctx.fillStyle = C.dim;
        ctx.font = `${Math.round(9.5 * m.z)}px system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(String(bb.i + 1), bx + 3, r.y + m.top - 12 * m.z);
        const sec = sectionsAt.get(bkey(bar.start));
        if (sec) {
          ctx.font = `700 ${Math.round(11 * m.z)}px system-ui, sans-serif`;
          ctx.fillStyle = C.accent;
          ctx.fillText(isEn() ? sectionEn(sec) : sec, bx + 3, r.y + 9 * m.z);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#3a3a40';
        for (let k = 0; k < bar.len; k++) { const xk = x0 + bb.x + m.pad + k * m.beatW; ctx.fillRect(xk - 1, lineY(m, r.y, 0) + 5 * m.z, 2, 2); }
      }
      ctx.strokeStyle = C.bar;
      ctx.beginPath(); ctx.moveTo(Math.round(x1) + 0.5, lineY(m, r.y, m.n - 1)); ctx.lineTo(Math.round(x1) + 0.5, lineY(m, r.y, 0)); ctx.stroke();

      // notes of this row
      const rowStart = grid.bars[r.bars[0].i].start;
      const last = grid.bars[r.bars[r.bars.length - 1].i];
      const rowEnd = last.start + last.len;
      const aboveY = r.y + m.top - 36 * m.z;
      for (const g of groups) {
        if (g.b < rowStart - 1e-6 || g.b >= rowEnd - 1e-6) continue;
        const p = posOf(g.b);
        if (!p) continue;
        // chord name
        if (g.notes.length > 1) {
          const nm = t.names[bkey(g.b)] || nameChord(g.notes.filter((n) => !n.x).map((n) => pitches[n.s] + n.f));
          if (nm) { ctx.font = `700 ${Math.round(11 * m.z)}px system-ui, sans-serif`; ctx.fillStyle = C.tech; ctx.fillText(nm, p.x, aboveY); }
        }
        let marks = [];
        for (const n of g.notes) {
          const y = lineY(m, r.y, n.s);
          const label = n.x ? 'x' : n.hm ? '<' + n.f + '>' : String(n.f);
          ctx.font = `600 ${fontPx}px ui-monospace, Menlo, monospace`;
          const tw = ctx.measureText(label).width + 4 * m.z;
          // sustain: a soft line while it rings
          if (n.d >= 1 || n.su) {
            const pe = posOf(Math.min(n.b + n.d, rowEnd) - 1e-6);
            if (pe && pe.row === r && pe.x - 6 * m.z > p.x + tw / 2) { ctx.strokeStyle = 'rgba(230,168,74,0.45)'; ctx.lineWidth = 2 * m.z; ctx.beginPath(); ctx.moveTo(p.x + tw / 2, y); ctx.lineTo(pe.x - 6 * m.z, y); ctx.stroke(); }
          }
          ctx.fillStyle = C.bg;
          ctx.fillRect(p.x - tw / 2, y - 7 * m.z, tw, 14 * m.z);
          ctx.fillStyle = C.text;
          ctx.fillText(label, p.x, y + 0.5);
          // to the next note on the string: legato arcs and slides
          const list = byString[n.s];
          const nx = list[list.indexOf(n) + 1];
          if (nx && nx.h && nx.b - n.b <= 2) {
            const pn = posOf(nx.b);
            if (pn && pn.row === r) {
              ctx.strokeStyle = C.tech; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.moveTo(p.x + 2, y - 8 * m.z); ctx.quadraticCurveTo((p.x + pn.x) / 2, y - 17 * m.z, pn.x - 2, y - 8 * m.z); ctx.stroke();
              ctx.fillStyle = C.tech; ctx.font = `${Math.round(9 * m.z)}px system-ui, sans-serif`;
              ctx.fillText(nx.f >= n.f ? 'h' : 'p', (p.x + pn.x) / 2, y - 18 * m.z);
            }
          }
          if (n.sl) {
            const pn = nx && nx.b - n.b <= 4 ? posOf(nx.b) : null;
            const up = nx ? nx.f > n.f : n.f <= 4;
            const xa = p.x + tw / 2 + 1, xb = pn && pn.row === r ? pn.x - 8 * m.z : p.x + tw / 2 + 14 * m.z;
            ctx.strokeStyle = C.tech; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(xa, y + (up ? 4 : -4) * m.z); ctx.lineTo(xb, y + (up ? -4 : 4) * m.z); ctx.stroke();
          }
          if (n.bn) {
            const bx = p.x + tw / 2 + 2;
            ctx.strokeStyle = C.tech; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(bx, y); ctx.quadraticCurveTo(bx + 10 * m.z, y, bx + 10 * m.z, y - 12 * m.z); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(bx + 7 * m.z, y - 9 * m.z); ctx.lineTo(bx + 10 * m.z, y - 13 * m.z); ctx.lineTo(bx + 13 * m.z, y - 9 * m.z); ctx.stroke();
            ctx.fillStyle = C.tech; ctx.font = `700 ${Math.round(9 * m.z)}px system-ui, sans-serif`;
            ctx.fillText(bendLabel(n.bn), bx + 10 * m.z, y - 18 * m.z);
          }
          if (n.v) marks.push('~');
          if (n.pm) marks.push('P.M.');
          if (n.tp) marks.push('T');
          if (n.ac) marks.push('>');
        }
        marks = [...new Set(marks)];
        if (marks.length) {
          ctx.fillStyle = C.tech; ctx.font = `600 ${Math.round(9.5 * m.z)}px system-ui, sans-serif`;
          ctx.fillText(marks.join(' '), p.x, r.y + m.top - 24 * m.z);
        }
        // rhythm under the staff
        const d = Math.min(...g.notes.map((n) => n.d));
        drawRhythm(ctx, m, p.x, lineY(m, r.y, 0) + 10 * m.z, d, C);
      }
      // playhead
      if (play !== null && play >= rowStart && play < rowEnd) {
        const pp = posOf(play);
        if (pp && pp.row === r) {
          ctx.strokeStyle = C.accent; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(pp.x, r.y + m.top - 12 * m.z); ctx.lineTo(pp.x, lineY(m, r.y, 0) + 12 * m.z); ctx.stroke();
          if (ed.playing && (pp.y < top || pp.y + ed.rowH > top + H)) ui.scroll.scrollTop = Math.max(0, pp.y - 30);
        }
      }
    }
  }
  function drawRhythm(ctx, m, x, y, d, C) {
    const dotted = [3, 1.5, 0.75, 0.375].some((v) => near(v, d));
    const triplet = [2 / 3, 1 / 3, 1 / 6].some((v) => near(v, d));
    const base = dotted ? d / 1.5 : triplet ? d * 1.5 : d;
    const len = 14 * m.z;
    ctx.strokeStyle = C.dim;
    ctx.fillStyle = C.dim;
    ctx.lineWidth = 1.2;
    if (base < 4 - 1e-6) {
      ctx.beginPath(); ctx.moveTo(x, y + (base >= 2 - 1e-6 ? len / 2 : 0)); ctx.lineTo(x, y + len); ctx.stroke();
    }
    const flags = base < 1 - 1e-6 ? Math.round(Math.log2(1 / base)) : 0;
    for (let k = 0; k < flags; k++) {
      const fy = y + len - k * 4 * m.z;
      ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x + 6 * m.z, fy - 3 * m.z); ctx.stroke();
    }
    if (dotted) { ctx.beginPath(); ctx.arc(x + 5 * m.z, y + len - 2 * m.z, 1.6 * m.z, 0, Math.PI * 2); ctx.fill(); }
    if (triplet) { ctx.font = `${Math.round(8 * m.z)}px system-ui, sans-serif`; ctx.fillText('3', x, y + len + 7 * m.z); }
  }
  function sectionEn(s) {
    const map = { Verso: 'Verse', 'Pre-estribillo': 'Pre-chorus', Estribillo: 'Chorus', Puente: 'Bridge', Interludio: 'Interlude', Final: 'Outro', 'Sin guitarra': 'No guitar', Silencio: 'Silence', Parte: 'Section' };
    return map[s] || s;
  }

  // ------------------------------------------------------------------ keys
  Tabs.onKey = function (e) {
    if (!ed || !doc || !ui.scroll || !ui.scroll.isConnected) return false;
    if (e.target.closest('input, select, textarea') && e.key !== 'Escape') return true;
    const cmd = e.metaKey || e.ctrlKey;
    const k = e.key;
    const lower = k.length === 1 ? k.toLowerCase() : k;
    const handled = () => { e.preventDefault(); return true; };
    if (cmd && lower === 'z') { if (e.shiftKey) redo(); else undo(); return handled(); }
    if (cmd && lower === 'y') { redo(); return handled(); }
    if (cmd && lower === 's') { save(); return handled(); }
    if (cmd && lower === 'c') { copySel(false); return handled(); }
    if (cmd && lower === 'x') { copySel(true); return handled(); }
    if (cmd && lower === 'v') { paste(); return handled(); }
    if (cmd && lower === 'a') { ed.selFrom = 0; ed.sel = { a: 0, z: grid.total }; renderToolbar(); draw(); return handled(); }
    if (k === ' ' || e.code === 'Space') { if (document.activeElement && document.activeElement !== ui.scroll) document.activeElement.blur(); if (!e.repeat) togglePlay(); return handled(); }
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      const dir = k === 'ArrowRight' ? 1 : -1;
      if (e.altKey) moveBar(dir);
      else if (e.shiftKey) { const s = step(); setCursor(Math.max(0, q48(ed.b + dir * s)), ed.s, true); }
      else moveBy(dir);
      return handled();
    }
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      const dir = k === 'ArrowUp' ? 1 : -1;
      if (cmd) transpose(dir);
      else if (e.altKey) moveString(dir);
      else setCursor(ed.b, ed.s + dir, false);
      return handled();
    }
    if (k === 'Home') { setCursor(grid.bars[barAt(ed.b)].start, ed.s); return handled(); }
    if (k === 'End') { const bar = grid.bars[barAt(ed.b)]; setCursor(bar.start + bar.len - step(), ed.s); return handled(); }
    if (k === 'Escape') { if (ed.sel) { ed.sel = null; ed.selFrom = null; draw(); renderToolbar(); } else if (ed.playing) togglePlay(); return handled(); }
    if (k === 'Backspace' || k === 'Delete') { removeAtCursor(); return handled(); }
    if (cmd || e.altKey) return false;
    if (/^[0-9]$/.test(k)) {
      const now = performance.now();
      // two digits in a row make one fret (1 then 2 = 12), like Guitar Pro
      if (ed.digits && now - ed.digitAt < 900 && +(ed.digits + k) <= 24) { putFret(+(ed.digits + k)); ed.digits = ''; }
      else { putFret(+k); ed.digits = (k === '1' || k === '2') ? k : ''; ed.digitAt = now; }
      return handled();
    }
    if (k === '+' || k === '=') { const i = DURS.findIndex((x) => near(x.d, ed.dur)); if (i > 0) setDuration(DURS[i - 1].d); return handled(); }
    if (k === '-' || k === '_') { const i = DURS.findIndex((x) => near(x.d, ed.dur)); if (i >= 0 && i < DURS.length - 1) setDuration(DURS[i + 1].d); return handled(); }
    if (k === '.') { setDotted(); return handled(); }
    if (lower === 'c') { chordDialog(); return handled(); }
    if (lower === 'm') { sectionDialog(); return handled(); }
    if (k === '?') { helpDialog(); return handled(); }
    const tech = TECH.find((x) => x.key === lower);
    if (tech) { toggleTech(tech.k); return handled(); }
    return false;
  };

  window.addEventListener('resize', () => { if (Tabs.active && ed && ui.scroll && ui.scroll.isConnected) { layout(); draw(); } });
  Tabs.leave = leaveEditor;
  // for tests
  Tabs._internals = { toWire, fromGame, nameChord, timeOf, beatOf, get doc() { return doc; }, set doc(v) { doc = v; rebuildGrid(); } };
})();
