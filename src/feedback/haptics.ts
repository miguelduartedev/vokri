import * as Haptics from 'expo-haptics';
import { AppState, Platform } from 'react-native';
import { usePreferenceStore } from '../preferences/context';
import type { StudyCue } from './sounds';

type Pulse = StudyCue | 'saved' | 'tap';
const android: Record<Pulse, Haptics.AndroidHaptics> = {
  tap: Haptics.AndroidHaptics.Virtual_Key,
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
    case 'tap':
    case 'reveal': return Haptics.selectionAsync();
    case 'complete': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case 'Knew It': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    case 'Again': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    default: return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

// Read the preference at the time of the gesture, including a just-enabled switch.
export function useHapticFeedback() {
  const store = usePreferenceStore();
  return (cue: Pulse = 'tap') => {
    const state = store?.getSnapshot();
    if (state?.status === 'ready' && state.preferences.hapticFeedback !== false && AppState.currentState === 'active') {
      void pulse(cue).catch(() => {});
    }
  };
}

export function useSaveConfirmation() {
  const haptic = useHapticFeedback();
  return (changed = 1) => {
    if (changed > 0) haptic('saved');
  };
}
