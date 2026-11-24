import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { COLORS, RADIUS, SPACING } from '../theme/colors';

interface StepperInputProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step?: number;
  allowDecimal?: boolean;
  onChange: (nextValue: number) => void;
  helperText?: string;
}

export function StepperInput({
  label,
  value,
  unit,
  min,
  max,
  step = 1,
  allowDecimal = false,
  onChange,
  helperText,
}: StepperInputProps) {
  const clamp = (val: number) => {
    const rounded = allowDecimal ? Math.round(val * 10) / 10 : Math.round(val);
    return Math.max(min, Math.min(max, rounded));
  };

  const handleTextChange = (text: string) => {
    const cleaned = allowDecimal
      ? text.replace(',', '.').replace(/[^0-9.]/g, '')
      : text.replace(/[^0-9]/g, '');
    if (!cleaned) {
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    onChange(clamp(value));
  };

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
      </View>
      <View style={styles.controlRow}>
        <Pressable
          onPress={() => onChange(clamp(value - step))}
          style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
          accessibilityLabel={`Намали ${label}`}
        >
          <Ionicons name="remove" size={22} color={COLORS.text} />
        </Pressable>

        <View style={styles.inputBox}>
          <TextInput
            value={String(value)}
            onChangeText={handleTextChange}
            onBlur={handleBlur}
            keyboardType={allowDecimal ? 'decimal-pad' : 'number-pad'}
            style={styles.input}
            selectionColor={COLORS.accent}
            maxLength={6}
          />
          <Text style={styles.unit}>{unit}</Text>
        </View>

        <Pressable
          onPress={() => onChange(clamp(value + step))}
          style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
          accessibilityLabel={`Увеличи ${label}`}
        >
          <Ionicons name="add" size={22} color={COLORS.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.sm,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  helper: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  stepBtn: {
    width: 48,
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPressed: {
    backgroundColor: COLORS.surfacePressed,
    borderColor: COLORS.accentBorder,
  },
  inputBox: {
    flex: 1,
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    gap: 6,
  },
  input: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    minWidth: 56,
  },
  unit: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});
