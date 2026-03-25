// Web Audio API sound engine — zero external files, pure synthesis
// AudioContext initializes on first call (satisfies browser autoplay policy)

const getCtx = (): AudioContext => {
  if (typeof window === "undefined") return null as unknown as AudioContext;
  if (!(window as Window & { __phantomAudioCtx?: AudioContext }).__phantomAudioCtx) {
    (window as Window & { __phantomAudioCtx?: AudioContext }).__phantomAudioCtx =
      new (window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext!)();
  }
  return (window as Window & { __phantomAudioCtx?: AudioContext }).__phantomAudioCtx!;
};

const isMuted = (): boolean => {
  try {
    return localStorage.getItem("phantom-mute") === "true";
  } catch {
    return false;
  }
};

// ── CRT BOOT SEQUENCE ──────────────────────────────────────────────────────
export function playCRTBoot() {
  if (isMuted()) return;
  const ctx = getCtx();
  const t = ctx.currentTime;

  // 1. Power-on thud at t=0
  const thud = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thud.type = "sine";
  thud.frequency.setValueAtTime(60, t);
  thud.frequency.exponentialRampToValueAtTime(20, t + 0.3);
  thudGain.gain.setValueAtTime(0.3, t);
  thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  thud.connect(thudGain);
  thudGain.connect(ctx.destination);
  thud.start(t);
  thud.stop(t + 0.35);

  // 2. Static crackle burst at t=0.1
  const bufferSize = Math.floor(ctx.sampleRate * 0.4);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2) * 0.3;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.value = 4000;
  noiseFilter.Q.value = 0.5;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.4, t + 0.1);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(t + 0.1);

  // 3. Ascending BIOS tones at t=0.5
  const tones = [165, 220, 330, 440, 660];
  tones.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t + 0.5 + i * 0.1);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.52 + i * 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65 + i * 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t + 0.5 + i * 0.1);
    osc.stop(t + 0.7 + i * 0.1);
  });

  // 4. CRT phosphor whine at t=0.3, fades after 2s
  const hum = ctx.createOscillator();
  const humGain = ctx.createGain();
  hum.type = "sine";
  hum.frequency.value = 15734;
  humGain.gain.setValueAtTime(0, t + 0.3);
  humGain.gain.linearRampToValueAtTime(0.018, t + 0.8);
  humGain.gain.linearRampToValueAtTime(0.018, t + 2.5);
  humGain.gain.exponentialRampToValueAtTime(0.001, t + 3.5);
  hum.connect(humGain);
  humGain.connect(ctx.destination);
  hum.start(t + 0.3);
  hum.stop(t + 3.6);
}

// Stub — playCRTBoot now handles the hum inline
export function startPhosphorHum(): () => void {
  return () => {};
}

// ── BACKSTORY AMBIENT PAD ──────────────────────────────────────────────────
export function startBackstoryAmbient(): () => void {
  if (isMuted()) return () => {};
  const ctx = getCtx();
  ctx.resume();

  // ─── MUSIC THEORY FOUNDATION ───────────────────────────────
  // Key: E minor — dark, tense, cinematic
  // Tempo: 58 BPM → one beat = ~1.034s
  // Time signature: 4/4
  // Style: slow cinematic, like a Hans Zimmer classified briefing
  // ────────────────────────────────────────────────────────────

  const BPM = 58;
  const BEAT = 60 / BPM;
  const BAR = BEAT * 4;

  // Note frequencies — E natural minor scale
  const NOTE: Record<string, number> = {
    E2:  82.41,
    B2:  123.47,
    E3:  164.81,
    FS3: 185.00,
    G3:  196.00,
    A3:  220.00,
    B3:  246.94,
    C4:  261.63,
    D4:  293.66,
    E4:  329.63,
    G4:  392.00,
    A4:  440.00,
    B4:  493.88,
  };

  const allNodes: AudioNode[] = [];
  let loopTimeout: ReturnType<typeof setTimeout>;

  // ─── REVERB SIMULATION ────────────────────────────────────
  const makeReverb = () => {
    const delay1 = ctx.createDelay(2.0);
    const delay2 = ctx.createDelay(2.0);
    const feedback = ctx.createGain();
    const reverbGain = ctx.createGain();
    delay1.delayTime.value = 0.18;
    delay2.delayTime.value = 0.32;
    feedback.gain.value = 0.25;
    reverbGain.gain.value = 0.4;
    delay1.connect(delay2);
    delay2.connect(feedback);
    feedback.connect(delay1);
    delay1.connect(reverbGain);
    reverbGain.connect(ctx.destination);
    allNodes.push(delay1, delay2, feedback, reverbGain);
    return reverbGain;
  };
  const reverb = makeReverb();

  // ─── MASTER GAIN ───────────────────────────────────────────
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 2.0);
  master.connect(ctx.destination);
  master.connect(reverb);
  allNodes.push(master);

  // ─── PLAY A SINGLE NOTE ───────────────────────────────────
  const playNote = (
    freq: number,
    startTime: number,
    duration: number,
    volume: number = 0.5,
    type: OscillatorType = "sine"
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;

    const attack = Math.min(0.08, duration * 0.1);
    const release = Math.min(0.4, duration * 0.4);
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + attack);
    gain.gain.setValueAtTime(volume, startTime + duration - release);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(master);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  };

  // ─── COMPOSED MELODY ──────────────────────────────────────
  // 8-bar phrase that loops every ~33 seconds
  // Melody: haunting descending E minor motif
  // Bass: slow root movement
  // Pad: sustained chord tones underneath

  const scheduleLoop = (startTime: number) => {
    const t = startTime;

    // ── BASS LINE (low, slow, ominous) ──────────────────────
    playNote(NOTE.E2,  t + 0,        BAR * 2,  0.4, "triangle");
    playNote(NOTE.B2,  t + BAR * 2,  BAR * 2,  0.3, "triangle");
    playNote(NOTE.A3,  t + BAR * 4,  BAR * 2,  0.35,"triangle");
    playNote(NOTE.E2,  t + BAR * 6,  BAR * 2,  0.4, "triangle");

    // ── CHORD PAD (sustained, quiet, sine) ──────────────────
    // Bar 1-2: Em (E G B)
    playNote(NOTE.E3,  t + BEAT * 0.5, BAR * 2 - BEAT * 0.5, 0.25, "sine");
    playNote(NOTE.G3,  t + BEAT * 0.5, BAR * 2 - BEAT * 0.5, 0.2,  "sine");
    playNote(NOTE.B3,  t + BEAT * 0.5, BAR * 2 - BEAT * 0.5, 0.18, "sine");
    // Bar 3-4: Bm (B D F#)
    playNote(NOTE.B2,  t + BAR * 2 + BEAT * 0.5, BAR * 2 - BEAT, 0.22, "sine");
    playNote(NOTE.D4,  t + BAR * 2 + BEAT * 0.5, BAR * 2 - BEAT, 0.18, "sine");
    playNote(NOTE.FS3, t + BAR * 2 + BEAT * 0.5, BAR * 2 - BEAT, 0.15, "sine");
    // Bar 5-6: Am (A C E)
    playNote(NOTE.A3,  t + BAR * 4 + BEAT * 0.5, BAR * 2 - BEAT, 0.22, "sine");
    playNote(NOTE.C4,  t + BAR * 4 + BEAT * 0.5, BAR * 2 - BEAT, 0.18, "sine");
    playNote(NOTE.E4,  t + BAR * 4 + BEAT * 0.5, BAR * 2 - BEAT, 0.15, "sine");
    // Bar 7-8: Em resolve
    playNote(NOTE.E3,  t + BAR * 6 + BEAT * 0.5, BAR * 2 - BEAT, 0.25, "sine");
    playNote(NOTE.G3,  t + BAR * 6 + BEAT * 0.5, BAR * 2 - BEAT, 0.2,  "sine");
    playNote(NOTE.B3,  t + BAR * 6 + BEAT * 0.5, BAR * 2 - BEAT, 0.18, "sine");

    // ── MELODY (main theme, triangle wave, front and center) ─
    // Bar 1: E4 (2 beats) → D4 (1 beat) → B3 (1 beat)
    playNote(NOTE.E4,  t + BEAT * 0,  BEAT * 2,   0.55, "triangle");
    playNote(NOTE.D4,  t + BEAT * 2,  BEAT * 1,   0.5,  "triangle");
    playNote(NOTE.B3,  t + BEAT * 3,  BEAT * 1.5, 0.45, "triangle");
    // Bar 2: A3 (2 beats) → G3 (2 beats)
    playNote(NOTE.A3,  t + BAR + BEAT * 0,  BEAT * 2,   0.5,  "triangle");
    playNote(NOTE.G3,  t + BAR + BEAT * 2,  BEAT * 2.5, 0.45, "triangle");
    // Bar 3: B3 (1 beat) → D4 (1.5 beats) → FS3 (1.5 beats)
    playNote(NOTE.B3,  t + BAR * 2 + BEAT * 0,   BEAT * 1,   0.45, "triangle");
    playNote(NOTE.D4,  t + BAR * 2 + BEAT * 1,   BEAT * 1.5, 0.5,  "triangle");
    playNote(NOTE.FS3, t + BAR * 2 + BEAT * 2.5, BEAT * 1.5, 0.4,  "triangle");
    // Bar 4: E4 long — tension pause
    playNote(NOTE.E4,  t + BAR * 3,  BAR * 1.2,  0.35, "triangle");
    // Bar 5: A4 (2 beats) → G4 (1 beat) → E4 (1 beat) — high point
    playNote(NOTE.A4,  t + BAR * 4 + BEAT * 0,  BEAT * 2,   0.5,  "triangle");
    playNote(NOTE.G4,  t + BAR * 4 + BEAT * 2,  BEAT * 1,   0.45, "triangle");
    playNote(NOTE.E4,  t + BAR * 4 + BEAT * 3,  BEAT * 1.5, 0.4,  "triangle");
    // Bar 6: C4 (2 beats) → B3 (2 beats) — falling back
    playNote(NOTE.C4,  t + BAR * 5 + BEAT * 0,  BEAT * 2,   0.45, "triangle");
    playNote(NOTE.B3,  t + BAR * 5 + BEAT * 2,  BEAT * 2.5, 0.4,  "triangle");
    // Bar 7: A3 → G3 → FS3 → E3 — final descent
    playNote(NOTE.A3,  t + BAR * 6 + BEAT * 0,   BEAT * 1.2, 0.45, "triangle");
    playNote(NOTE.G3,  t + BAR * 6 + BEAT * 1.2, BEAT * 1.2, 0.4,  "triangle");
    playNote(NOTE.FS3, t + BAR * 6 + BEAT * 2.4, BEAT * 1.2, 0.35, "triangle");
    playNote(NOTE.E3,  t + BAR * 6 + BEAT * 3.6, BEAT * 1.5, 0.3,  "triangle");
    // Bar 8: silence + E2 bass swell — breath before loop
    playNote(NOTE.E2,  t + BAR * 7 + BEAT * 2,   BAR * 1.5,  0.25, "sine");

    // Schedule next loop
    const loopDuration = BAR * 8;
    loopTimeout = setTimeout(() => {
      if (!isMuted()) scheduleLoop(ctx.currentTime + 0.05);
    }, (loopDuration - 0.5) * 1000);
  };

  scheduleLoop(ctx.currentTime + 0.1);

  return () => {
    clearTimeout(loopTimeout);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
  };
}

// ── BACKSTORY PAGE REVEAL ──────────────────────────────────────────────────
export function playPageReveal() {
  if (isMuted()) return;
  const ctx = getCtx();
  ctx.resume();

  // Soft two-note decode blip
  const t = ctx.currentTime;
  ([
    [329.6, 0],
    [493.9, 0.08],
  ] as [number, number][]).forEach(([freq, offset]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t + offset);
    gain.gain.linearRampToValueAtTime(0.035, t + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t + offset);
    osc.stop(t + offset + 0.18);
  });
}

// ── TYPEWRITER CHARACTER CLICK ─────────────────────────────────────────────
let lastClickTime = 0;
let activeTypewriterNode: AudioBufferSourceNode | null = null;

export function playTypewriterClick() {
  if (isMuted()) return;
  const now = Date.now();
  // Throttle: minimum 65ms between clicks
  if (now - lastClickTime < 65) return;
  lastClickTime = now;

  const ctx = getCtx();
  if (ctx.state === "suspended") ctx.resume();

  // Stop any still-playing click to prevent overlap
  if (activeTypewriterNode) {
    try { activeTypewriterNode.stop(); } catch {}
    activeTypewriterNode = null;
  }

  // Very short noise burst — 18ms maximum duration
  const bufferSize = Math.floor(ctx.sampleRate * 0.018);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const t = i / bufferSize;
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 8) * 0.8;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const snap = ctx.createBiquadFilter();
  snap.type = "bandpass";
  snap.frequency.value = 2200 + Math.random() * 600;
  snap.Q.value = 1.2;

  const body = ctx.createBiquadFilter();
  body.type = "peaking";
  body.frequency.value = 400;
  body.gain.value = 6;

  const gain = ctx.createGain();
  const vol = 0.18 + Math.random() * 0.08;
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.018);

  source.connect(snap);
  snap.connect(body);
  body.connect(gain);
  gain.connect(ctx.destination);

  activeTypewriterNode = source;
  source.start();
  source.onended = () => { activeTypewriterNode = null; };
}

// ── MESSAGE SEND ───────────────────────────────────────────────────────────
export function playMessageSend() {
  if (isMuted()) return;
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(880, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
  gain.gain.setValueAtTime(0.06, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.15);
}

// ── SUSPICION INCREASE (one-shot) ─────────────────────────────────────────
export function playSuspicionIncrease(level: number) {
  if (isMuted()) return;
  if (level < 40) return;
  const ctx = getCtx();
  const urgency = (level - 40) / 60;
  const freq = 300 + urgency * 500;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.3, ctx.currentTime + 0.06);
  gain.gain.setValueAtTime(0.07 + urgency * 0.06, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.2);
}

// ── MOOD CHANGE (one-shot) ─────────────────────────────────────────────────
export function playMoodChange(direction: "up" | "down") {
  if (isMuted()) return;
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  if (direction === "down") {
    osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
  } else {
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
  }
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.3);
}

// Stub — keeps existing call sites in playEscape/playLockdown from breaking
export function stopSuspicionWarning() {}

// ── SECURITY LOCKDOWN ──────────────────────────────────────────────────────
export function playLockdown() {
  stopSuspicionWarning();
  if (isMuted()) return;
  const ctx = getCtx();
  [0, 0.3, 0.6].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, ctx.currentTime + offset);
    osc.frequency.setValueAtTime(220, ctx.currentTime + offset + 0.15);
    gain.gain.setValueAtTime(0.15, ctx.currentTime + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + offset);
    osc.stop(ctx.currentTime + offset + 0.3);
  });
}

// ── ESCAPE / DOOR UNLOCK ───────────────────────────────────────────────────
export function playEscape() {
  stopSuspicionWarning();
  if (isMuted()) return;
  const ctx = getCtx();
  const notes = [523, 659, 784, 1047]; // C5 E5 G5 C6
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.1);
    gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + i * 0.1 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + i * 0.1);
    osc.stop(ctx.currentTime + i * 0.1 + 0.45);
  });
}

// ── ACHIEVEMENT UNLOCK ─────────────────────────────────────────────────────
export function playAchievementUnlock() {
  if (isMuted()) return;
  const ctx = getCtx();
  const notes: [number, number][] = [
    [392, 0],
    [523, 0.15],
    [659, 0.3],
    [784, 0.45],
  ];
  notes.forEach(([freq, offset]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ctx.currentTime + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + offset);
    osc.stop(ctx.currentTime + offset + 0.28);
  });
}

// ── DEPTH LEVEL UP ─────────────────────────────────────────────────────────
export function playLevelUp(level: "breach" | "deep_breach" | "core") {
  if (isMuted()) return;
  const ctx = getCtx();
  const configs = {
    breach: { freq: 440, type: "square" as OscillatorType, dur: 0.3 },
    deep_breach: { freq: 330, type: "sawtooth" as OscillatorType, dur: 0.4 },
    core: { freq: 220, type: "triangle" as OscillatorType, dur: 0.6 },
  };
  const c = configs[level];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = c.type;
  osc.frequency.setValueAtTime(c.freq * 0.5, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(c.freq * 2, ctx.currentTime + c.dur);
  gain.gain.setValueAtTime(0.1, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + c.dur + 0.1);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + c.dur + 0.15);
}

// ── MOOD DROP ──────────────────────────────────────────────────────────────
export function playMoodDrop() {
  if (isMuted()) return;
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(120, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.2);
  gain.gain.setValueAtTime(0.1, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.3);
}
