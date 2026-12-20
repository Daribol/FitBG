import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActiveWorkoutView } from '../../src/components/ActiveWorkoutView';
import { ExerciseDetailModal } from '../../src/components/ExerciseDetailModal';
import { ExerciseLibrary } from '../../src/components/ExerciseLibrary';
import { PlateCalculatorModal } from '../../src/components/PlateCalculatorModal';
import { RestTimerSettingsModal } from '../../src/components/RestTimerSettingsModal';
import { RoutineBuilderModal } from '../../src/components/RoutineBuilderModal';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { WorkoutHistory } from '../../src/components/WorkoutHistory';
import { useFitnessStore } from '../../src/store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../src/theme/colors';
import type { Exercise, WorkoutRoutine, WorkoutSummary } from '../../src/types/fitness';
import { formatRestClock } from '../../src/utils/customExercise';
import type { RoutineBuilderMode } from '../../src/utils/routineHelpers';
import { formatKg } from '../../src/utils/workoutStats';

type Segment = 'routines' | 'exercises' | 'history';

export default function WorkoutsScreen() {
  const routines = useFitnessStore((s) => s.routines);
  const exercises = useFitnessStore((s) => s.exercises);
  const sessionCount = useFitnessStore((s) => s.workoutSessions.length);
  const activeWorkout = useFitnessStore((s) => s.activeWorkout);
  const restTimerSeconds = useFitnessStore((s) => s.restTimerSeconds);
  const autoStartRestTimer = useFitnessStore((s) => s.autoStartRestTimer);
  const startWorkout = useFitnessStore((s) => s.startWorkout);
  const removeRoutine = useFitnessStore((s) => s.removeRoutine);

  const [segment, setSegment] = useState<Segment>('routines');
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  const [builderState, setBuilderState] = useState<{
    visible: boolean;
    mode: RoutineBuilderMode;
    routine: WorkoutRoutine | null;
  }>({ visible: false, mode: 'create', routine: null });
  const [timerSettingsOpen, setTimerSettingsOpen] = useState(false);
  const [plateCalcOpen, setPlateCalcOpen] = useState(false);
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);

  const openRoutineBuilder = (
    mode: RoutineBuilderMode,
    routine: WorkoutRoutine | null = null
  ) => {
    setBuilderState({ visible: true, mode, routine });
  };

  const closeRoutineBuilder = () => {
    setBuilderState((prev) => ({ ...prev, visible: false }));
  };

  const exerciseById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const readyRoutines = routines.filter((r) => !r.isCustom);
  const customRoutines = routines.filter((r) => r.isCustom);

  const startRoutine = (routine: WorkoutRoutine) => {
    startWorkout(
      routine.title,
      routine.exerciseIds.map((id) => ({
        exerciseId: id,
        sets: routine.exerciseSets?.[id] ?? routine.defaultSets,
      }))
    );
  };

  const confirmDelete = (routine: WorkoutRoutine) => {
    Alert.alert('Изтриване', `Да изтрия ли „${routine.title}“?`, [
      { text: 'Не', style: 'cancel' },
      { text: 'Изтрий', style: 'destructive', onPress: () => removeRoutine(routine.id) },
    ]);
  };

  const renderRoutine = (routine: WorkoutRoutine) => (
    <View key={routine.id} style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.levelPill}>
          <Text style={styles.levelPillText}>{routine.level}</Text>
        </View>
        <View style={styles.metaRight}>
          <Text style={styles.meta}>~{routine.estimatedMinutes} мин</Text>
          {routine.isCustom ? (
            <View style={styles.routineActionsRow}>
              <Pressable
                onPress={() => openRoutineBuilder('edit', routine)}
                hitSlop={6}
                style={styles.routineIconBtn}
                accessibilityLabel={`Редактирай ${routine.title}`}
              >
                <Ionicons
                  name="create-outline"
                  size={18}
                  color={COLORS.accent}
                />
              </Pressable>
              <Pressable
                onPress={() => openRoutineBuilder('duplicate', routine)}
                hitSlop={6}
                style={styles.routineIconBtn}
                accessibilityLabel={`Дублирай ${routine.title}`}
              >
                <Ionicons
                  name="copy-outline"
                  size={17}
                  color={COLORS.protein}
                />
              </Pressable>
              <Pressable
                onPress={() => confirmDelete(routine)}
                hitSlop={6}
                style={styles.routineIconBtn}
                accessibilityLabel={`Изтрий ${routine.title}`}
              >
                <Ionicons
                  name="trash-outline"
                  size={17}
                  color={COLORS.danger}
                />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => openRoutineBuilder('duplicate', routine)}
              hitSlop={6}
              style={styles.duplicatePill}
              accessibilityLabel={`Копирай и персонализирай ${routine.title}`}
            >
              <Ionicons name="copy-outline" size={13} color={COLORS.protein} />
              <Text style={styles.duplicatePillText}>Копирай</Text>
            </Pressable>
          )}
        </View>
      </View>
      <Text style={styles.routineTitle}>{routine.title}</Text>
      <Text style={styles.routineSubtitle}>{routine.subtitle}</Text>

      <View style={styles.previewBox}>
        {routine.exerciseIds.map((id, idx) => {
          const ex = exerciseById.get(id);
          if (!ex) return null;
          const sets = routine.exerciseSets?.[id] ?? routine.defaultSets;
          return (
            <View key={id} style={styles.previewRow}>
              <Text style={styles.previewIdx}>{idx + 1}.</Text>
              <Text style={styles.previewName} numberOfLines={1}>
                {ex.name}
              </Text>
              <Text style={styles.previewSets}>
                {routine.defaultReps
                  ? `${sets}×${routine.defaultReps}`
                  : `${sets} сер.`}
              </Text>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={() => startRoutine(routine)}
        style={({ pressed }) => [styles.startBtn, pressed && styles.pressed]}
      >
        <Ionicons name="play" size={16} color={COLORS.accentText} />
        <Text style={styles.startBtnText}>Започни</Text>
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {activeWorkout ? (
        <ActiveWorkoutView onFinished={setSummary} onInfo={setDetailExercise} />
      ) : (
        <>
          <ScreenHeader
            title="Тренировки"
            subtitle={`${exercises.length} упражнения · ${sessionCount} тренировки`}
          />

          <View style={styles.segmentWrap}>
            {(
              [
                { key: 'routines', label: 'Програми' },
                { key: 'exercises', label: 'Упражнения' },
                { key: 'history', label: 'История' },
              ] as const
            ).map((tab) => {
              const active = segment === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setSegment(tab.key)}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {segment === 'routines' && (
              <View style={styles.gap}>
                <Pressable
                  onPress={() => startWorkout('Свободна тренировка', [])}
                  style={({ pressed }) => [styles.freeBtn, pressed && styles.pressed]}
                >
                  <Ionicons name="add-circle" size={24} color={COLORS.accentText} />
                  <Text style={styles.freeBtnText}>+ Започни свободна тренировка</Text>
                </Pressable>

                <View style={styles.toolsRow}>
                  <Pressable
                    onPress={() => setTimerSettingsOpen(true)}
                    style={({ pressed }) => [
                      styles.toolCard,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.restIconWrap}>
                      <Ionicons
                        name="timer-outline"
                        size={18}
                        color={COLORS.accent}
                      />
                    </View>
                    <View style={styles.toolTextCol}>
                      <Text style={styles.restSettingTitle}>Почивка</Text>
                      <Text style={styles.restSettingSub} numberOfLines={1}>
                        {formatRestClock(restTimerSeconds)} ·{' '}
                        {autoStartRestTimer ? 'Авто' : 'Ръчно'}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => setPlateCalcOpen(true)}
                    style={({ pressed }) => [
                      styles.toolCard,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.plateIconWrap}>
                      <Ionicons
                        name="disc-outline"
                        size={18}
                        color={COLORS.protein}
                      />
                    </View>
                    <View style={styles.toolTextCol}>
                      <Text style={styles.restSettingTitle}>Дискове</Text>
                      <Text style={styles.restSettingSub} numberOfLines={1}>
                        Щанга / Машина
                      </Text>
                    </View>
                  </Pressable>
                </View>

                <Text style={styles.sectionTitle}>Готови програми</Text>
                {readyRoutines.map(renderRoutine)}

                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>Моите програми</Text>
                </View>
                {customRoutines.map(renderRoutine)}
                <Pressable
                  onPress={() => openRoutineBuilder('create')}
                  style={styles.createBtn}
                >
                  <Ionicons name="add" size={20} color={COLORS.accent} />
                  <Text style={styles.createBtnText}>+ Създай собствена програма</Text>
                </Pressable>
              </View>
            )}

            {segment === 'exercises' && (
              <ExerciseLibrary onSelect={setDetailExercise} onInfo={setDetailExercise} />
            )}

            {segment === 'history' && <WorkoutHistory />}
          </ScrollView>
        </>
      )}

      <ExerciseDetailModal exercise={detailExercise} onClose={() => setDetailExercise(null)} />
      <RoutineBuilderModal
        visible={builderState.visible}
        mode={builderState.mode}
        initialRoutine={builderState.routine}
        onClose={closeRoutineBuilder}
      />
      <RestTimerSettingsModal
        visible={timerSettingsOpen}
        onClose={() => setTimerSettingsOpen(false)}
      />
      <PlateCalculatorModal
        visible={plateCalcOpen}
        onClose={() => setPlateCalcOpen(false)}
      />

      <Modal
        visible={summary !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSummary(null)}
      >
        <View style={styles.overlay}>
          <View style={styles.summaryCard}>
            <Ionicons name="trophy" size={44} color={COLORS.accent} />
            <Text style={styles.summaryTitle}>Тренировката е завършена!</Text>
            <Text style={styles.summarySubtitle}>{summary?.title}</Text>
            <View style={styles.summaryStats}>
              <SummaryStat
                label="Общ обем"
                value={`${formatKg(Math.round(summary?.totalVolumeKg ?? 0))} кг`}
              />
              <SummaryStat label="Серии" value={String(summary?.setsCompleted ?? 0)} />
              <SummaryStat label="Време" value={`${summary?.durationMin ?? 0} мин`} />
            </View>
            {(summary?.prsCount ?? 0) > 0 ? (
              <View style={styles.prSummaryBanner}>
                <View style={styles.prSummaryTop}>
                  <Ionicons name="trophy" size={16} color={COLORS.carbs} />
                  <Text style={styles.prSummaryTitle}>
                    {summary?.prsCount}{' '}
                    {summary?.prsCount === 1
                      ? 'нов личен рекорд!'
                      : 'нови лични рекорда!'}
                  </Text>
                </View>
                {summary?.prExerciseNames?.length ? (
                  <Text style={styles.prSummaryList} numberOfLines={2}>
                    {summary.prExerciseNames.join(' · ')}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <Pressable
              onPress={() => {
                setSummary(null);
                setSegment('history');
              }}
              style={styles.summaryBtn}
            >
              <Text style={styles.summaryBtnText}>Готово</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryStatValue}>{value}</Text>
      <Text style={styles.summaryStatLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: SPACING.xl,
    marginBottom: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: { backgroundColor: COLORS.accent },
  segmentText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  segmentTextActive: { color: COLORS.accentText },
  scrollContent: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.xxxl },
  gap: { gap: SPACING.md },
  freeBtn: {
    height: 60,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  freeBtnText: { color: COLORS.accentText, fontSize: 17, fontWeight: '800' },
  toolsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  toolCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  toolTextCol: {
    flex: 1,
  },
  plateIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.proteinMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prSummaryBanner: {
    alignSelf: 'stretch',
    backgroundColor: COLORS.carbsMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
    alignItems: 'center',
    gap: 2,
  },
  prSummaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  prSummaryTitle: {
    color: COLORS.carbs,
    fontSize: 13.5,
    fontWeight: '800',
  },
  prSummaryList: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  restSettingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.md,
  },
  restSettingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  restIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restSettingTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  restSettingSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  restChangePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  restChangeText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  pressed: { opacity: 0.85 },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: SPACING.sm,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  routineActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routineIconBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duplicatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.proteinMuted,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  duplicatePillText: {
    color: COLORS.protein,
    fontSize: 11,
    fontWeight: '800',
  },
  levelPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
  },
  levelPillText: { color: COLORS.accent, fontSize: 11, fontWeight: '800' },
  meta: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  routineTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800' },
  routineSubtitle: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  previewBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 8,
  },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  previewIdx: { color: COLORS.accent, fontSize: 12, fontWeight: '800', width: 18 },
  previewName: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: '600' },
  previewSets: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  startBtn: {
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  startBtnText: { color: COLORS.accentText, fontSize: 15, fontWeight: '800' },
  createBtn: {
    height: 54,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  createBtnText: { color: COLORS.accent, fontSize: 15, fontWeight: '800' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  summaryCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  summaryTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  summarySubtitle: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  summaryStats: { flexDirection: 'row', gap: SPACING.md, marginVertical: SPACING.lg },
  summaryStat: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    gap: 2,
  },
  summaryStatValue: { color: COLORS.accent, fontSize: 18, fontWeight: '800' },
  summaryStatLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  summaryBtn: {
    height: 50,
    alignSelf: 'stretch',
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBtnText: { color: COLORS.accentText, fontSize: 16, fontWeight: '800' },
});
