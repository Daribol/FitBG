import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type {
  ActiveWorkoutExercise,
  ActiveWorkoutSet,
  Exercise,
  WorkoutSet,
  WorkoutSummary,
} from '../types/fitness';
import { formatRestClock } from '../utils/customExercise';
import {
  evaluateSetPersonalRecord,
  type ExerciseHistoricalBest,
  getExerciseHistoricalBest,
} from '../utils/plateCalculator';
import {
  computeWorkingSetNumbers,
  cycleSetType,
  getLastNoteForExercise,
  getRpeColor,
  getRpeDescriptionBg,
  getSetTypeBadge,
  RPE_OPTIONS,
} from '../utils/setMetadata';
import {
  formatDuration,
  formatKg,
  getLastSetsForExercise,
  parseNumber,
} from '../utils/workoutStats';
import { ExerciseLibrary } from './ExerciseLibrary';
import { PlateCalculatorModal } from './PlateCalculatorModal';
import { RestTimerSettingsModal } from './RestTimerSettingsModal';

interface Props {
  onFinished: (summary: WorkoutSummary) => void;
  onInfo: (exercise: Exercise) => void;
}

export function ActiveWorkoutView({ onFinished, onInfo }: Props) {
  const activeWorkout = useFitnessStore((s) => s.activeWorkout);
  const exercises = useFitnessStore((s) => s.exercises);
  const sessions = useFitnessStore((s) => s.workoutSessions);
  const restTimerSeconds = useFitnessStore((s) => s.restTimerSeconds);
  const autoStartRestTimer = useFitnessStore((s) => s.autoStartRestTimer);
  const addActiveExercise = useFitnessStore((s) => s.addActiveExercise);
  const updateActiveSet = useFitnessStore((s) => s.updateActiveSet);
  const finishWorkout = useFitnessStore((s) => s.finishWorkout);
  const discardWorkout = useFitnessStore((s) => s.discardWorkout);

  const [now, setNow] = useState(() => Date.now());
  const [restEndsAt, setRestEndsAtState] = useState<number | null>(null);
  const restEndsAtRef = useRef<number | null>(null);
  const [restTotal, setRestTotal] = useState(restTimerSeconds);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [timerModalOpen, setTimerModalOpen] = useState(false);
  const [plateCalc, setPlateCalc] = useState<{
    visible: boolean;
    entryId?: string;
    exerciseTitle?: string;
    initialWeightKg: number;
    initialBarKg: number;
  }>({ visible: false, initialWeightKg: 60, initialBarKg: 20 });

  const setRestEndsAt = (value: number | null) => {
    restEndsAtRef.current = value;
    setRestEndsAtState(value);
  };

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const end = restEndsAtRef.current;
      if (end !== null && t >= end) {
        Vibration.vibrate(500);
        restEndsAtRef.current = null;
        setRestEndsAtState(null);
      }
    }, 500);
    return () => clearInterval(id);
  }, []);

  const exerciseById = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  if (!activeWorkout) return null;

  const elapsed = (now - activeWorkout.startedAt) / 1000;
  const restRemaining =
    restEndsAt !== null ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0;

  const triggerRestCountdown = (seconds: number) => {
    const safeSec = Math.max(5, Math.round(seconds));
    setRestTotal(safeSec);
    setRestEndsAt(Date.now() + safeSec * 1000);
  };

  const handleSetCompleted = () => {
    if (autoStartRestTimer) {
      triggerRestCountdown(restTimerSeconds);
    }
  };

  const adjustRest = (deltaSec: number) => {
    if (restEndsAt === null) return;
    const nextEnd = restEndsAt + deltaSec * 1000;
    if (nextEnd <= Date.now()) {
      setRestEndsAt(null);
      return;
    }
    setRestEndsAt(nextEnd);
    setRestTotal((t) => Math.max(1, t + deltaSec));
  };

  const handleFinish = () => {
    const summary = finishWorkout();
    if (!summary) {
      Alert.alert(
        'Няма завършени серии',
        'Отметни поне една серия с повторения, за да запазиш тренировката.'
      );
      return;
    }
    setRestEndsAt(null);
    onFinished(summary);
  };

  const handleDiscard = () => {
    Alert.alert(
      'Отказ от тренировката?',
      'Въведените данни няма да бъдат запазени.',
      [
        { text: 'Продължи', style: 'cancel' },
        {
          text: 'Откажи',
          style: 'destructive',
          onPress: () => {
            setRestEndsAt(null);
            discardWorkout();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <Pressable
          onPress={handleDiscard}
          hitSlop={8}
          accessibilityLabel="Откажи"
        >
          <Ionicons
            name="close-circle-outline"
            size={28}
            color={COLORS.textSecondary}
          />
        </Pressable>

        <View style={styles.timerWrap}>
          <Text style={styles.workoutTitle} numberOfLines={1}>
            {activeWorkout.title}
          </Text>
          <Text style={styles.timer}>{formatDuration(elapsed)}</Text>
        </View>

        <Pressable
          onPress={() =>
            setPlateCalc({
              visible: true,
              initialWeightKg: 60,
              initialBarKg: 20,
            })
          }
          style={styles.plateTopBtn}
          accessibilityLabel="Калкулатор за дискове на щанга"
        >
          <Ionicons
            name="disc-outline"
            size={18}
            color={COLORS.textSecondary}
          />
        </Pressable>

        <Pressable
          onPress={() => setTimerModalOpen(true)}
          style={[
            styles.restPresetBtn,
            restEndsAt !== null && styles.restPresetBtnActive,
          ]}
          accessibilityLabel="Настройки на таймера за почивка"
        >
          <Ionicons
            name="timer-outline"
            size={16}
            color={restEndsAt !== null ? COLORS.accent : COLORS.textSecondary}
          />
          <Text
            style={[
              styles.restPresetText,
              restEndsAt !== null && styles.restPresetTextActive,
            ]}
          >
            {restEndsAt !== null
              ? formatRestClock(restRemaining)
              : formatRestClock(restTimerSeconds)}
          </Text>
        </Pressable>

        <Pressable onPress={handleFinish} style={styles.finishBtn}>
          <Text style={styles.finishBtnText}>Завърши</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          restEndsAt !== null && { paddingBottom: 120 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {activeWorkout.exercises.map((entry) => {
          const meta = exerciseById.get(entry.exerciseId);
          if (!meta) return null;
          const prevSets = getLastSetsForExercise(sessions, meta.id);
          const histBest = getExerciseHistoricalBest(sessions, meta.id);
          const lastNote = getLastNoteForExercise(sessions, meta.id);
          return (
            <ExerciseCard
              key={entry.id}
              entry={entry}
              meta={meta}
              previous={prevSets}
              historicalBest={histBest}
              lastNote={lastNote}
              onInfo={() => onInfo(meta)}
              onSetCompleted={handleSetCompleted}
              onOpenPlateCalc={() => {
                const openSet =
                  entry.sets.find((s) => !s.completed) ??
                  entry.sets[entry.sets.length - 1];
                const typedW = openSet ? parseNumber(openSet.weight) : 0;
                const fallbackW =
                  prevSets[0]?.weightKg ?? histBest?.maxWeightKg ?? 60;
                setPlateCalc({
                  visible: true,
                  entryId: entry.id,
                  exerciseTitle: meta.name,
                  initialWeightKg: typedW > 0 ? typedW : fallbackW,
                  initialBarKg: meta.equipment === 'Машина' ? 0 : 20,
                });
              }}
            />
          );
        })}

        <Pressable
          onPress={() => setPickerOpen(true)}
          style={styles.addExerciseBtn}
        >
          <Ionicons name="add-circle-outline" size={20} color={COLORS.accent} />
          <Text style={styles.addExerciseText}>Добави упражнение</Text>
        </Pressable>

        <Pressable onPress={handleFinish} style={styles.bigFinishBtn}>
          <Ionicons name="checkmark-done" size={20} color={COLORS.accentText} />
          <Text style={styles.bigFinishText}>Завърши тренировката</Text>
        </Pressable>
      </ScrollView>

      {restEndsAt !== null ? (
        <View style={styles.restBar} pointerEvents="box-none">
          <View style={styles.restCard}>
            <View style={styles.restProgressTrack}>
              <View
                style={[
                  styles.restProgressFill,
                  {
                    width: `${Math.min(100, (restRemaining / restTotal) * 100)}%`,
                  },
                ]}
              />
            </View>
            <View style={styles.restRow}>
              <Pressable onPress={() => setTimerModalOpen(true)}>
                <View style={styles.restLabelRow}>
                  <Text style={styles.restLabel}>Почивка</Text>
                  <Ionicons
                    name="options-outline"
                    size={13}
                    color={COLORS.textMuted}
                  />
                </View>
                <Text style={styles.restTime}>
                  {formatDuration(restRemaining)}
                </Text>
              </Pressable>
              <View style={styles.restControls}>
                <Pressable
                  onPress={() => adjustRest(-15)}
                  style={styles.restBtn}
                >
                  <Text style={styles.restBtnText}>−15с</Text>
                </Pressable>
                <Pressable
                  onPress={() => adjustRest(30)}
                  style={styles.restBtn}
                >
                  <Text style={styles.restBtnText}>+30с</Text>
                </Pressable>
                <Pressable
                  onPress={() => setRestEndsAt(null)}
                  style={[styles.restBtn, styles.restSkip]}
                >
                  <Text
                    style={[styles.restBtnText, { color: COLORS.accentText }]}
                  >
                    Пропусни
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      ) : null}

      <RestTimerSettingsModal
        visible={timerModalOpen}
        onClose={() => setTimerModalOpen(false)}
        onStartNow={triggerRestCountdown}
      />

      <PlateCalculatorModal
        visible={plateCalc.visible}
        initialWeightKg={plateCalc.initialWeightKg}
        initialBarKg={plateCalc.initialBarKg}
        exerciseTitle={plateCalc.exerciseTitle}
        onClose={() => setPlateCalc((prev) => ({ ...prev, visible: false }))}
        onApplyWeight={
          plateCalc.entryId
            ? (appliedKg) => {
                const targetEntry = activeWorkout.exercises.find(
                  (e) => e.id === plateCalc.entryId
                );
                const targetSet = targetEntry?.sets.find((s) => !s.completed);
                if (targetEntry && targetSet) {
                  updateActiveSet(targetEntry.id, targetSet.id, {
                    weight: formatKg(appliedKg),
                  });
                }
              }
            : undefined
        }
      />

      <Modal
        visible={pickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPickerOpen(false)}
      >
        <SafeAreaView style={styles.pickerSafe} edges={['top', 'bottom']}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Добави упражнение</Text>
            <Pressable
              onPress={() => setPickerOpen(false)}
              style={styles.pickerClose}
            >
              <Ionicons name="close" size={22} color={COLORS.text} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.pickerContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ExerciseLibrary
              autoSelectCreated
              onSelect={(ex) => {
                addActiveExercise(ex.id);
                setPickerOpen(false);
              }}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function ExerciseCard({
  entry,
  meta,
  previous,
  historicalBest,
  lastNote,
  onInfo,
  onSetCompleted,
  onOpenPlateCalc,
}: {
  entry: ActiveWorkoutExercise;
  meta: Exercise;
  previous: WorkoutSet[];
  historicalBest: ExerciseHistoricalBest | null;
  lastNote: string | null;
  onInfo: () => void;
  onSetCompleted: () => void;
  onOpenPlateCalc: () => void;
}) {
  const addActiveSet = useFitnessStore((s) => s.addActiveSet);
  const removeActiveExercise = useFitnessStore((s) => s.removeActiveExercise);
  const updateActiveExerciseNotes = useFitnessStore(
    (s) => s.updateActiveExerciseNotes
  );

  const [noteOpen, setNoteOpen] = useState<boolean>(() =>
    Boolean(entry.notes?.trim())
  );

  const workingNumbers = useMemo(
    () => computeWorkingSetNumbers(entry.sets),
    [entry.sets]
  );
  const hasNoteText = Boolean(entry.notes?.trim());

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle}>{meta.name}</Text>
          <View style={styles.tagRow}>
            <View style={styles.tag}>
              <Text style={styles.tagText}>{meta.muscleGroup}</Text>
            </View>
            {meta.isCustom ? (
              <View style={styles.customTag}>
                <Text style={styles.customTagText}>МОЕ</Text>
              </View>
            ) : null}
            {historicalBest ? (
              <View style={styles.prHeaderTag}>
                <Ionicons name="trophy" size={10} color={COLORS.carbs} />
                <Text style={styles.prHeaderTagText}>
                  PR {formatKg(historicalBest.maxWeightKg)}×
                  {historicalBest.bestRepsAtMaxWeight}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
        <Pressable
          onPress={() => setNoteOpen((v) => !v)}
          hitSlop={8}
          style={styles.iconBtn}
          accessibilityLabel="Бележка към упражнението"
        >
          <Ionicons
            name={
              hasNoteText || noteOpen
                ? 'document-text'
                : 'document-text-outline'
            }
            size={20}
            color={
              hasNoteText || noteOpen ? COLORS.accent : COLORS.textSecondary
            }
          />
        </Pressable>
        <Pressable
          onPress={onOpenPlateCalc}
          hitSlop={8}
          style={styles.iconBtn}
          accessibilityLabel="Калкулатор за дискове"
        >
          <Ionicons
            name="disc-outline"
            size={21}
            color={COLORS.textSecondary}
          />
        </Pressable>
        <Pressable
          onPress={onInfo}
          hitSlop={8}
          style={styles.iconBtn}
          accessibilityLabel="Анатомия и техника"
        >
          <Ionicons
            name="information-circle-outline"
            size={22}
            color={COLORS.accent}
          />
        </Pressable>
        <Pressable
          onPress={() =>
            Alert.alert('Премахване', `Да премахна ли „${meta.name}“?`, [
              { text: 'Не', style: 'cancel' },
              {
                text: 'Премахни',
                style: 'destructive',
                onPress: () => removeActiveExercise(entry.id),
              },
            ])
          }
          hitSlop={8}
          style={styles.iconBtn}
          accessibilityLabel="Премахни упражнение"
        >
          <Ionicons name="trash-outline" size={20} color={COLORS.textMuted} />
        </Pressable>
      </View>

      {lastNote && !noteOpen && !hasNoteText ? (
        <Pressable
          onPress={() => setNoteOpen(true)}
          style={styles.prevNoteBanner}
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={13}
            color={COLORS.protein}
          />
          <Text style={styles.prevNoteText} numberOfLines={2}>
            Предна бележка: {lastNote}
          </Text>
        </Pressable>
      ) : null}

      {noteOpen || hasNoteText ? (
        <View style={styles.noteInputBox}>
          {lastNote ? (
            <Text style={styles.prevNoteInline} numberOfLines={1}>
              Предна: {lastNote}
            </Text>
          ) : null}
          <TextInput
            value={entry.notes ?? ''}
            onChangeText={(v) => updateActiveExerciseNotes(entry.id, v)}
            placeholder="Бележка (напр. седалка №4, темпо, усещане)..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.exerciseNoteInput}
            selectionColor={COLORS.accent}
            multiline
            maxLength={200}
          />
        </View>
      ) : null}

      <View style={styles.tableHead}>
        <Text style={[styles.th, { width: 30 }]}>Тип</Text>
        <Text style={[styles.th, { flex: 1.3 }]}>Предишен</Text>
        <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>Кг</Text>
        <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>Повт.</Text>
        <View style={{ width: 44 }} />
      </View>

      {entry.sets.map((set, idx) => (
        <SetRow
          key={set.id}
          entryId={entry.id}
          workingNumber={workingNumbers[idx]}
          set={set}
          prev={previous[idx] ?? previous[previous.length - 1]}
          historicalBest={historicalBest}
          onCompleted={onSetCompleted}
        />
      ))}

      <Pressable onPress={() => addActiveSet(entry.id)} style={styles.addSetBtn}>
        <Ionicons name="add" size={18} color={COLORS.text} />
        <Text style={styles.addSetText}>Добави серия</Text>
      </Pressable>
    </View>
  );
}

function SetRow({
  entryId,
  workingNumber,
  set,
  prev,
  historicalBest,
  onCompleted,
}: {
  entryId: string;
  workingNumber: number;
  set: ActiveWorkoutSet;
  prev: WorkoutSet | undefined;
  historicalBest: ExerciseHistoricalBest | null;
  onCompleted: () => void;
}) {
  const updateActiveSet = useFitnessStore((s) => s.updateActiveSet);
  const toggleActiveSet = useFitnessStore((s) => s.toggleActiveSet);
  const removeActiveSet = useFitnessStore((s) => s.removeActiveSet);

  const [rpeOpen, setRpeOpen] = useState(false);

  const prevWeight = prev ? formatKg(prev.weightKg) : '';
  const prevReps = prev ? String(prev.reps) : '';

  const effectiveWeight = parseNumber(set.weight);
  const effectiveReps = Math.round(parseNumber(set.reps));
  const prEval = evaluateSetPersonalRecord(
    effectiveWeight,
    effectiveReps,
    historicalBest,
    set.setType
  );

  const badge = getSetTypeBadge(set.setType, workingNumber);
  const isNonWorking = Boolean(set.setType && set.setType !== 'working');

  const handleCycleType = () => {
    updateActiveSet(entryId, set.id, { setType: cycleSetType(set.setType) });
  };

  const handleToggle = () => {
    if (!set.completed) {
      toggleActiveSet(
        entryId,
        set.id,
        prev ? { weight: prevWeight, reps: prevReps } : undefined
      );
      if (set.setType !== 'warmup') {
        onCompleted();
      } else {
        onCompleted();
      }
    } else {
      toggleActiveSet(entryId, set.id);
    }
  };

  return (
    <View style={styles.setBlock}>
      <Pressable
        onLongPress={() => removeActiveSet(entryId, set.id)}
        delayLongPress={600}
        style={[
          styles.setRow,
          set.completed && styles.setRowDone,
          set.completed && prEval.isPr && styles.setRowPrDone,
        ]}
      >
        <Pressable
          onPress={handleCycleType}
          hitSlop={6}
          style={[styles.setTypePill, { backgroundColor: badge.bg }]}
          accessibilityLabel={`Тип серия: ${badge.fullBg}. Натисни за смяна`}
        >
          <Text style={[styles.setTypePillText, { color: badge.color }]}>
            {badge.short}
          </Text>
        </Pressable>

        <Pressable
          style={{ flex: 1.3 }}
          disabled={!prev || set.completed}
          onPress={() =>
            updateActiveSet(entryId, set.id, {
              weight: prevWeight,
              reps: prevReps,
            })
          }
        >
          <Text style={styles.prevText} numberOfLines={1}>
            {prev ? `${prevWeight} кг × ${prevReps}` : '—'}
          </Text>
        </Pressable>
        <TextInput
          value={set.weight}
          onChangeText={(v) => updateActiveSet(entryId, set.id, { weight: v })}
          placeholder={prevWeight || '0'}
          placeholderTextColor={COLORS.textMuted}
          keyboardType="decimal-pad"
          selectTextOnFocus
          editable={!set.completed}
          style={[styles.input, set.completed && styles.inputDone]}
          selectionColor={COLORS.accent}
        />
        <TextInput
          value={set.reps}
          onChangeText={(v) =>
            updateActiveSet(entryId, set.id, { reps: v.replace(/[^0-9]/g, '') })
          }
          placeholder={prevReps || '0'}
          placeholderTextColor={COLORS.textMuted}
          keyboardType="number-pad"
          selectTextOnFocus
          editable={!set.completed}
          style={[styles.input, set.completed && styles.inputDone]}
          selectionColor={COLORS.accent}
        />
        <Pressable
          onPress={handleToggle}
          accessibilityLabel="Отметни серията"
          style={[styles.checkBtn, set.completed && styles.checkBtnDone]}
        >
          <Ionicons
            name="checkmark"
            size={24}
            color={set.completed ? COLORS.accentText : COLORS.textMuted}
          />
        </Pressable>
      </Pressable>

      {/* Compact Set Meta Row: Type tag + RPE button + PR celebration */}
      <View style={styles.setMetaRow}>
        {isNonWorking ? (
          <Pressable
            onPress={handleCycleType}
            style={[styles.metaChip, { backgroundColor: badge.bg }]}
          >
            <Text style={[styles.metaChipText, { color: badge.color }]}>
              {badge.fullBg}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => setRpeOpen((v) => !v)}
          hitSlop={4}
          style={[
            styles.rpeTriggerChip,
            set.rpe !== undefined && styles.rpeTriggerChipActive,
          ]}
        >
          <Text
            style={[
              styles.rpeTriggerText,
              set.rpe !== undefined && {
                color: getRpeColor(set.rpe),
                fontWeight: '800',
              },
            ]}
          >
            {set.rpe !== undefined ? `RPE ${set.rpe}` : '+ RPE'}
          </Text>
        </Pressable>

        {prEval.isPr ? (
          <View
            style={[
              styles.prSetBanner,
              set.completed ? styles.prSetBannerDone : styles.prSetBannerDraft,
            ]}
          >
            <Ionicons name="trophy" size={11} color={COLORS.carbs} />
            <Text style={styles.prSetBannerText}>
              {set.completed ? 'НОВ РЕКОРД!' : 'Заявка PR'} · 1RM ~
              {Math.round(prEval.estimated1RM)} кг
            </Text>
          </View>
        ) : null}
      </View>

      {/* Expandable Inline RPE Picker */}
      {rpeOpen ? (
        <View style={styles.rpePickerBox}>
          <View style={styles.rpeChipsRow}>
            {RPE_OPTIONS.map((val) => {
              const selected = set.rpe === val;
              return (
                <Pressable
                  key={val}
                  onPress={() => {
                    updateActiveSet(entryId, set.id, {
                      rpe: selected ? undefined : val,
                    });
                    setRpeOpen(false);
                  }}
                  style={[
                    styles.rpeOptionBtn,
                    selected && styles.rpeOptionBtnSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.rpeOptionText,
                      selected && styles.rpeOptionTextSelected,
                    ]}
                  >
                    {val}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.rpeHintText}>
            {set.rpe !== undefined
              ? `RPE ${set.rpe}: ${getRpeDescriptionBg(set.rpe)}`
              : 'Избери RPE (6 = леко, 8 = 2 повт. в резерв, 10 = пълен отказ)'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
  },
  timerWrap: { flex: 1 },
  workoutTitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  timer: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  plateTopBtn: {
    width: 38,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restPresetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  restPresetBtnActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accentBorder,
  },
  restPresetText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  restPresetTextActive: {
    color: COLORS.accent,
  },
  finishBtn: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBtnText: { color: COLORS.accentText, fontWeight: '800', fontSize: 14 },
  content: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  cardTitleWrap: { flex: 1, gap: 6 },
  cardTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  prHeaderTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.carbsMuted,
  },
  prHeaderTagText: {
    color: COLORS.carbs,
    fontSize: 10,
    fontWeight: '800',
  },
  tag: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
  },
  tagText: { color: COLORS.accent, fontSize: 11, fontWeight: '800' },
  customTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.proteinMuted,
  },
  customTagText: {
    color: COLORS.protein,
    fontSize: 9.5,
    fontWeight: '800',
  },
  iconBtn: { padding: 4 },
  prevNoteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.proteinMuted,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
  },
  prevNoteText: {
    flex: 1,
    color: COLORS.protein,
    fontSize: 12,
    fontWeight: '600',
  },
  noteInputBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    gap: 3,
  },
  prevNoteInline: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  exerciseNoteInput: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
    minHeight: 34,
    paddingVertical: 2,
  },
  tableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: 4,
  },
  th: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  setBlock: {
    gap: 4,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderRadius: RADIUS.md,
    paddingVertical: 4,
  },
  setRowDone: { backgroundColor: COLORS.accentMuted },
  setRowPrDone: {
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  setTypePill: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setTypePillText: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  setMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginLeft: 34,
  },
  metaChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  metaChipText: {
    fontSize: 10,
    fontWeight: '800',
  },
  rpeTriggerChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rpeTriggerChipActive: {
    borderColor: COLORS.borderStrong,
  },
  rpeTriggerText: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
  },
  rpePickerBox: {
    marginLeft: 34,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.sm,
    gap: 6,
  },
  rpeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  rpeOptionBtn: {
    minWidth: 32,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  rpeOptionBtnSelected: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  rpeOptionText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  rpeOptionTextSelected: {
    color: COLORS.accentText,
  },
  rpeHintText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  prSetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  prSetBannerDone: {
    backgroundColor: COLORS.carbsMuted,
  },
  prSetBannerDraft: {
    backgroundColor: COLORS.surfaceElevated,
  },
  prSetBannerText: {
    color: COLORS.carbs,
    fontSize: 10.5,
    fontWeight: '800',
  },
  setNum: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  prevText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  input: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  inputDone: { backgroundColor: 'transparent', color: COLORS.accent },
  checkBtn: {
    width: 44,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDone: { backgroundColor: COLORS.accent },
  addSetBtn: {
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  addSetText: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  addExerciseBtn: {
    height: 52,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  addExerciseText: { color: COLORS.accent, fontWeight: '800', fontSize: 15 },
  bigFinishBtn: {
    height: 54,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  bigFinishText: { color: COLORS.accentText, fontWeight: '800', fontSize: 16 },
  restBar: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    bottom: SPACING.lg,
  },
  restCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
    gap: SPACING.sm,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  restProgressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
  },
  restProgressFill: { height: 4, backgroundColor: COLORS.accent },
  restRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  restLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  restLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  restTime: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  restControls: { flexDirection: 'row', gap: 6 },
  restBtn: {
    paddingHorizontal: 12,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfacePressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restSkip: { backgroundColor: COLORS.accent },
  restBtnText: { color: COLORS.text, fontSize: 13, fontWeight: '800' },
  pickerSafe: { flex: 1, backgroundColor: COLORS.bg },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.xl,
  },
  pickerTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  pickerClose: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
  },
});
