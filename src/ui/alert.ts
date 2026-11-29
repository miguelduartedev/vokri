import { Alert, type AlertButton, type AlertOptions } from 'react-native';
import { useHapticFeedback } from '../feedback/haptics';

export function useActionAlert() {
  const tap = useHapticFeedback();
  return (title: string, message: string, buttons: (AlertButton & { haptic?: 'action' })[], options?: AlertOptions) =>
    Alert.alert(title, message, buttons.map(({ haptic, onPress, ...button }) => ({
      ...button,
      onPress: (value) => {
        if (haptic !== 'action') tap();
        onPress?.(value);
      },
    })), options);
}
