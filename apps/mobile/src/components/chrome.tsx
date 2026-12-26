// Screen chrome: back bar, settings rows, pill buttons.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { useT, useTheme } from '@/hooks/ui';
import { radius } from '@/theme/colors';

import { Txt } from './Txt';

export function BackBar({ tag, right }: { tag?: string; right?: ReactNode }) {
  const { c } = useTheme();
  const t = useT();
  return (
    <View style={styles.backBar}>
      <Pressable
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={styles.backBtn}>
        <Ionicons name="chevron-back" size={16} color={c.chip} />
        <Txt size={13} weight="600" color="chip" fixed>
          {t('back')}
        </Txt>
      </Pressable>
      {tag ? (
        <View style={[styles.tag, { backgroundColor: c.chip }]}>
          <Txt size={11} weight="700" color="chipText" fixed>
            {tag}
          </Txt>
        </View>
      ) : null}
      <View style={{ flex: 1 }} />
      {right}
    </View>
  );
}

export function ScreenTitle({ children }: { children: ReactNode }) {
  return (
    <Txt size={20} weight="800" style={{ paddingHorizontal: 16, marginBottom: 12 }}>
      {children}
    </Txt>
  );
}

type RowProps = {
  label: string;
  onPress?: () => void;
  value?: ReactNode;
  chevron?: boolean;
  danger?: boolean;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
};

export function SettingsRow({ label, onPress, value, chevron, danger, toggle }: RowProps) {
  const { c } = useTheme();
  return (
    <Pressable
      disabled={!onPress && !toggle}
      onPress={toggle ? () => toggle.onChange(!toggle.value) : onPress}
      accessibilityRole={toggle ? 'switch' : 'button'}
      accessibilityState={toggle ? { checked: toggle.value } : undefined}
      style={({ pressed }) => [styles.row, { borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
      <Txt size={14} weight="500" color={danger ? 'danger' : 'text'} style={{ flex: 1 }}>
        {label}
      </Txt>
      {value}
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onChange}
          trackColor={{ false: c.border, true: c.accent }}
          thumbColor="#fff"
        />
      ) : null}
      {chevron ? <Ionicons name="chevron-forward" size={16} color={c.textFaint} /> : null}
    </Pressable>
  );
}

export function PillButton({
  icon,
  label,
  onPress,
  active,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-pressed={active}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: active ? c.chip : c.border,
          backgroundColor: active ? c.chip : c.surface,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <Ionicons name={icon} size={15} color={active ? c.chipText : c.text} />
      <Txt size={13} weight="600" color={active ? 'chipText' : 'text'} fixed>
        {label}
      </Txt>
    </Pressable>
  );
}

export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: c.accent, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}>
      <Txt size={15} weight="700" color="accentText" fixed>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  tag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  primary: { height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
