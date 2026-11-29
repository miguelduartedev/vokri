import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { usePreferences } from '../preferences/context';
import { prepareStudySounds, type StudyCue } from './sounds';

type Pulse = StudyCue | 'saved';
const android: Record<Pulse, Haptics.AndroidHaptics> = {
  reveal: Haptics.AndroidHaptics.Keyboard_Tap,
  'Knew It': Haptics.AndroidHaptics.Context_Click,
  Almost: Haptics.AndroidHaptics.Segment_Tick,
  Again: Haptics.AndroidHaptics.Segment_Frequent_Tick,
  complete: Haptics.AndroidHaptics.Confirm,
  saved: Haptics.AndroidHaptics.Segment_Tick,
};

async function pulse(cue: Pulse) {
  if (Platform.OS === 'android') return Haptics.performAndroidHapticsAsync(android[cue]);
  if (Platform.OS !== 'ios') return;
  switch (cue) {
    case 'reveal': return Haptics.selectionAsync();
    case 'complete': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case 'Knew It': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    case 'Again': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    default: return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function playHaptic(cue: Pulse, enabled: boolean) {
  if (enabled && AppState.currentState === 'active') void pulse(cue).catch(() => {});
}

export function useSaveConfirmation() {
  const { state } = usePreferences();
  return (changed = 1) => {
    if (changed > 0) playHaptic('saved', state.status === 'ready' && state.preferences.hapticFeedback !== false);
  };
}

export function useStudyFeedback(studying: boolean) {
  const { state } = usePreferences();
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
  return (cue: StudyCue) => {
    if (!focused.current || AppState.currentState !== 'active') return;
    playHaptic(cue, state.status === 'ready' && state.preferences.hapticFeedback !== false);
    if (soundEnabled) sounds.current?.play(cue);
  };
}
