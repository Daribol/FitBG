import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { useTodayDate } from '../hooks/useTodayDate';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type {
  BodyMeasurementEntry,
  BodyMeasurementField,
} from '../types/fitness';
import {
  computeMeasurementChartGeometry,
  extractMeasurementSeries,
  getLatestFieldValues,
  getMeasurementDeltaColor,
  MEASUREMENT_FIELDS,
  parseCmInput,
  sortMeasurementEntries,
  summarizeMeasurementSeries,
} from '../utils/measurementStats';
import {
  formatDateKeyShortBg,
  getDateKeyOffset,
} from '../utils/nutritionCalculator';

const QUICK_DAY_OFFSETS = [0, -1, -2, -3, -4, -5, -6];
const CHART_HEIGHT = 176;

type DraftInputs = Record<BodyMeasurementField, string>;

const EMPTY_DRAFT: DraftInputs = {
  waistCm: '',
  chestCm: '',
  armCm: '',
  thighCm: '',
  hipsCm: '',
  calfCm: '',
};

export function BodyMeasurementsCard() {
  const profile = useFitnessStore((s) => s.profile);
  const bodyMeasurements = useFitnessStore((s) => s.bodyMeasurements);
  const logBodyMeasurement = useFitnessStore((s) => s.logBodyMeasurement);
  const removeBodyMeasurement = useFitnessStore((s) => s.removeBodyMeasurement);
  const { todayKey } = useTodayDate();

  const sortedAll = useMemo(
    () => sortMeasurementEntries(bodyMeasurements ?? []),
    [bodyMeasurements]
  );

  const latestByField = useMemo(
    () => getLatestFieldValues(sortedAll),
    [sortedAll]
  );

  const [loggerOpen, setLoggerOpen] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [draft, setDraft] = useState<DraftInputs>(EMPTY_DRAFT);
  const [noteText, setNoteText] = useState<string>('');
  const [activeField, setActiveField] =
    useState<BodyMeasurementField>('waistCm');
  const [selectedPointDate, setSelectedPointDate] = useState<string | null>(
    null
  );
  const [showAllHistory, setShowAllHistory] = useState<boolean>(false);
  const [chartWidth, setChartWidth] = useState<number>(300);

  const activeFieldMeta = useMemo(
    () =>
      MEASUREMENT_FIELDS.find((f) => f.key === activeField) ??
      MEASUREMENT_FIELDS[0],
    [activeField]
  );

  const series = useMemo(
    () => extractMeasurementSeries(sortedAll, activeField),
    [sortedAll, activeField]
  );

  const summary = useMemo(() => summarizeMeasurementSeries(series), [series]);

  const geometry = useMemo(
    () => computeMeasurementChartGeometry(series, chartWidth, CHART_HEIGHT),
    [series, chartWidth]
  );

  const activePoint = useMemo(() => {
    if (geometry.points.length === 0) return null;
    if (selectedPointDate) {
      const found = geometry.points.find((p) => p.date === selectedPointDate);
      if (found) return found;
    }
    return geometry.points[geometry.points.length - 1];
  }, [geometry.points, selectedPointDate]);

  const openLoggerForDate = (dateKey: string) => {
    const existing = sortedAll.find((e) => e.date === dateKey);
    setSelectedDate(dateKey);
    setDraft({
      waistCm: existing?.waistCm !== undefined ? String(existing.waistCm) : '',
      chestCm: existing?.chestCm !== undefined ? String(existing.chestCm) : '',
      armCm: existing?.armCm !== undefined ? String(existing.armCm) : '',
      thighCm: existing?.thighCm !== undefined ? String(existing.thighCm) : '',
      hipsCm: existing?.hipsCm !== undefined ? String(existing.hipsCm) : '',
      calfCm: existing?.calfCm !== undefined ? String(existing.calfCm) : '',
    });
    setNoteText(existing?.note ?? '');
    setLoggerOpen(true);
  };

  const parsedEntryPreview = useMemo(() => {
    const next: Omit<BodyMeasurementEntry, 'date' | 'updatedAt'> = {
      waistCm: parseCmInput(draft.waistCm),
      chestCm: parseCmInput(draft.chestCm),
      armCm: parseCmInput(draft.armCm),
      thighCm: parseCmInput(draft.thighCm),
      hipsCm: parseCmInput(draft.hipsCm),
      calfCm: parseCmInput(draft.calfCm),
      note: noteText.trim() || undefined,
    };
    const validCount = MEASUREMENT_FIELDS.filter(
      (f) => next[f.key] !== undefined
    ).length;
    return { next, validCount };
  }, [draft, noteText]);

  const handleSave = () => {
    if (parsedEntryPreview.validCount === 0) return;
    logBodyMeasurement({
      date: selectedDate,
      ...parsedEntryPreview.next,
    });
    // Switch chart to the first saved field if current activeField wasn't entered and has no data
    if (
      parsedEntryPreview.next[activeField] === undefined &&
      series.length === 0
    ) {
      const firstEntered = MEASUREMENT_FIELDS.find(
        (f) => parsedEntryPreview.next[f.key] !== undefined
      );
      if (firstEntered) setActiveField(firstEntered.key);
    }
    setSelectedPointDate(selectedDate);
    setLoggerOpen(false);
  };

  const historyDesc = useMemo(() => [...sortedAll].reverse(), [sortedAll]);
  const visibleHistory = showAllHistory ? historyDesc : historyDesc.slice(0, 4);
  const gradId = `measAreaGrad-${activeField}`;

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="body-outline" size={19} color={COLORS.accent} />
          <Text style={styles.cardTitle}>Телесни обиколки</Text>
        </View>

        <Pressable
          onPress={() => {
            if (loggerOpen) {
              setLoggerOpen(false);
            } else {
              openLoggerForDate(todayKey);
            }
          }}
          style={({ pressed }) => [
            styles.addBtn,
            loggerOpen && styles.addBtnClose,
            pressed && styles.btnPressed,
          ]}
        >
          <Ionicons
            name={loggerOpen ? 'close' : 'add'}
            size={16}
            color={loggerOpen ? COLORS.textSecondary : COLORS.accentText}
          />
          <Text
            style={[
              styles.addBtnText,
              loggerOpen && { color: COLORS.textSecondary },
            ]}
          >
            {loggerOpen ? 'Затвори' : 'Запиши'}
          </Text>
        </Pressable>
      </View>

      {/* Expandable Logger */}
      {loggerOpen ? (
        <View style={styles.loggerBox}>
          <Text style={styles.loggerLabel}>ИЗБЕРИ ДЕН</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateChipRow}
            keyboardShouldPersistTaps="handled"
          >
            {QUICK_DAY_OFFSETS.map((offset) => {
              const dKey = getDateKeyOffset(offset, todayKey);
              const active = selectedDate === dKey;
              const shortLabel =
                offset === 0
                  ? 'Днес'
                  : offset === -1
                    ? 'Вчера'
                    : formatDateKeyShortBg(dKey);
              return (
                <Pressable
                  key={dKey}
                  onPress={() => openLoggerForDate(dKey)}
                  style={[styles.dateChip, active && styles.dateChipActive]}
                >
                  <Text
                    style={[
                      styles.dateChipText,
                      active && styles.dateChipTextActive,
                    ]}
                  >
                    {shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.loggerLabel}>
            ОБИКОЛКИ В САНТИМЕТРИ (ПОПЪЛНИ ИЗМЕРЕНИТЕ)
          </Text>
          <View style={styles.fieldsGrid}>
            {MEASUREMENT_FIELDS.map((field) => {
              const lastVal = latestByField[field.key];
              return (
                <View key={field.key} style={styles.fieldCell}>
                  <Text style={styles.fieldCellLabel}>{field.shortLabel}</Text>
                  <View style={styles.cmInputWrap}>
                    <TextInput
                      value={draft[field.key]}
                      onChangeText={(v) =>
                        setDraft((prev) => ({ ...prev, [field.key]: v }))
                      }
                      keyboardType="decimal-pad"
                      placeholder={
                        lastVal !== undefined
                          ? String(lastVal)
                          : field.placeholder
                      }
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.cmInput}
                      selectionColor={COLORS.accent}
                      maxLength={5}
                    />
                    <Text style={styles.cmUnit}>см</Text>
                  </View>
                </View>
              );
            })}
          </View>

          <TextInput
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Бележка по избор (напр. сутрин на гладно)"
            placeholderTextColor={COLORS.textMuted}
            style={styles.noteInput}
            selectionColor={COLORS.accent}
            maxLength={50}
          />

          <Pressable
            onPress={handleSave}
            disabled={parsedEntryPreview.validCount === 0}
            style={({ pressed }) => [
              styles.saveBtn,
              parsedEntryPreview.validCount === 0 && styles.btnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="checkmark-circle"
              size={19}
              color={COLORS.accentText}
            />
            <Text style={styles.saveBtnText}>
              Запази за{' '}
              {selectedDate === todayKey
                ? 'днес'
                : formatDateKeyShortBg(selectedDate)}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Body Site Selector Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.siteChipsRow}
      >
        {MEASUREMENT_FIELDS.map((field) => {
          const active = activeField === field.key;
          const latestVal = latestByField[field.key];
          return (
            <Pressable
              key={field.key}
              onPress={() => {
                setActiveField(field.key);
                setSelectedPointDate(null);
              }}
              style={[
                styles.siteChip,
                active && {
                  backgroundColor: COLORS.surfaceElevated,
                  borderColor: field.color,
                },
              ]}
            >
              <View
                style={[styles.siteDot, { backgroundColor: field.color }]}
              />
              <Text
                style={[
                  styles.siteChipText,
                  active && { color: COLORS.text, fontWeight: '800' },
                ]}
              >
                {field.shortLabel}
                {latestVal !== undefined ? ` · ${latestVal}` : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* KPI Strip for Active Site */}
      {summary ? (
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Начало</Text>
            <Text style={styles.kpiVal}>{summary.startCm} см</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Текущо</Text>
            <Text style={[styles.kpiVal, { color: activeFieldMeta.color }]}>
              {summary.latestCm} см
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Промяна</Text>
            <Text
              style={[
                styles.kpiVal,
                {
                  color: getMeasurementDeltaColor(
                    activeField,
                    summary.deltaCm,
                    profile.goal
                  ),
                },
              ]}
            >
              {summary.deltaCm > 0 ? '+' : ''}
              {summary.deltaCm} см
            </Text>
          </View>
        </View>
      ) : null}

      {/* Interactive SVG Chart or Empty State */}
      <View
        style={styles.chartContainer}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 60 && w !== chartWidth) setChartWidth(w);
        }}
      >
        {series.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons
              name="resize-outline"
              size={26}
              color={COLORS.textMuted}
            />
            <Text style={styles.emptyTitle}>
              Няма записани измервания за „{activeFieldMeta.label}“
            </Text>
            <Text style={styles.emptySub}>
              Следи промяната в талията, гърдите, ръцете и бедрата в сантиметри.
            </Text>
            {!loggerOpen ? (
              <Pressable
                onPress={() => openLoggerForDate(todayKey)}
                style={styles.emptyCtaBtn}
              >
                <Text style={styles.emptyCtaText}>+ Добави обиколки</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {activePoint ? (
              <View style={styles.calloutRow}>
                <View
                  style={[
                    styles.calloutDot,
                    { backgroundColor: activeFieldMeta.color },
                  ]}
                />
                <Text style={styles.calloutText}>
                  {activePoint.date === todayKey
                    ? 'Днес'
                    : formatDateKeyShortBg(activePoint.date)}{' '}
                  · {activeFieldMeta.shortLabel}{' '}
                  <Text
                    style={[
                      styles.calloutValue,
                      { color: activeFieldMeta.color },
                    ]}
                  >
                    {activePoint.valueCm} см
                  </Text>
                  {activePoint.note ? ` · ${activePoint.note}` : ''}
                </Text>
              </View>
            ) : null}

            <Svg width={chartWidth} height={CHART_HEIGHT}>
              <Defs>
                <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <Stop
                    offset="0%"
                    stopColor={activeFieldMeta.color}
                    stopOpacity="0.3"
                  />
                  <Stop
                    offset="100%"
                    stopColor={activeFieldMeta.color}
                    stopOpacity="0.0"
                  />
                </LinearGradient>
              </Defs>

              {geometry.yTicks.map((tick, idx) => (
                <React.Fragment key={`mtick-${idx}`}>
                  <Line
                    x1={42}
                    y1={tick.y}
                    x2={chartWidth - 12}
                    y2={tick.y}
                    stroke={COLORS.border}
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />
                  <SvgText
                    x={4}
                    y={tick.y + 4}
                    fill={COLORS.textMuted}
                    fontSize={10}
                    fontWeight="600"
                  >
                    {tick.value}
                  </SvgText>
                </React.Fragment>
              ))}

              {geometry.areaPath ? (
                <Path d={geometry.areaPath} fill={`url(#${gradId})`} />
              ) : null}
              {geometry.linePath && geometry.points.length >= 2 ? (
                <Path
                  d={geometry.linePath}
                  fill="none"
                  stroke={activeFieldMeta.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}

              {geometry.points.length >= 1 ? (
                <SvgText
                  x={
                    geometry.points.length === 1 ? geometry.points[0].x : 42
                  }
                  y={CHART_HEIGHT - 6}
                  fill={COLORS.textMuted}
                  fontSize={10}
                  fontWeight="600"
                  textAnchor={geometry.points.length === 1 ? 'middle' : 'start'}
                >
                  {formatDateKeyShortBg(geometry.points[0].date)}
                </SvgText>
              ) : null}
              {geometry.points.length >= 2 ? (
                <SvgText
                  x={chartWidth - 12}
                  y={CHART_HEIGHT - 6}
                  fill={COLORS.textMuted}
                  fontSize={10}
                  fontWeight="600"
                  textAnchor="end"
                >
                  {formatDateKeyShortBg(
                    geometry.points[geometry.points.length - 1].date
                  )}
                </SvgText>
              ) : null}

              {geometry.points.map((pt) => {
                const isSelected = activePoint?.date === pt.date;
                return (
                  <Circle
                    key={pt.date}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 6.5 : 4.5}
                    fill={isSelected ? activeFieldMeta.color : COLORS.bg}
                    stroke={activeFieldMeta.color}
                    strokeWidth={2.5}
                    onPress={() => setSelectedPointDate(pt.date)}
                  />
                );
              })}
            </Svg>

            {geometry.points.length === 1 ? (
              <Text style={styles.singlePointHint}>
                Добави поне още едно измерване в друг ден, за да се визуализира
                линията на прогреса.
              </Text>
            ) : null}
          </>
        )}
      </View>

      {/* History List */}
      {historyDesc.length > 0 ? (
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>
              ИСТОРИЯ ({historyDesc.length})
            </Text>
            {historyDesc.length > 4 ? (
              <Pressable onPress={() => setShowAllHistory((v) => !v)}>
                <Text style={styles.historyToggle}>
                  {showAllHistory
                    ? 'Свий'
                    : `Виж всички (${historyDesc.length})`}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {visibleHistory.map((entry) => (
            <View key={entry.date} style={styles.historyCard}>
              <View style={styles.historyTopRow}>
                <Pressable
                  onPress={() => openLoggerForDate(entry.date)}
                  style={styles.historyDateRow}
                >
                  <Text style={styles.historyDate}>
                    {entry.date === todayKey
                      ? 'Днес'
                      : formatDateKeyShortBg(entry.date)}
                  </Text>
                  {entry.note ? (
                    <Text style={styles.historyNote} numberOfLines={1}>
                      · {entry.note}
                    </Text>
                  ) : null}
                </Pressable>

                <View style={styles.historyActions}>
                  <Pressable
                    onPress={() => openLoggerForDate(entry.date)}
                    hitSlop={6}
                    accessibilityLabel={`Редактирай обиколки за ${entry.date}`}
                  >
                    <Ionicons
                      name="create-outline"
                      size={15}
                      color={COLORS.textSecondary}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => removeBodyMeasurement(entry.date)}
                    hitSlop={6}
                    accessibilityLabel={`Изтрий обиколки за ${entry.date}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={15}
                      color={COLORS.textMuted}
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.historyBadgesWrap}>
                {MEASUREMENT_FIELDS.map((field) => {
                  const val = entry[field.key];
                  if (val === undefined) return null;
                  return (
                    <View key={field.key} style={styles.historyBadge}>
                      <Text style={styles.historyBadgeLabel}>
                        {field.shortLabel}
                      </Text>
                      <Text
                        style={[
                          styles.historyBadgeVal,
                          { color: field.color },
                        ]}
                      >
                        {val} см
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accent,
  },
  addBtnClose: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addBtnText: {
    color: COLORS.accentText,
    fontSize: 12,
    fontWeight: '800',
  },
  loggerBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  loggerLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  dateChipRow: {
    gap: 6,
  },
  dateChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  dateChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  dateChipTextActive: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
  fieldsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fieldCell: {
    width: '48%',
    flexGrow: 1,
    gap: 3,
  },
  fieldCellLabel: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  cmInputWrap: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.sm,
  },
  cmInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    paddingVertical: 0,
  },
  cmUnit: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  noteInput: {
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  saveBtnText: {
    color: COLORS.accentText,
    fontSize: 14,
    fontWeight: '800',
  },
  siteChipsRow: {
    gap: 6,
    paddingVertical: 2,
  },
  siteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  siteDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  siteChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 6,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  kpiVal: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '900',
  },
  chartContainer: {
    width: '100%',
    gap: SPACING.xs,
  },
  calloutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  calloutDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  calloutText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  calloutValue: {
    fontWeight: '900',
  },
  singlePointHint: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 2,
  },
  emptyBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyCtaBtn: {
    marginTop: SPACING.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  emptyCtaText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  historySection: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    gap: 8,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  historyToggle: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  historyCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    gap: 6,
  },
  historyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  historyDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  historyDate: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '800',
  },
  historyNote: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    flexShrink: 1,
  },
  historyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyBadgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  historyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
  },
  historyBadgeLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  historyBadgeVal: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnDisabled: {
    opacity: 0.4,
  },
});
