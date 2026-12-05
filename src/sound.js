// All sounds, with their gains: files (tools/sounds.mjs) and sounds made with Web Audio.
const VOLUME = 0.5; // all sounds'
// Each file's gain.
const FILES = {
  engine: 0.6,
  tires: 0.43,
  suspension: 0.23,
  collision: 0.49,
  skidding: 0.11, // a wheel's
  jet: 0.13,
  boost: 0.16,
  fireball: 0.15,
  bell: 0.35,
  horn: 0.28,
};
// Each made sound's gain.
export const MADE = { boom: 1, bang: 0.32, whoosh: 0.15, zap: 0.025, rotor: 0.15 };
const TURNS = 6.6; // a rotor's turns a second
const TAIL = 20; // tail-rotor blade passes a turn

let context = null;
let noise = null; // 3 s of white noise
let turn = null; // one rotor turn (makeTurn), made on first use
const tinted = {}; // pink and brown noise (makeNoise), each made on first use
let output = null; // a compressor, so many sounds at once do not get too loud
const buffers = {}; // each file's sound, once loaded
let locate = (path) => path; // where a file is fetched from
// Sets where files are fetched from.
export const soundsFrom = (where) => (locate = where);
let muted = false; // "Sound" in the menu unticked

// Turns all sound on or off. Off, the audio is held, not run, and no new one-shot is kept for
// later.
export function soundOn(on) {
  muted = !on;
  if (!context) return;
  if (!muted) load();
  if (document.hidden) return; // resumed once shown (audio)
  if (muted) context.suspend();
  else context.resume();
}

// The audio, made on first use; the files start loading then, or once sound is on.
export function audio() {
  if (!context) {
    context = new AudioContext();
    noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    output = context.createDynamicsCompressor();
    output.threshold.value = -18; // dB
    output.knee.value = 12; // dB
    output.ratio.value = 4;
    output.attack.value = 0.005; // seconds
    output.release.value = 0.25; // seconds
    const volume = context.createGain();
    volume.gain.value = VOLUME;
    // A little less of the harsh middle, where small speakers are loudest.
    const mellow = context.createBiquadFilter();
    mellow.type = "peaking";
    mellow.frequency.value = 2500;
    mellow.gain.value = -4; // dB
    output.connect(mellow).connect(volume).connect(context.destination);
    if (muted) context.suspend();
    else load();
    // Silent while the page is hidden, where loops would not stop.
    document.addEventListener("visibilitychange", () =>
      document.hidden || muted ? context.suspend() : context.resume(),
    );
  }
  return { context, noise };
}

let loading = false;
// Loads the files and makes the rotor's parts, each while idle, so the first flight does not
// stall; once.
function load() {
  if (loading) return;
  loading = true;
  for (const name in FILES)
    fetch(locate(`sounds/${name}.opus`))
      .then((r) => r.arrayBuffer())
      .then((bytes) => context.decodeAudioData(bytes))
      .then(
        (buffer) => (buffers[name] = buffer),
        () => {},
      );
  for (const make of [
    () => (tinted.pink ??= makeNoise("pink")),
    () => (tinted.brown ??= makeNoise("brown")),
    () => (turn ??= makeTurn()),
  ])
    (window.requestIdleCallback ?? setTimeout)(make);
}

// A gain node to the speakers, heard from at ({ x, y, z }) if given.
function route(gain, at) {
  const node = context.createGain();
  node.gain.value = gain;
  const panner = at ? context.createPanner() : null;
  if (panner) {
    panner.refDistance = 5;
    place(panner, at);
  }
  node.connect(panner ?? output);
  panner?.connect(output);
  return [node, panner];
}
const place = (panner, { x, y, z }) => {
  panner.positionX.value = x;
  panner.positionY.value = y;
  panner.positionZ.value = z;
};

// Hears from the camera.
export function listen(camera) {
  if (!context) return;
  const e = camera.matrixWorld.elements; // its x, y, z axes and position, in columns
  const ear = context.listener;
  if (!ear.positionX) {
    ear.setPosition(e[12], e[13], e[14]);
    return ear.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
  }
  [ear.positionX, ear.positionY, ear.positionZ].forEach((param, k) => (param.value = e[12 + k]));
  [ear.forwardX, ear.forwardY, ear.forwardZ].forEach((param, k) => (param.value = -e[8 + k]));
  [ear.upX, ear.upY, ear.upZ].forEach((param, k) => (param.value = e[4 + k]));
}

// Plays a file once: rate also sets its pitch, strength 0 to 1, heard from at if given.
export function playAt(name, rate, strength, at, delay = 0) {
  const buffer = buffers[name];
  if (!buffer || muted) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  source.connect(route(FILES[name] * strength, at)[0]);
  source.start(context.currentTime + delay);
}

// A file looping while run each frame (as playAt), from start (a share of its length, random if
// not given), gain times as loud, its highs cut above soft hertz if given; stop silences it at
// once, fading out only so it does not click.
export function createLoop(name, { ease = 0.05, start, gain = 1, soft } = {}) {
  let voice = null;
  return {
    run(rate, strength, at) {
      if (!voice) {
        const buffer = buffers[name];
        if (!buffer) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.playbackRate.value = rate;
        const [node, panner] = route(0, at);
        if (soft) {
          const filter = context.createBiquadFilter(); // lowpass
          filter.frequency.value = soft;
          source.connect(filter).connect(node);
        } else source.connect(node);
        source.start(context.currentTime, (start ?? Math.random()) * buffer.duration);
        voice = { source, node, panner };
      }
      const now = context.currentTime;
      voice.source.playbackRate.setTargetAtTime(rate, now, ease);
      voice.node.gain.setTargetAtTime(FILES[name] * strength * gain, now, ease);
      if (voice.panner) place(voice.panner, at);
    },
    stop() {
      if (!voice) return;
      const now = context.currentTime;
      voice.node.gain.setTargetAtTime(0, now, 0.03);
      voice.source.stop(muted ? now : now + 0.3); // muted, the fade would sound once on
      voice = null;
    },
  };
}

// A gain node to the speakers (to none while muted): from silence up to gain within 10 ms, so it
// does not click, then fading out until seconds after now.
export function fade(gain, until) {
  const { context } = audio();
  const now = context.currentTime;
  const node = context.createGain();
  node.gain.setValueAtTime(0, now);
  node.gain.linearRampToValueAtTime(gain, now + 0.01);
  node.gain.exponentialRampToValueAtTime(0.001, now + until);
  if (!muted) node.connect(output);
  return node;
}

// 1 s of pink or brown noise, looping without a seam.
function makeNoise(kind) {
  const rate = context.sampleRate;
  const [n, overlap] = [rate, rate / 20];
  const x = new Float32Array(n + overlap);
  let [b0, b1, b2] = [0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "brown") x[i] = b0 = (b0 + 0.02 * w) / 1.02;
    else {
      b0 = 0.99765 * b0 + 0.099046 * w;
      b1 = 0.963 * b1 + 0.2965164 * w;
      b2 = 0.57 * b2 + 1.0526913 * w;
      x[i] = b0 + b1 + b2 + 0.1848 * w;
    }
  }
  const buffer = context.createBuffer(1, n, rate);
  const data = buffer.getChannelData(0);
  // Its start fades in from what follows its end.
  for (let i = 0; i < n; i++)
    data[i] = i < overlap ? x[i] * (i / overlap) + x[n + i] * (1 - i / overlap) : x[i];
  normal(data, true);
  return buffer;
}

// Scales data to peaks of ±1, its mean taken away first if centered.
function normal(data, centered) {
  let [mean, peak] = [0, 0];
  if (centered) {
    for (const x of data) mean += x;
    mean /= data.length;
  }
  for (const x of data) peak = Math.max(peak, Math.abs(x - mean));
  for (let i = 0; i < data.length; i++) data[i] = (data[i] - mean) / peak;
}

// One rotor turn, looping, from its 4 blades, a little uneven as real ones: channel 0 the blades'
// thump (a pressure dip, a slap edge, a low ring and a knock), 1 a soft swell each, 2 a sharp slap
// each, 3 the tail rotor's buzz (TAIL passes).
function makeTurn() {
  const rate = context.sampleRate;
  const n = Math.round(rate / TURNS);
  const buffer = context.createBuffer(4, n, rate);
  const channels = [0, 1, 2, 3].map((k) => buffer.getChannelData(k));
  const bell = (t, width) => Math.exp(-0.5 * (t / width) ** 2);
  const ring = (t, decay, hertz) => Math.exp(-t / decay) * Math.sin(2 * Math.PI * hertz * t);
  // wave (seconds from a pass to its value) in length samples from the pass, those past half a
  // turn as before it.
  const shape = (wave, length) =>
    Float32Array.from({ length }, (_, i) => wave((i < n / 2 ? i : i - n) / rate));
  // Adds samples a times into channel from sample at, around the turn.
  const add = (channel, samples, a, at) =>
    samples.forEach((x, i) => (channel[(i + at) % n] += a * x));
  // A blade's pass: its thump, soft swell and sharp slap, each made once.
  const blade = [
    (t) =>
      (t >= 0 ? 0.6 * ring(t, 0.011, 76) + 0.42 * ring(t, 0.0048, 205) : 0) -
      bell(t, 0.0042) -
      0.22 * Math.exp(0.5) * (t / 0.00028) * bell(t, 0.00028),
    (t) => (t < 0 ? bell(t, 0.003) : Math.exp(-t / 0.019)),
    (t) => (t < 0 ? bell(t, 0.0005) : Math.exp(-t / 0.0042)),
  ].map((wave) => shape(wave, n));
  [1, 0.9, 0.97, 0.87].forEach((a, k) =>
    blade.forEach((samples, c) => add(channels[c], samples, a, Math.round((k * n) / 4))),
  );
  const buzz = shape((t) => ring(t, 0.0021, 370) + 0.5 * ring(t, 0.0009, 1180), n / 4);
  for (let j = 0; j < TAIL; j++) {
    const a = [1, 0.84, 0.95, 0.8][j % 4] * [1, 0.96, 1.03, 0.97, 1.01][Math.floor(j / 4) % 5];
    add(channels[3], buzz, a, Math.round((j * n) / TAIL));
  }
  channels.forEach((data, k) => normal(data, k === 0 || k === 3));
  return buffer;
}

// The sound graph of a helicopter: its rotor and turbines, as heard from behind it, 20 m off,
// their highs softened.
function buildRotor() {
  const now = context.currentTime;
  const sources = [];
  const gain = (value, to) => {
    const node = context.createGain();
    node.gain.value = value;
    if (to) node.connect(to);
    return node;
  };
  const filter = (type, frequency, q, to) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    if (to) node.connect(to);
    return node;
  };
  const loop = (buffer) => {
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    sources.push(node);
    return node;
  };
  const out = gain(0, output);
  out.gain.setTargetAtTime(MADE.rotor, now, 0.03);
  const rotor = gain(0.68, filter("lowpass", 3500, 0.5, out));
  const tailRotor = gain(0.61, filter("lowpass", 3500, 0.5, out));
  const turbines = gain(0.6, filter("lowpass", 5000, 0.5, out));
  tinted.pink ??= makeNoise("pink");
  tinted.brown ??= makeNoise("brown");
  const [white, white2, pink, brown] = [noise, noise, tinted.pink, tinted.brown].map(loop);

  // The rotor, as when sinking (lightly loaded): its turn looping, split into the thump and three
  // envelopes.
  const blades = loop((turn ??= makeTurn()));
  const split = context.createChannelSplitter(4);
  blades.connect(split);
  const thump = gain(0.28);
  split.connect(thump, 0);
  thump.connect(filter("lowpass", 1100, 0.6, rotor));
  // Air slapped by each blade: noise, as loud as each soft swell times slap's gain.
  const slapSwell = gain(0, rotor);
  white.connect(filter("bandpass", 900, 0.8, slapSwell));
  split.connect(gain(0.42, slapSwell.gain), 1);
  const crackSwell = gain(0, rotor);
  white2.connect(filter("bandpass", 2200, 0.7, crackSwell));
  split.connect(gain(0.02, crackSwell.gain), 2);
  // Its body: low rumble, swelling with the blades.
  const bodySwell = gain(0.5, gain(0.48, rotor));
  brown.connect(filter("lowpass", 380, 0.7, bodySwell));
  const swells = filter("lowpass", 45, 0.5);
  split.connect(swells, 1);
  swells.connect(gain(0.75, bodySwell.gain));
  const tail = gain(0.12);
  split.connect(tail, 3);
  tail.connect(filter("bandpass", 560, 0.6, tailRotor));

  // The turbines: a roar and a hiss.
  pink.connect(filter("bandpass", 1350, 0.5, gain(0.15, turbines)));
  white2.connect(filter("highpass", 5200, 0.6, gain(0.012, turbines)));

  for (const source of sources) source.start(now, Math.random() * source.buffer.duration);
  return { out, sources, blades };
}

// A helicopter, made: call it each frame with flown (createFlight's state in src/aircraft.js) while
// it flies, else null; it fades in and out quickly, and is not made while sound is off. Its rotor's
// speed wavers a little.
export function createRotor() {
  let voice = null; // buildRotor's nodes while it sounds
  let [time, waver, to, hold] = [0, 0, 0, 0]; // waver eases to, -1 to 1, a new one after hold s
  return (flown) => {
    if (flown && !voice && !muted) {
      audio();
      voice = buildRotor();
      time = context.currentTime;
    } else if (!flown && voice) {
      const now = context.currentTime;
      voice.out.gain.setTargetAtTime(0, now, 0.03);
      for (const source of voice.sources) source.stop(muted ? now : now + 0.3); // as a loop's
      voice = null;
    }
    if (!voice) return;
    const now = context.currentTime;
    const dt = Math.min(0.1, now - time);
    time = now;
    if ((hold -= dt) <= 0) [hold, to] = [0.08 + 0.18 * Math.random(), 2 * Math.random() - 1];
    waver += (to - waver) * (1 - Math.exp(-dt / 0.09));
    voice.blades.playbackRate.setTargetAtTime(1 + 0.0025 * waver, now, 0.04);
  };
}
