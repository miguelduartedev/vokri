import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { LearningLanguage } from '../../domain/languages';
import { useLearning } from '../provider';
import { localDay, type Activity } from './calendar';
import { flushMs } from './tracker';

export function StudyClockRuntime() {
  const { tracker, time, now } = useLearning();
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let observed = '';
    const tick = () => {
      tracker.heartbeat();
      const day = localDay(new Date(now()));
      if (day !== observed) {
        try {
          time.observe(day);
          observed = day;
        } catch {
          /* Retry on the next foreground tick. */
        }
      }
    };
    const change = (state: string | null | undefined) => {
      clearInterval(timer);
      tracker.setForeground(state === 'active');
      if (state === 'active') {
        tick();
        timer = setInterval(tick, flushMs);
      }
    };
    change(AppState.currentState);
    const sub = AppState.addEventListener('change', change);
    return () => {
      sub.remove();
      clearInterval(timer);
      tracker.setForeground(false);
    };
  }, [tracker, time, now]);
  return null;
}

export function useStudyActivity(
  language: LearningLanguage,
  activity: Activity | undefined,
  identity?: string,
) {
  const { tracker } = useLearning();
  const owner = useRef<symbol | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      if (!activity || !identity) return;
      const token = Symbol(identity);
      owner.current = token;
      tracker.enter({ language, activity, owner: token });
      return () => {
        tracker.leave(token);
        if (owner.current === token) owner.current = undefined;
      };
    }, [tracker, language, activity, identity]),
  );
  return useCallback(() => {
    if (owner.current) tracker.interact(owner.current);
  }, [tracker]);
}
