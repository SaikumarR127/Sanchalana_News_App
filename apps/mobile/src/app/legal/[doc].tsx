import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { BackBar, ScreenTitle } from '@/components/chrome';
import { Txt } from '@/components/Txt';
import { getAppConfig } from '@/data/api';
import { useT, useTheme } from '@/hooks/ui';
import { useAsync } from '@/hooks/use-async';

// The policy URLs come from the admin dashboard's Settings page. Until they are set,
// this screen shows a placeholder.
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: 'privacy' | 'terms' }>();
  const { c } = useTheme();
  const t = useT();
  const { data: config } = useAsync(getAppConfig);
  const url = doc === 'terms' ? config?.termsUrl : config?.privacyPolicyUrl;

  useEffect(() => {
    if (url) WebBrowser.openBrowserAsync(url);
  }, [url]);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <AppHeader />
      <BackBar />
      <ScreenTitle>{doc === 'terms' ? t('terms') : t('privacyPolicy')}</ScreenTitle>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        <Txt color="textMuted">
          {url
            ? url
            : 'Placeholder. The published policy will open here once its public URL is set in the admin dashboard (Settings → Privacy policy link).'}
        </Txt>
      </ScrollView>
    </View>
  );
}
