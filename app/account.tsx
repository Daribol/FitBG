import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCloudSyncStore } from '../src/store/useCloudSyncStore';
import { useFitnessStore } from '../src/store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../src/theme/colors';
import type { CloudSyncStatus } from '../src/types/fitness';

type AuthMode = 'signin' | 'signup';

function formatSyncTimestampBg(timestamp: number | null): string {
  if (!timestamp) return 'Все още няма синхронизация';
  try {
    return new Date(timestamp).toLocaleString('bg-BG', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Наскоро';
  }
}

function getSyncBadgeMeta(status: CloudSyncStatus): {
  label: string;
  color: string;
  bg: string;
  icon: keyof typeof Ionicons.glyphMap;
} {
  switch (status) {
    case 'syncing':
      return {
        label: 'Синхронизиране...',
        color: COLORS.protein,
        bg: COLORS.proteinMuted,
        icon: 'sync-outline',
      };
    case 'synced':
      return {
        label: 'Синхронизирано',
        color: COLORS.steps,
        bg: COLORS.stepsMuted,
        icon: 'cloud-done-outline',
      };
    case 'offline':
      return {
        label: 'Офлайн (локален запис)',
        color: COLORS.warning,
        bg: COLORS.carbsMuted,
        icon: 'cloud-offline-outline',
      };
    case 'error':
      return {
        label: 'Нужна е проверка',
        color: COLORS.danger,
        bg: COLORS.dangerMuted,
        icon: 'alert-circle-outline',
      };
    default:
      return {
        label: 'В готовност',
        color: COLORS.textSecondary,
        bg: COLORS.surfaceElevated,
        icon: 'cloud-outline',
      };
  }
}

export default function AccountScreen() {
  const isConfigured = useCloudSyncStore((s) => s.isConfigured);
  const user = useCloudSyncStore((s) => s.user);
  const syncStatus = useCloudSyncStore((s) => s.syncStatus);
  const lastSyncedAt = useCloudSyncStore((s) => s.lastSyncedAt);
  const lastSyncError = useCloudSyncStore((s) => s.lastSyncError);
  const autoSyncEnabled = useCloudSyncStore((s) => s.autoSyncEnabled);

  const signInWithEmail = useCloudSyncStore((s) => s.signInWithEmail);
  const signUpWithEmail = useCloudSyncStore((s) => s.signUpWithEmail);
  const signOut = useCloudSyncStore((s) => s.signOut);
  const syncNow = useCloudSyncStore((s) => s.syncNow);
  const deleteAccount = useCloudSyncStore((s) => s.deleteAccount);
  const setAutoSyncEnabled = useCloudSyncStore((s) => s.setAutoSyncEnabled);

  const profile = useFitnessStore((s) => s.profile);
  const workoutSessions = useFitnessStore((s) => s.workoutSessions);
  const foodLogs = useFitnessStore((s) => s.foodLogs);
  const dailyActivities = useFitnessStore((s) => s.dailyActivities);
  const clearLocalUserData = useFitnessStore((s) => s.clearLocalUserData);

  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [wipeLocalOnDelete, setWipeLocalOnDelete] = useState(false);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const activityDaysCount = useMemo(
    () => Object.keys(dailyActivities).length,
    [dailyActivities]
  );

  const syncMeta = getSyncBadgeMeta(syncStatus);

  const handleSubmitAuth = async () => {
    setErrorBanner(null);
    setInfoBanner(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorBanner('Моля, въведи валиден имейл адрес.');
      return;
    }
    if (password.length < 6) {
      setErrorBanner('Паролата трябва да бъде поне 6 символа.');
      return;
    }
    if (authMode === 'signup' && password !== confirmPassword) {
      setErrorBanner('Паролите не съвпадат. Провери ги и опитай отново.');
      return;
    }

    setSubmittingAuth(true);
    try {
      if (authMode === 'signin') {
        const res = await signInWithEmail(trimmedEmail, password);
        if (res.error) {
          setErrorBanner(res.error);
        } else {
          setPassword('');
          setInfoBanner(
            'Успешен вход! Данните ти се синхронизират с облака автоматично.'
          );
        }
      } else {
        const res = await signUpWithEmail(trimmedEmail, password);
        if (res.error) {
          setErrorBanner(res.error);
        } else if (res.needsEmailConfirmation) {
          setPassword('');
          setConfirmPassword('');
          setAuthMode('signin');
          setInfoBanner(
            'Акаунтът е създаден! Провери имейла си за потвърждение, след което влез тук.'
          );
        } else {
          setPassword('');
          setConfirmPassword('');
          setInfoBanner(
            'Регистрацията е успешна! Локалните ти тренировки и храни се архивират в облака.'
          );
        }
      }
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleManualSync = async () => {
    setErrorBanner(null);
    setInfoBanner(null);
    const res = await syncNow();
    if (res.ok) {
      setInfoBanner('Всички данни са синхронизирани успешно с облака.');
    } else if (res.error) {
      setErrorBanner(res.error);
    }
  };

  const handleSignOut = async () => {
    setErrorBanner(null);
    setInfoBanner(null);
    const res = await signOut();
    if (res.error) {
      setErrorBanner(res.error);
    } else {
      setInfoBanner(
        'Излезе от облачния акаунт. Локалните ти данни остават достъпни офлайн на това устройство.'
      );
    }
  };

  const executeAccountDeletion = async () => {
    setDeletingAccount(true);
    setErrorBanner(null);
    setInfoBanner(null);
    try {
      const res = await deleteAccount({ wipeLocalData: wipeLocalOnDelete });
      if (!res.ok) {
        setErrorBanner(
          res.error ?? 'Неуспешно изтриване на облачните данни. Опитай отново.'
        );
        return;
      }

      if (res.deletedAuthUser) {
        setInfoBanner(
          wipeLocalOnDelete
            ? 'Облачният ти акаунт и локалните данни бяха изтрити окончателно.'
            : 'Облачният ти акаунт и всички сървърни данни бяха изтрити окончателно.'
        );
      } else {
        setInfoBanner(
          'Всички твои облачни данни (профил, тренировки, храни и крачки) бяха изтрити и сесията е прекратена.'
        );
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleConfirmDeleteAccount = () => {
    const scopeNote = wipeLocalOnDelete
      ? 'Това действие ще изтрие завинаги твоя облачен акаунт, архивираните тренировки, хранителен дневник и крачки, КАКТО И локалните данни на телефона.'
      : 'Това действие ще изтрие завинаги твоя облачен акаунт и всички синхронизирани данни от сървъра. Локалните записи на телефона ще се запазят.';

    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' ? window.confirm(scopeNote) : false;
      if (confirmed) {
        void executeAccountDeletion();
      }
      return;
    }

    Alert.alert('Окончателно изтриване на акаунт', scopeNote, [
      { text: 'Отказ', style: 'cancel' },
      {
        text: 'Изтрий завинаги',
        style: 'destructive',
        onPress: () => {
          void executeAccountDeletion();
        },
      },
    ]);
  };

  const handleClearLocalOnly = () => {
    const message =
      'Това ще изчисти локално записаните тренировки, храни и дневна активност от това устройство и ще върне началното въвеждане.';

    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' ? window.confirm(message) : false;
      if (confirmed) {
        clearLocalUserData();
        router.replace('/onboarding');
      }
      return;
    }

    Alert.alert('Изчистване на локалните данни', message, [
      { text: 'Отказ', style: 'cancel' },
      {
        text: 'Изчисти устройството',
        style: 'destructive',
        onPress: () => {
          clearLocalUserData();
          router.replace('/onboarding');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerSubtitle}>ОБЛАЧЕН БЕКЪП И СИГУРНОСТ</Text>
            <Text style={styles.headerTitle}>Акаунт и синхронизация</Text>
          </View>
          <Pressable
            onPress={() => router.back()}
            style={styles.closeBtn}
            accessibilityLabel="Затвори екрана за акаунт"
          >
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Offline-first reassurance & config status */}
          <View
            style={[
              styles.configBanner,
              !isConfigured && styles.configBannerWarning,
            ]}
          >
            <Ionicons
              name={
                isConfigured ? 'shield-checkmark-outline' : 'hardware-chip-outline'
              }
              size={20}
              color={isConfigured ? COLORS.accent : COLORS.warning}
            />
            <View style={styles.flex}>
              <Text style={styles.configTitle}>
                {isConfigured
                  ? 'Локален + облачен режим (Supabase)'
                  : 'Локален офлайн режим (без облачни ключове)'}
              </Text>
              <Text style={styles.configSub}>
                {isConfigured
                  ? 'FitBG записва всичко моментално на телефона за работа в залата без обхват и синхронизира във фонов режим, когато си онлайн.'
                  : 'EXPO_PUBLIC_SUPABASE_URL и EXPO_PUBLIC_SUPABASE_ANON_KEY все още не са зададени. Приложението работи на 100% локално с AsyncStorage.'}
              </Text>
            </View>
          </View>

          {infoBanner ? (
            <View style={styles.infoBanner}>
              <Ionicons
                name="checkmark-circle"
                size={19}
                color={COLORS.accent}
              />
              <Text style={styles.bannerText}>{infoBanner}</Text>
            </View>
          ) : null}

          {errorBanner || lastSyncError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={19} color={COLORS.danger} />
              <Text style={styles.bannerText}>
                {errorBanner ?? lastSyncError}
              </Text>
            </View>
          ) : null}

          {/* Local Data Snapshot */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ДАННИ НА ТОВА УСТРОЙСТВО</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{workoutSessions.length}</Text>
                <Text style={styles.statLabel}>Тренировки</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{foodLogs.length}</Text>
                <Text style={styles.statLabel}>Хранения</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{activityDaysCount}</Text>
                <Text style={styles.statLabel}>Дни активност</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: COLORS.accent }]}>
                  {profile.dailyCalorieGoal}
                </Text>
                <Text style={styles.statLabel}>Цел kcal</Text>
              </View>
            </View>
          </View>

          {/* Signed-in Cloud Sync Controls OR Auth Form */}
          {user ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>АКТИВЕН ОБЛАЧЕН ПРОФИЛ</Text>
              <View style={styles.card}>
                <View style={styles.userRow}>
                  <View style={styles.avatarCircle}>
                    <Ionicons name="person" size={22} color={COLORS.accent} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.userEmail} numberOfLines={1}>
                      {user.email ?? 'Потребител'}
                    </Text>
                    <Text style={styles.userSub}>
                      Последна синхр.: {formatSyncTimestampBg(lastSyncedAt)}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.syncBadgeRow,
                    { backgroundColor: syncMeta.bg },
                  ]}
                >
                  <Ionicons
                    name={syncMeta.icon}
                    size={17}
                    color={syncMeta.color}
                  />
                  <Text
                    style={[styles.syncBadgeText, { color: syncMeta.color }]}
                  >
                    {syncMeta.label}
                  </Text>
                </View>

                <Pressable
                  onPress={() => void handleManualSync()}
                  disabled={syncStatus === 'syncing'}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    syncStatus === 'syncing' && styles.btnDisabled,
                    pressed && styles.btnPressed,
                  ]}
                >
                  {syncStatus === 'syncing' ? (
                    <ActivityIndicator size="small" color={COLORS.accentText} />
                  ) : (
                    <Ionicons
                      name="cloud-upload-outline"
                      size={19}
                      color={COLORS.accentText}
                    />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {syncStatus === 'syncing'
                      ? 'Синхронизиране...'
                      : 'Синхронизирай сега'}
                  </Text>
                </Pressable>

                <View style={styles.switchRow}>
                  <View style={styles.flex}>
                    <Text style={styles.switchTitle}>
                      Автоматичен облачен бекъп
                    </Text>
                    <Text style={styles.switchSub}>
                      Синхронизира профил, тренировки, храни и крачки при промяна
                    </Text>
                  </View>
                  <Switch
                    value={autoSyncEnabled}
                    onValueChange={setAutoSyncEnabled}
                    trackColor={{
                      false: COLORS.surfaceElevated,
                      true: COLORS.accentBorder,
                    }}
                    thumbColor={
                      autoSyncEnabled ? COLORS.accent : COLORS.textSecondary
                    }
                  />
                </View>

                <View style={styles.divider} />

                <Pressable
                  onPress={() => void handleSignOut()}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Ionicons
                    name="log-out-outline"
                    size={19}
                    color={COLORS.text}
                  />
                  <Text style={styles.secondaryBtnText}>Изход от профила</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>ВХОД ИЛИ РЕГИСТРАЦИЯ</Text>
              <View style={styles.card}>
                {/* Mode switcher */}
                <View style={styles.segmentBar}>
                  <Pressable
                    onPress={() => {
                      setAuthMode('signin');
                      setErrorBanner(null);
                    }}
                    style={[
                      styles.segmentBtn,
                      authMode === 'signin' && styles.segmentBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        authMode === 'signin' && styles.segmentTextActive,
                      ]}
                    >
                      Вход
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setAuthMode('signup');
                      setErrorBanner(null);
                    }}
                    style={[
                      styles.segmentBtn,
                      authMode === 'signup' && styles.segmentBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        authMode === 'signup' && styles.segmentTextActive,
                      ]}
                    >
                      Регистрация
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Имейл адрес</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="athlete@example.com"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={isConfigured && !submittingAuth}
                    style={styles.textInput}
                    selectionColor={COLORS.accent}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Парола</Text>
                  <View style={styles.passwordWrap}>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Минимум 6 символа"
                      placeholderTextColor={COLORS.textMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={isConfigured && !submittingAuth}
                      style={styles.passwordInput}
                      selectionColor={COLORS.accent}
                    />
                    <Pressable
                      onPress={() => setShowPassword((v) => !v)}
                      style={styles.eyeBtn}
                      accessibilityLabel="Покажи или скрий паролата"
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={COLORS.textSecondary}
                      />
                    </Pressable>
                  </View>
                </View>

                {authMode === 'signup' ? (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Повтори паролата</Text>
                    <TextInput
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Въведи паролата отново"
                      placeholderTextColor={COLORS.textMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={isConfigured && !submittingAuth}
                      style={styles.textInput}
                      selectionColor={COLORS.accent}
                    />
                  </View>
                ) : null}

                <Pressable
                  onPress={() => void handleSubmitAuth()}
                  disabled={!isConfigured || submittingAuth}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    (!isConfigured || submittingAuth) && styles.btnDisabled,
                    pressed && styles.btnPressed,
                  ]}
                >
                  {submittingAuth ? (
                    <ActivityIndicator size="small" color={COLORS.accentText} />
                  ) : (
                    <Ionicons
                      name={
                        authMode === 'signin'
                          ? 'log-in-outline'
                          : 'person-add-outline'
                      }
                      size={19}
                      color={COLORS.accentText}
                    />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {authMode === 'signin'
                      ? 'Влез и синхронизирай'
                      : 'Създай облачен акаунт'}
                  </Text>
                </Pressable>

                <Text style={styles.helperNote}>
                  Регистрацията не е задължителна. Ако влезеш по-късно,
                  съществуващите локални записи се обединяват автоматично с
                  облачния ти профил.
                </Text>
              </View>
            </View>
          )}

          {/* Store Compliance: Account & Data Deletion Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              ПОВЕРИТЕЛНОСТ И ИЗТРИВАНЕ НА ДАННИ
            </Text>
            <View style={styles.card}>
              <View style={styles.complianceHeader}>
                <Ionicons
                  name="lock-closed-outline"
                  size={19}
                  color={COLORS.textSecondary}
                />
                <Text style={styles.complianceTitle}>
                  Управление и изтриване на лични данни
                </Text>
              </View>

              <Text style={styles.complianceBody}>
                • Локалните ти данни се съхраняват на устройството, а при вход в
                акаунт се архивират защитено чрез Row Level Security (RLS) в
                Supabase.{'\n'}• Снимките от AI скенера за ястия се компресират
                и се обработват еднократно за оценка на макронутриенти, без да се
                публикуват или споделят.{'\n'}• По всяко време можеш да изтриеш
                окончателно своя акаунт и всички свързани с него облачни данни
                директно от приложението.
              </Text>

              {user ? (
                <>
                  <View style={styles.divider} />

                  <View style={styles.switchRow}>
                    <View style={styles.flex}>
                      <Text style={styles.switchTitle}>
                        Изчисти и локалните данни от телефона
                      </Text>
                      <Text style={styles.switchSub}>
                        Ако е изключено, локалното копие на телефона се запазва
                      </Text>
                    </View>
                    <Switch
                      value={wipeLocalOnDelete}
                      onValueChange={setWipeLocalOnDelete}
                      trackColor={{
                        false: COLORS.surfaceElevated,
                        true: COLORS.dangerMuted,
                      }}
                      thumbColor={
                        wipeLocalOnDelete ? COLORS.danger : COLORS.textSecondary
                      }
                    />
                  </View>

                  <Pressable
                    onPress={handleConfirmDeleteAccount}
                    disabled={deletingAccount}
                    style={({ pressed }) => [
                      styles.dangerBtn,
                      deletingAccount && styles.btnDisabled,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    {deletingAccount ? (
                      <ActivityIndicator size="small" color={COLORS.danger} />
                    ) : (
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={COLORS.danger}
                      />
                    )}
                    <Text style={styles.dangerBtnText}>
                      {deletingAccount
                        ? 'Изтриване на акаунта...'
                        : 'Изтрий акаунта и облачните данни'}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <View style={styles.divider} />
                  <Pressable
                    onPress={handleClearLocalOnly}
                    style={({ pressed }) => [
                      styles.dangerBtn,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <Ionicons
                      name="phone-portrait-outline"
                      size={18}
                      color={COLORS.danger}
                    />
                    <Text style={styles.dangerBtnText}>
                      Изчисти всички локални данни от устройството
                    </Text>
                  </Pressable>
                  <Text style={styles.helperNote}>
                    За да изтриеш съществуващ облачен акаунт, влез с имейл и
                    парола по-горе и избери „Изтрий акаунта и облачните данни“.
                  </Text>
                </>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerSubtitle: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 21,
    fontWeight: '800',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.xl,
  },
  configBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
  },
  configBannerWarning: {
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  configTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 3,
  },
  configSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.danger,
    padding: SPACING.md,
  },
  bannerText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  section: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '900',
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userEmail: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  userSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  syncBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  syncBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  segmentBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.accent,
  },
  segmentText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  eyeBtn: {
    paddingHorizontal: SPACING.md,
    height: '100%',
    justifyContent: 'center',
  },
  primaryBtn: {
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  primaryBtnText: {
    color: COLORS.accentText,
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  dangerBtn: {
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  dangerBtnText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    opacity: 0.85,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  switchTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  helperNote: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  complianceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  complianceTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  complianceBody: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 19,
  },
});
