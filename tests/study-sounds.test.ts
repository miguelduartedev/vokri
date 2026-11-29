import { prepareStudySounds } from '@/feedback/sounds';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(), createAudioPlayer: jest.fn(),
}));

const flush = () => new Promise<void>((done) => setImmediate(done));
function player() {
  return { currentStatus: { isLoaded: true, currentTime: 0, playbackState: 'ready' }, pause: jest.fn(), play: jest.fn(),
    seekTo: jest.fn(async (_seconds: number) => {}), remove: jest.fn() };
}
function nativePlayers() {
  const players = Array.from({ length: 4 }, player);
  const queue = [...players];
  jest.mocked(createAudioPlayer).mockImplementation(() => queue.shift() as unknown as ReturnType<typeof createAudioPlayer>);
  return players;
}

it('prepares once, replaces a rating with completion and discards interrupted seeks', async () => {
  const [knew, almost, , complete] = nativePlayers();
  const sounds = prepareStudySounds();
  await flush();
  expect(setAudioModeAsync).toHaveBeenCalledWith(expect.objectContaining({
    playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false,
  }));
  sounds.play('Almost');
  expect(almost.play).toHaveBeenCalledTimes(1);
  knew.currentStatus.currentTime = 0.12;
  let finish!: () => void;
  knew.seekTo.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  sounds.play('Knew It');
  sounds.play('complete');
  finish();
  await flush();
  expect(knew.play).not.toHaveBeenCalled();
  expect(complete.play).toHaveBeenCalledTimes(1);
  sounds.play('Knew It');
  sounds.release(); // Navigated away while rewind was pending.
  finish();
  await flush();
  expect(knew.play).not.toHaveBeenCalled();
  expect(createAudioPlayer).toHaveBeenCalledTimes(4);
  expect(complete.remove).toHaveBeenCalledTimes(1);
});

it('drops unready cues, tolerates native playback failure and releases the players', async () => {
  const players = nativePlayers();
  const sounds = prepareStudySounds();
  await flush();
  players[0].currentStatus.isLoaded = false;
  sounds.play('Knew It');
  expect(players[0].play).not.toHaveBeenCalled();
  players[1].play.mockImplementation(() => { throw Error('audio interrupted'); });
  sounds.play('Almost');
  await flush();
  sounds.release();
  expect(players.every((p) => p.remove.mock.calls.length === 1)).toBe(true);
});

it('stays quiet when audio setup fails or the screen closes before setup', async () => {
  jest.mocked(setAudioModeAsync).mockRejectedValueOnce(Error('no output route'));
  const sounds = prepareStudySounds();
  await flush();
  sounds.play('complete');
  sounds.release();
  prepareStudySounds().release();
  await flush();
  expect(createAudioPlayer).not.toHaveBeenCalled();
});

it('rewinds and replays a completed Android cue even if its reported position is zero', async () => {
  const [knew] = nativePlayers();
  const sounds = prepareStudySounds();
  await flush();
  sounds.play('Knew It');
  knew.currentStatus.playbackState = 'ended';
  sounds.play('Knew It');
  await flush();
  expect(knew.seekTo).toHaveBeenCalledWith(0);
  expect(knew.play).toHaveBeenCalledTimes(2);
  sounds.release();
});
