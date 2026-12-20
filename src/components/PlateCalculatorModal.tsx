import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { COLORS, RADIUS, SPACING } from '../theme/colors';
import {
  BAR_WEIGHT_OPTIONS,
  calculatePlateLoadout,
  QUICK_TARGET_WEIGHTS,
} from '../utils/plateCalculator';
import { formatKg, parseNumber } from '../utils/workoutStats';

interface PlateCalculatorModalProps {
  visible: boolean;
  initialWeightKg?: number;
  initialBarKg?: number;
  exerciseTitle?: string;
  onApplyWeight?: (weightKg: number) => void;
  onClose: () => void;
}

interface BodyProps {
  initialWeightKg: number;
  initialBarKg: number;
  exerciseTitle?: string;
  onApplyWeight?: (weightKg: number) => void;
  onClose: () => void;
}

const SVG_HEIGHT = 112;

function PlateCalculatorBody({
  initialWeightKg,
  initialBarKg,
  exerciseTitle,
  onApplyWeight,
  onClose,
}: BodyProps) {
  const [weightText, setWeightText] = useState<string>(() =>
    formatKg(initialWeightKg > 0 ? initialWeightKg : 60)
  );
  const [barKg, setBarKg] = useState<number>(initialBarKg);
  const [include25Kg, setInclude25Kg] = useState<boolean>(false);
  const [svgWidth, setSvgWidth] = useState<number>(280);

  const targetKg = parseNumber(weightText);

  const loadout = useMemo(
    () => calculatePlateLoadout(targetKg, barKg, include25Kg),
    [targetKg, barKg, include25Kg]
  );

  const stepWeight = (delta: number) => {
    const base = targetKg > 0 ? targetKg : barKg || 20;
    const next = Math.max(0, Math.min(600, Math.round((base + delta) * 100) / 100));
    setWeightText(formatKg(next));
  };

  // Precompute SVG plate positions along the right loading sleeve
  const plateRects = useMemo(() => {
    const maxVisible = loadout.flatPlatesPerSide.slice(0, 10);
    const maxH = SVG_HEIGHT - 16;
    const centerY = SVG_HEIGHT / 2;
    const rects: {
      key: string;
      x: number;
      y: number;
      w: number;
      h: number;
      spec: (typeof maxVisible)[number];
    }[] = [];
    let nextX = 58; // starts right after collar

    for (let idx = 0; idx < maxVisible.length; idx += 1) {
      const spec = maxVisible[idx];
      const h = Math.round(maxH * spec.heightRatio);
      const y = Math.round(centerY - h / 2);
      const w = spec.thicknessPx;
      rects.push({
        key: `plate-${idx}-${spec.weightKg}`,
        x: nextX,
        y,
        w,
        h,
        spec,
      });
      nextX += w + 3;
    }

    return rects;
  }, [loadout.flatPlatesPerSide]);

  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
        <View style={styles.headerRow}>
          <View style={styles.headerTitleCol}>
            <View style={styles.titleRow}>
              <Ionicons name="disc-outline" size={21} color={COLORS.accent} />
              <Text style={styles.title}>Калкулатор за дискове</Text>
            </View>
            {exerciseTitle ? (
              <Text style={styles.exerciseSub} numberOfLines={1}>
                {exerciseTitle}
              </Text>
            ) : null}
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={22} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollBody}
        >
          {/* Target Weight Input + Steppers */}
          <Text style={styles.sectionLabel}>ОБЩО ТЕГЛО (КГ)</Text>
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => stepWeight(-5)}
              style={styles.stepSmallBtn}
            >
              <Text style={styles.stepSmallText}>−5</Text>
            </Pressable>
            <Pressable
              onPress={() => stepWeight(-2.5)}
              style={styles.stepSmallBtn}
            >
              <Text style={styles.stepSmallText}>−2.5</Text>
            </Pressable>

            <View style={styles.inputWrap}>
              <TextInput
                value={weightText}
                onChangeText={setWeightText}
                keyboardType="decimal-pad"
                selectTextOnFocus
                placeholder="60"
                placeholderTextColor={COLORS.textMuted}
                style={styles.weightInput}
                selectionColor={COLORS.accent}
                maxLength={6}
              />
              <Text style={styles.weightUnit}>кг</Text>
            </View>

            <Pressable
              onPress={() => stepWeight(2.5)}
              style={styles.stepSmallBtn}
            >
              <Text style={styles.stepSmallText}>+2.5</Text>
            </Pressable>
            <Pressable
              onPress={() => stepWeight(5)}
              style={styles.stepSmallBtn}
            >
              <Text style={styles.stepSmallText}>+5</Text>
            </Pressable>
          </View>

          {/* Quick Weight Presets */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetRow}
            keyboardShouldPersistTaps="handled"
          >
            {QUICK_TARGET_WEIGHTS.map((w) => {
              const active = Math.abs(targetKg - w) < 0.01;
              return (
                <Pressable
                  key={w}
                  onPress={() => setWeightText(String(w))}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextActive,
                    ]}
                  >
                    {w} кг
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Bar Type Selector */}
          <Text style={styles.sectionLabel}>ТЕГЛО НА ЛОСТА</Text>
          <View style={styles.barGrid}>
            {BAR_WEIGHT_OPTIONS.map((opt) => {
              const active = barKg === opt.weightKg;
              return (
                <Pressable
                  key={opt.weightKg}
                  onPress={() => setBarKg(opt.weightKg)}
                  style={[styles.barOption, active && styles.barOptionActive]}
                >
                  <Text
                    style={[
                      styles.barOptionKg,
                      active && styles.barOptionKgActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <Text style={styles.barOptionSub} numberOfLines={1}>
                    {opt.subtitle}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Visual Barbell Sleeve SVG */}
          <View
            style={styles.visualCard}
            onLayout={(e) => {
              const w = Math.round(e.nativeEvent.layout.width - 24);
              if (w > 120 && w !== svgWidth) setSvgWidth(w);
            }}
          >
            <View style={styles.visualHeader}>
              <Text style={styles.visualTitle}>НА ЕДНАТА СТРАНА</Text>
              <Text style={styles.perSideBadge}>
                {formatKg(loadout.perSideKg)} кг / страна
              </Text>
            </View>

            <Svg width={svgWidth} height={SVG_HEIGHT}>
              {/* Inner Bar Shaft */}
              <Rect
                x={4}
                y={SVG_HEIGHT / 2 - 5}
                width={42}
                height={10}
                rx={3}
                fill="#64748B"
              />
              {/* Collar Stop */}
              <Rect
                x={44}
                y={SVG_HEIGHT / 2 - 15}
                width={11}
                height={30}
                rx={3}
                fill="#94A3B8"
              />
              {/* Outer Loading Sleeve */}
              <Rect
                x={55}
                y={SVG_HEIGHT / 2 - 8}
                width={Math.max(60, svgWidth - 62)}
                height={16}
                rx={4}
                fill="#334155"
              />

              {/* Stacked Olympic Plates */}
              {plateRects.map((item) => (
                <React.Fragment key={item.key}>
                  <Rect
                    x={item.x}
                    y={item.y}
                    width={item.w}
                    height={item.h}
                    rx={4}
                    fill={item.spec.color}
                  />
                  {item.w >= 13 ? (
                    <SvgText
                      x={item.x + item.w / 2}
                      y={SVG_HEIGHT / 2 + 3.5}
                      fill={item.spec.textColor}
                      fontSize={8.5}
                      fontWeight="900"
                      textAnchor="middle"
                    >
                      {formatKg(item.spec.weightKg)}
                    </SvgText>
                  ) : null}
                </React.Fragment>
              ))}
            </Svg>

            {loadout.belowBarWeight ? (
              <Text style={styles.warningHint}>
                Въведеното тегло ({formatKg(targetKg)} кг) е по-малко от лоста (
                {barKg} кг).
              </Text>
            ) : loadout.platesPerSide.length === 0 ? (
              <Text style={styles.emptyPlateHint}>
                Само празен лост ({barKg} кг) — без дискове.
              </Text>
            ) : (
              <View style={styles.plateChipsWrap}>
                {loadout.platesPerSide.map((p) => (
                  <View key={p.weightKg} style={styles.plateCountChip}>
                    <View
                      style={[
                        styles.plateColorDot,
                        { backgroundColor: p.spec.color },
                      ]}
                    />
                    <Text style={styles.plateCountText}>
                      {p.count} × {formatKg(p.weightKg)} кг
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {loadout.remainderKg > 0 ? (
              <Text style={styles.warningHint}>
                Най-близко възможно: {formatKg(loadout.achievedWeightKg)} кг
                (остатък {formatKg(loadout.remainderKg)} кг — мин. стъпка 2.5
                кг).
              </Text>
            ) : null}
          </View>

          {/* 25 kg Plates Toggle */}
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>
              Залата разполага с 25 кг червени дискове
            </Text>
            <Switch
              value={include25Kg}
              onValueChange={setInclude25Kg}
              trackColor={{ false: COLORS.border, true: COLORS.accentBorder }}
              thumbColor={include25Kg ? COLORS.accent : COLORS.textMuted}
            />
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footerRow}>
          {onApplyWeight && loadout.achievedWeightKg > 0 ? (
            <>
              <Pressable onPress={onClose} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Затвори</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onApplyWeight(loadout.achievedWeightKg);
                  onClose();
                }}
                style={styles.primaryBtn}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={COLORS.accentText}
                />
                <Text style={styles.primaryBtnText}>
                  Приложи {formatKg(loadout.achievedWeightKg)} кг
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
  );
}

export function PlateCalculatorModal({
  visible,
  initialWeightKg = 60,
  initialBarKg = 20,
  exerciseTitle,
  onApplyWeight,
  onClose,
}: PlateCalculatorModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      {visible ? (
        <PlateCalculatorBody
          initialWeightKg={initialWeightKg}
          initialBarKg={initialBarKg}
          exerciseTitle={exerciseTitle}
          onApplyWeight={onApplyWeight}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  headerTitleCol: {
    flex: 1,
    gap: 2,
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
  exerciseSub: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  scrollBody: {
    gap: SPACING.sm,
    paddingBottom: 4,
  },
  sectionLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepSmallBtn: {
    height: 44,
    paddingHorizontal: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSmallText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '800',
  },
  inputWrap: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.sm,
  },
  weightInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    paddingVertical: 0,
  },
  weightUnit: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  presetRow: {
    gap: 6,
    paddingVertical: 2,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  presetChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  presetText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  presetTextActive: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
  barGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  barOption: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 2,
  },
  barOptionActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
  },
  barOptionKg: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  barOptionKgActive: {
    color: COLORS.accent,
  },
  barOptionSub: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    fontWeight: '600',
  },
  visualCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.xs,
    marginTop: 2,
  },
  visualHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  visualTitle: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  perSideBadge: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  plateChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  plateCountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  plateColorDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  plateCountText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  emptyPlateHint: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  warningHint: {
    color: COLORS.carbs,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
  },
  switchLabel: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  secondaryBtn: {
    height: 46,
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
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnFull: {
    flex: 1,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: COLORS.accentText,
    fontSize: 14.5,
    fontWeight: '800',
  },
});
