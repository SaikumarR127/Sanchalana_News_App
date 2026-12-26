import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LanguagePicker } from '@/components/LanguagePicker';

import { useTheme } from '@/hooks/ui';
import { AlertsProvider } from '@/state/alerts';
import { AppStateProvider, useAppState } from '@/state/app-state';
import { AuthProvider } from '@/state/auth';
import { NotificationsProvider } from '@/state/notifications';

SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { hydrated, language, languageChosen } = useAppState();
  const { c, isDark } = useTheme();

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync();
  }, [hydrated]);

  // Lets the browser pick the right font and screen readers the right voice.
  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.lang = language;
  }, [language]);

  if (!hydrated) return null;

  const base = isDark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{ ...base, colors: { ...base.colors, background: c.background, card: c.surface, primary: c.accent } }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {!languageChosen ? (
        <LanguagePicker />
      ) : (
        <AlertsProvider>
          <NotificationsProvider>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="article/[id]" />
              <Stack.Screen name="video/[id]" />
              <Stack.Screen name="viewer-video/[id]" />
              <Stack.Screen name="record" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="saved" />
              <Stack.Screen name="display" />
              <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
              <Stack.Screen name="report" options={{ presentation: 'modal' }} />
              <Stack.Screen name="legal/[doc]" />
              <Stack.Screen name="auth-callback" />
            </Stack>
          </NotificationsProvider>
        </AlertsProvider>
      )}
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <AuthProvider>
          <Navigator />
        </AuthProvider>
      </AppStateProvider>
    </SafeAreaProvider>
  );
}
