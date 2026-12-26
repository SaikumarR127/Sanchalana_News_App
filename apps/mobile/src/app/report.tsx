import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/chrome';
import { Txt } from '@/components/Txt';
import { reportContent } from '@/data/api';
import type { ContentRef } from '@/data/types';
import { useT, useTheme } from '@/hooks/ui';
import { radius } from '@/theme/colors';

// Play Store news policy: a way to report content and request corrections.
export default function ReportScreen() {
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ type?: ContentRef['type']; id?: string }>();
  const reasons = t('reportReasons').split('|');
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');

  // Optimistic: thank the reader at once; if the send fails, bring the form back (still filled in) with the error.
  const submit = () => {
    if (!reason || !params.id) return;
    setState('done');
    reportContent({ target: { type: params.type ?? 'article', id: params.id }, reason, details }).catch(() =>
      setState('failed'),
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + 8 }}>
      <View style={styles.top}>
        <Txt size={18} weight="800" style={{ flex: 1 }}>
          {t('reportTitle')}
        </Txt>
        <Pressable hitSlop={10} onPress={() => router.back()} accessibilityLabel={t('cancel')}>
          <Ionicons name="close" size={24} color={c.text} />
        </Pressable>
      </View>
      {state === 'done' ? (
        <View style={styles.done}>
          <Ionicons name="checkmark-circle" size={48} color={c.chip} />
          <Txt style={{ textAlign: 'center' }}>{t('reportThanks')}</Txt>
          <View style={{ alignSelf: 'stretch', marginTop: 12 }}>
            <PrimaryButton label={t('back')} onPress={() => router.back()} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
          <Txt color="textMuted">{t('reportBody')}</Txt>
          {reasons.map((r) => {
            const active = r === reason;
            return (
              <Pressable
                key={r}
                onPress={() => setReason(r)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.option, { borderColor: active ? c.chip : c.border, backgroundColor: c.surface }]}>
                <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={18} color={active ? c.chip : c.textFaint} />
                <Txt>{r}</Txt>
              </Pressable>
            );
          })}
          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder={t('reportDetails')}
            placeholderTextColor={c.textFaint}
            multiline
            style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
          />
          {state === 'failed' ? (
            <Txt size={13} color="accent">
              {t('reportFailed')}
            </Txt>
          ) : null}
          <PrimaryButton label={t('submit')} onPress={submit} disabled={!reason} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, borderWidth: 1 },
  input: { minHeight: 96, borderRadius: radius.md, borderWidth: 1, padding: 12, fontSize: 14, textAlignVertical: 'top' },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
});
