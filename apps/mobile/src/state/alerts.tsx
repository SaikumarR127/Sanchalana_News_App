import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Txt } from '@/components/Txt';
import { useT, useTheme } from '@/hooks/ui';
import { openSystemSettings, requestPushPermission } from '@/services/push';
import { radius } from '@/theme/colors';

import { useAppState } from './app-state';

type Ctx = {
  /** Opens our own pre-prompt; the system prompt only follows if the user taps Allow. */
  enableAlerts: () => void;
  disableAlerts: () => void;
};

const AlertsContext = createContext<Ctx | null>(null);

type Step = 'closed' | 'ask' | 'blocked';

export function AlertsProvider({ children }: { children: ReactNode }) {
  const { set } = useAppState();
  const { c } = useTheme();
  const t = useT();
  const [step, setStep] = useState<Step>('closed');

  const allow = useCallback(async () => {
    const result = await requestPushPermission();
    if (result === 'granted') {
      set({ alertsEnabled: true });
      setStep('closed');
    } else {
      set({ alertsEnabled: false });
      setStep('blocked');
    }
  }, [set]);

  const value = useMemo<Ctx>(
    () => ({
      enableAlerts: () => setStep('ask'),
      disableAlerts: () => set({ alertsEnabled: false }),
    }),
    [set],
  );

  return (
    <AlertsContext.Provider value={value}>
      {children}
      <Modal transparent visible={step !== 'closed'} animationType="fade" onRequestClose={() => setStep('closed')}>
        <View style={[styles.backdrop, { backgroundColor: c.overlay }]}>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={[styles.icon, { backgroundColor: c.accent }]}>
              <Ionicons name={step === 'blocked' ? 'notifications-off' : 'notifications'} size={22} color="#fff" />
            </View>
            {step === 'ask' ? (
              <>
                <Txt size={18} weight="700" style={styles.center}>
                  {t('prePromptTitle')}
                </Txt>
                <Txt color="textMuted" style={styles.center}>
                  {t('prePromptBody')}
                </Txt>
                <Pressable style={[styles.primary, { backgroundColor: c.accent }]} onPress={allow}>
                  <Txt weight="700" color="accentText">
                    {t('allow')}
                  </Txt>
                </Pressable>
                <Pressable style={styles.secondary} onPress={() => setStep('closed')}>
                  <Txt color="textMuted">{t('notNow')}</Txt>
                </Pressable>
              </>
            ) : (
              <>
                <Txt color="textMuted" style={styles.center}>
                  {t('permissionDenied')}
                </Txt>
                <Pressable
                  style={[styles.primary, { backgroundColor: c.accent }]}
                  onPress={() => {
                    openSystemSettings();
                    setStep('closed');
                  }}>
                  <Txt weight="700" color="accentText">
                    {t('openSettings')}
                  </Txt>
                </Pressable>
                <Pressable style={styles.secondary} onPress={() => setStep('closed')}>
                  <Txt color="textMuted">{t('cancel')}</Txt>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </AlertsContext.Provider>
  );
}

export function useAlerts() {
  const ctx = useContext(AlertsContext);
  if (!ctx) throw new Error('useAlerts must be used inside AlertsProvider');
  return ctx;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 22,
    gap: 12,
    alignItems: 'stretch',
  },
  icon: {
    alignSelf: 'center',
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  primary: { marginTop: 6, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  secondary: { height: 40, alignItems: 'center', justifyContent: 'center' },
});
