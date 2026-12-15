let context: AudioContext | undefined;

// Unlock audio during the tap, then play only after the save succeeds.
export function prepareChime(event: "checkin" | "round") {
  try {
    const audio = (context ??= new AudioContext());
    const ready = audio.resume().then(() => true, () => false);
    return () => {
      void ready.then((ok) => {
        if (!ok || audio.state !== "running") return;
        const notes = event === "checkin" ? [659, 988] : [523, 659, 784, 1047];
        const start = audio.currentTime;
        notes.forEach((frequency, index) => {
          const time = start + index * 0.095;
          const tone = audio.createOscillator();
          const volume = audio.createGain();
          tone.frequency.value = frequency;
          volume.gain.setValueAtTime(0, time);
          volume.gain.linearRampToValueAtTime(0.065, time + 0.012);
          volume.gain.exponentialRampToValueAtTime(0.0001, time + 0.36);
          tone.connect(volume).connect(audio.destination);
          tone.start(time);
          tone.stop(time + 0.37);
        });
      }).catch(() => {});
    };
  } catch {
    // Audio is optional on devices without Web Audio support.
    return undefined;
  }
}
