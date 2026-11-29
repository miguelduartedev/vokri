import type { AudioPlayer } from 'expo-audio';
import type { Rating } from '../domain/learning/model';

export type StudyCue = Rating | 'reveal' | 'complete';
const assets: Record<StudyCue, number> = {
  reveal: require('../../assets/sounds/reveal.wav'),
  'Knew It': require('../../assets/sounds/knew-it.wav'),
  Almost: require('../../assets/sounds/almost.wav'),
  Again: require('../../assets/sounds/again.wav'),
  complete: require('../../assets/sounds/complete.wav'),
};

// Each focused study screen owns its players. Never queue a missed cue for later.
export function prepareStudySounds() {
  const players = new Map<StudyCue, AudioPlayer>();
  let disposed = false;
  let generation = 0;
  let current: AudioPlayer | undefined;

  async function prepare() {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Resolve optional native audio inside the guarded setup.
    const audio: typeof import('expo-audio') = require('expo-audio');
    await audio.setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
    });
    if (disposed) return;
    for (const cue of Object.keys(assets) as StudyCue[]) {
      players.set(cue, audio.createAudioPlayer(assets[cue], { allowsExternalPlayback: false }));
    }
  }
  void prepare().catch(() => { /* Native audio is optional. */ });

  async function play(cue: StudyCue) {
    const request = ++generation;
    if (disposed) return;
    current?.pause();
    const player = players.get(cue);
    current = player;
    const status = player?.currentStatus;
    if (!player || !status?.isLoaded) return;
    // On Android an ended ExoPlayer remains loaded in currentStatus, ready for replay.
    if (status.currentTime > 0 || status.playbackState === 'ended') await player.seekTo(0);
    if (!disposed && request === generation) player.play();
  }
  return {
    play(cue: StudyCue) { void play(cue).catch(() => {}); },
    release() {
      disposed = true;
      for (const player of players.values()) {
        try { player.remove(); } catch { /* Continue releasing the other players. */ }
      }
      players.clear();
      current = undefined;
    },
  };
}
