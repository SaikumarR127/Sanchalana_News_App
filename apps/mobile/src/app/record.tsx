import { router } from 'expo-router';
import { Platform, ScrollView, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, PrimaryButton, ScreenTitle } from '@/components/chrome';
import { KycGate } from '@/components/KycGate';
import { Recorder } from '@/components/Recorder';
import { Txt } from '@/components/Txt';
import { useT, useTheme } from '@/hooks/ui';
import { useAuth } from '@/state/auth';

/** Record a video for the newsroom. Only signed-in readers an admin has verified can send one, so editors know who it came from. */
export default function RecordScreen() {
  const { c } = useTheme();
  const t = useT();
  const { reader } = useAuth();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar />
      <ScreenTitle>{t('sendYourVideo')}</ScreenTitle>
      <ScrollView keyboardShouldPersistTaps="handled">
        {Platform.OS !== 'web' ? (
          <Recorder /> // hands over to the website, which asks for the login and KYC itself
        ) : reader ? (
          <KycGate key={reader.id}>
            <Recorder />
          </KycGate>
        ) : reader === null ? (
          <View style={{ padding: 16, gap: 12 }}>
            <Txt color="textMuted">{t('recordSignIn')}</Txt>
            <PrimaryButton label={t('signIn')} onPress={() => router.push('/sign-in')} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
