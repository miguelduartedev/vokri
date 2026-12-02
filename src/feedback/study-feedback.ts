import { useHapticFeedback } from './haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { usePreferences } from '../preferences/context';
import { prepareStudySounds, type StudyCue } from './sounds';

export function useStudyFeedback(studying: boolean) {
  const { state } = usePreferences();
  const haptic = useHapticFeedback();
  const soundEnabled = state.status === 'ready' && state.preferences.soundEffects !== false;
  const sounds = useRef<ReturnType<typeof prepareStudySounds> | null>(null);
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = studying;
    function sync() {
      if (studying && soundEnabled && AppState.currentState === 'active') {
        sounds.current ??= prepareStudySounds();
      } else {
        sounds.current?.release();
        sounds.current = null;
      }
    }
    sync();
    const subscription = AppState.addEventListener('change', sync);
    return () => {
      focused.current = false;
      subscription.remove();
      sounds.current?.release();
      sounds.current = null;
    };
  }, [soundEnabled, studying]));
  return (cue: StudyCue, pulse: Parameters<typeof haptic>[0] = cue) => {
    if (!focused.current || AppState.currentState !== 'active') return;
    haptic(pulse);
    if (soundEnabled && cue !== 'reveal') sounds.current?.play(cue);
  };
}
