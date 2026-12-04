// All sounds, with their gains: files (tools/sounds.mjs) and sounds made with Web Audio.
const VOLUME = 1; // all sounds'
// Each file's gain.
const FILES = {
  engine: 0.86,
  tires: 0.43,
  suspension: 0.23,
  collision: 0.49,
  skidding: 0.11, // a wheel's
  helicopter: 0.14,
  jet: 0.13,
  ufo: 0.6,
  boost: 0.16,
  fireball: 0.15,
  bell: 0.5,
  horn: 0.4,
};
// Each made sound's gain.
export const MADE = { boom: 1, bang: 0.32, whoosh: 0.15, zap: 0.07 };

let context = null;
let noise = null; // 3 s of white noise
let output = null; // a compressor, so many sounds at once do not get too loud
const buffers = {}; // each file's sound, once loaded
let locate = (path) => path; // where a file is fetched from
// Sets where files are fetched from.
export const soundsFrom = (where) => (locate = where);

// The audio, made on first use; the files start loading then.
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
    output.connect(volume).connect(context.destination);
    // Silent while the page is hidden, where loops would not stop.
    document.addEventListener("visibilitychange", () =>
      document.hidden ? context.suspend() : context.resume(),
    );
    for (const name in FILES)
      fetch(locate(`sounds/${name}.opus`))
        .then((r) => r.arrayBuffer())
        .then((bytes) => context.decodeAudioData(bytes))
        .then(
          (buffer) => (buffers[name] = buffer),
          () => {},
        );
  }
  return { context, noise };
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
  if (!buffer) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  source.connect(route(FILES[name] * strength, at)[0]);
  source.start(context.currentTime + delay);
}

// A file looping while run each frame (as playAt), from start (a share of its length, random if
// not given); stop fades it out.
export function createLoop(name, { ease = 0.05, release = 0.15, start } = {}) {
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
        source.connect(node);
        source.start(context.currentTime, (start ?? Math.random()) * buffer.duration);
        voice = { source, node, panner };
      }
      const now = context.currentTime;
      voice.source.playbackRate.setTargetAtTime(rate, now, ease);
      voice.node.gain.setTargetAtTime(FILES[name] * strength, now, ease);
      if (voice.panner) place(voice.panner, at);
    },
    stop(rate) {
      if (!voice) return;
      const now = context.currentTime;
      if (rate) voice.source.playbackRate.setTargetAtTime(rate, now, release);
      voice.node.gain.setTargetAtTime(0, now, release);
      voice.source.stop(now + 8 * release);
      voice = null;
    },
  };
}

// A gain node to the speakers: from silence up to gain within 10 ms, so it does not click, then
// fading out until seconds after now.
export function fade(gain, until) {
  const { context } = audio();
  const now = context.currentTime;
  const node = context.createGain();
  node.gain.setValueAtTime(0, now);
  node.gain.linearRampToValueAtTime(gain, now + 0.01);
  node.gain.exponentialRampToValueAtTime(0.001, now + until);
  node.connect(output);
  return node;
}
