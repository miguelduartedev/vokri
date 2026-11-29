import { Stack } from 'expo-router';
export default function LegacyLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
