import { Linking, View } from 'react-native';

import { useT } from '@/hooks/ui';
import { siteOrigin } from '@/state/auth';

import { PrimaryButton } from './chrome';
import { Txt } from './Txt';

// shortcut: the phone app opens the website's recorder, add an in-app camera (expo-camera) when the first phone build is made
export function Recorder() {
  const t = useT();
  return (
    <View style={{ padding: 16, gap: 12 }}>
      <Txt color="textMuted">{t('recordIntro')}</Txt>
      <PrimaryButton label={t('openCamera')} onPress={() => void Linking.openURL(`${siteOrigin()}/record`)} />
    </View>
  );
}
