import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import {
  clampRestSeconds,
  formatRestClock,
  formatRestPresetLabel,
  MAX_REST_SECONDS,
  MIN_REST_SECONDS,
  REST_TIMER_PRESETS,
} from '../utils/customExercise';

interface RestTimerSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  /** Provided when opened inside an active workout to start/restart countdown immediately. */
  onStartNow?: (seconds: number) => void;
}

export function RestTimerSettingsModal({
  visible,
  onClose,
  onStartNow,
}: RestTimerSettingsModalProps) {
  const restTimerSeconds = useFitnessStore((s) => s.restTimerSeconds);
  const autoStartRestTimer = useFitnessStore((s) => s.autoStartRestTimer);
  const setRestTimerSeconds = useFitnessStore((s) => s.setRestTimerSeconds);
  const setAutoStartRestTimer = useFitnessStore((s) => s.setAutoStartRestTimer);

  const stepSeconds = (delta: number) => {
    setRestTimerSeconds(clampRestSeconds(restTimerSeconds + delta));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <Ionicons name="timer-outline" size={21} color={COLORS.accent} />
              <Text style={styles.title}>Таймер за почивка</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            Избери стандартната продължителност на почивката между сериите.
          </Text>

          {/* Big Stepper Clock */}
          <View style={styles.clockCard}>
            <Pressable
              onPress={() => stepSeconds(-15)}
              disabled={restTimerSeconds <= MIN_REST_SECONDS}
              style={[
                styles.stepBtn,
                restTimerSeconds <= MIN_REST_SECONDS && styles.btnDisabled,
              ]}
            >
              <Text style={styles.stepBtnText}>−15с</Text>
            </Pressable>

            <View style={styles.clockCenter}>
              <Text style={styles.clockValue}>
                {formatRestClock(restTimerSeconds)}
              </Text>
              <Text style={styles.clockUnit}>{restTimerSeconds} секунди</Text>
            </View>

            <Pressable
              onPress={() => stepSeconds(15)}
              disabled={restTimerSeconds >= MAX_REST_SECONDS}
              style={[
                styles.stepBtn,
                restTimerSeconds >= MAX_REST_SECONDS && styles.btnDisabled,
              ]}
            >
              <Text style={styles.stepBtnText}>+15с</Text>
            </Pressable>
          </View>

          {/* Quick Presets */}
          <Text style={styles.sectionLabel}>БЪРЗ ИЗБОР</Text>
          <View style={styles.presetGrid}>
            {REST_TIMER_PRESETS.map((preset) => {
              const active = restTimerSeconds === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setRestTimerSeconds(preset)}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextActive,
                    ]}
                  >
                    {formatRestPresetLabel(preset)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Auto-start Switch */}
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={styles.switchTitle}>
                Автоматичен старт след серия
              </Text>
              <Text style={styles.switchHint}>
                Стартира обратното броене веднага щом отметнеш серия
              </Text>
            </View>
            <Switch
              value={autoStartRestTimer}
              onValueChange={setAutoStartRestTimer}
              trackColor={{ false: COLORS.border, true: COLORS.accentBorder }}
              thumbColor={autoStartRestTimer ? COLORS.accent : COLORS.textMuted}
            />
          </View>

          {/* Footer Buttons */}
          <View style={styles.footerRow}>
            {onStartNow ? (
              <>
                <Pressable onPress={onClose} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Затвори</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onStartNow(restTimerSeconds);
                    onClose();
                  }}
                  style={styles.primaryBtn}
                >
                  <Ionicons name="play" size={16} color={COLORS.accentText} />
                  <Text style={styles.primaryBtnText}>
                    Стартирай ({formatRestClock(restTimerSeconds)})
                  </Text>
                </Pressable>
              </>
            ) : (
              <Pressable onPress={onClose} style={styles.primaryBtnFull}>
                <Text style={styles.primaryBtnText}>Готово</Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  clockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  stepBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  clockCenter: {
    alignItems: 'center',
    gap: 2,
  },
  clockValue: {
    color: COLORS.accent,
    fontSize: 32,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  clockUnit: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  sectionLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    minWidth: 58,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  presetText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  presetTextActive: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  switchTextCol: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  switchHint: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
  },
  footerRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 2,
  },
  secondaryBtn: {
    height: 48,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnFull: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: COLORS.accentText,
    fontSize: 15,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.35,
  },
});
