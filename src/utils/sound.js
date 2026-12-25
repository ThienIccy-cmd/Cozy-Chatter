// Short two-note chime for new messages, made with Web Audio so no audio file is needed.
let context;

// Wake the audio engine on the first click or key press
const unlock = () => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  context ??= new AudioContextClass();
  void context.resume();
};
window.addEventListener("pointerdown", unlock, { once: true });
window.addEventListener("keydown", unlock, { once: true });

const CALL_TONES = {
  message: [660, 880],
  join: [520, 780],
  leave: [780, 520],
  stream: [660, 830, 990],
};

export function playNotificationSound() {
  playTones(CALL_TONES.message);
}

export function playCallSound(type) {
  playTones(CALL_TONES[type]);
}

async function playTones(tones) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    context ??= new AudioContextClass();
    if (context.state !== "running") await context.resume();

    const now = context.currentTime;
    tones.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + index * 0.12;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.24);
    });
  } catch {
    /* audio blocked or unavailable: stay silent */
  }
}
