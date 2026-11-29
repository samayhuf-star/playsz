import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ThemeColors } from '@/constants/colors';
import {
  DEFAULT_PROFILE,
  WATCH_KINDS,
  saveProfile,
  type DefaultOrientation,
  type UserProfile,
  type WatchKind,
} from '@/lib/profile';
import { setPushConsent } from '@/lib/push';
import { PLAYBACK_RATES, loadPlayerPrefs, savePlayerPrefs } from '@/lib/subtitle-prefs';
import { useColorSchemeName, useColors, useThemedStyles } from '@/theme';

/** Real number of first-launch screens below (welcome + 8 questions). */
export const ONBOARDING_SCREENS = 9;

type Step =
  | 'welcome'
  | 'name'
  | 'watches'
  | 'speed'
  | 'subtitles'
  | 'resume'
  | 'vault'
  | 'orientation'
  | 'notifications';

const STEPS: Step[] = [
  'welcome',
  'name',
  'watches',
  'speed',
  'subtitles',
  'resume',
  'vault',
  'orientation',
  'notifications',
];

const ORIENTATIONS: { id: DefaultOrientation; label: string; detail: string }[] = [
  { id: 'auto', label: 'Follow my phone', detail: 'Rotate with the device' },
  { id: 'landscape', label: 'Always landscape', detail: 'Best for movies and shows' },
  { id: 'portrait', label: 'Always portrait', detail: 'Best for phone clips' },
];

function rateLabel(rate: number): string {
  return rate === 1 ? 'Normal (1x)' : `${rate}x`;
}

export default function OnboardingScreen() {
  const router = useRouter();
  const scheme = useColorSchemeName();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<UserProfile>(DEFAULT_PROFILE);
  const [saving, setSaving] = useState(false);

  const step = STEPS[index];
  const last = index === STEPS.length - 1;
  const set = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) =>
    setAnswers((prev) => ({ ...prev, [key]: value }));

  const toggleWatch = (id: WatchKind) =>
    setAnswers((prev) => ({
      ...prev,
      watches: prev.watches.includes(id)
        ? prev.watches.filter((w) => w !== id)
        : [...prev.watches, id],
    }));

  const finish = async (final: UserProfile) => {
    if (saving) return;
    setSaving(true);
    try {
      await saveProfile({ ...final, name: final.name.trim(), completedAt: Date.now() });
      const prefs = await loadPlayerPrefs();
      await savePlayerPrefs({ ...prefs, rate: final.speed });
    } catch {
      // Answers are best effort; never trap the user in onboarding.
    }
    // Consent is asked here, before OneSignal is ever released. Only "yes" prompts iOS.
    void setPushConsent(final.notifications);
    router.replace('/paywall');
  };

  const next = () => {
    if (last) {
      void finish(answers);
      return;
    }
    setIndex((i) => i + 1);
  };

  /** Yes/no steps answer and advance in one tap. */
  const answerYesNo = (key: 'subtitlesOn' | 'resumeOn' | 'vaultInterest' | 'notifications', value: boolean) => {
    const updated = { ...answers, [key]: value };
    setAnswers(updated);
    if (last) {
      void finish(updated);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const yesNo = (
    key: 'subtitlesOn' | 'resumeOn' | 'vaultInterest' | 'notifications',
    yes: string,
    no: string
  ) => (
    <View style={styles.options}>
      {[
        { value: true, label: yes },
        { value: false, label: no },
      ].map((opt) => {
        const selected = answers[key] === opt.value;
        return (
          <Pressable
            key={String(opt.value)}
            testID={`onboarding-${key}-${opt.value ? 'yes' : 'no'}`}
            accessibilityRole="button"
            style={[styles.option, selected && styles.optionSelected]}
            onPress={() => answerYesNo(key, opt.value)}
          >
            <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const renderStep = () => {
    switch (step) {
      case 'welcome':
        return (
          <>
            <Text style={styles.emoji}>🔒</Text>
            <Text style={styles.title}>Welcome to Playsz</Text>
            <Text style={styles.body}>
              A private vault for your personal videos, locked with Face ID, plus an
              offline player with no ads. A few quick questions set it up the way you
              watch. Everything you answer stays on this iPhone.
            </Text>
          </>
        );
      case 'name':
        return (
          <>
            <Text style={styles.title}>What should we call you?</Text>
            <Text style={styles.body}>Used to greet you in your library. You can leave it blank.</Text>
            <TextInput
              testID="onboarding-name"
              value={answers.name}
              onChangeText={(t) => set('name', t.slice(0, 30))}
              placeholder="Your first name"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={next}
            />
          </>
        );
      case 'watches':
        return (
          <>
            <Text style={styles.title}>What do you usually watch?</Text>
            <Text style={styles.body}>Pick as many as you like.</Text>
            <View style={styles.chips}>
              {WATCH_KINDS.map((kind) => {
                const selected = answers.watches.includes(kind.id);
                return (
                  <Pressable
                    key={kind.id}
                    testID={`onboarding-watch-${kind.id}`}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => toggleWatch(kind.id)}
                  >
                    <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
                      {selected ? '✓ ' : ''}
                      {kind.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        );
      case 'speed':
        return (
          <>
            <Text style={styles.title}>Preferred playback speed</Text>
            <Text style={styles.body}>
              Every video starts at this speed. You can still change it in the player.
            </Text>
            <View style={styles.chips}>
              {PLAYBACK_RATES.map((rate) => {
                const selected = answers.speed === rate;
                return (
                  <Pressable
                    key={rate}
                    testID={`onboarding-speed-${rate}`}
                    style={[styles.speed, selected && styles.chipSelected]}
                    onPress={() => set('speed', rate)}
                  >
                    <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
                      {rateLabel(rate)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        );
      case 'subtitles':
        return (
          <>
            <Text style={styles.title}>Show subtitles automatically?</Text>
            <Text style={styles.body}>
              When a video has a subtitle file you loaded before, Playsz can turn it on
              as soon as the video opens.
            </Text>
            {yesNo('subtitlesOn', 'Yes, show them', 'No, I will turn them on')}
          </>
        );
      case 'resume':
        return (
          <>
            <Text style={styles.title}>Resume where you left off?</Text>
            <Text style={styles.body}>
              Reopen a video and jump straight back to the moment you stopped.
            </Text>
            {yesNo('resumeOn', 'Yes, resume', 'No, start from the beginning')}
          </>
        );
      case 'vault':
        return (
          <>
            <Text style={styles.title}>Keep some videos private?</Text>
            <Text style={styles.body}>
              The Private Vault hides videos behind Face ID and keeps them encrypted on
              this device. Want it highlighted at the top of your library?
            </Text>
            {yesNo('vaultInterest', 'Yes, highlight my vault', 'Not right now')}
          </>
        );
      case 'orientation':
        return (
          <>
            <Text style={styles.title}>How do you hold your phone?</Text>
            <Text style={styles.body}>The player opens in this orientation.</Text>
            <View style={styles.options}>
              {ORIENTATIONS.map((opt) => {
                const selected = answers.orientation === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    testID={`onboarding-orientation-${opt.id}`}
                    style={[styles.option, selected && styles.optionSelected]}
                    onPress={() => set('orientation', opt.id)}
                  >
                    <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.optionDetail}>{opt.detail}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        );
      case 'notifications':
        return (
          <>
            <Text style={styles.emoji}>🔔</Text>
            <Text style={styles.title}>Hear about new features?</Text>
            <Text style={styles.body}>
              An occasional note when Playsz gets something new. No spam, and you can
              turn it off any time in Settings.
            </Text>
            {yesNo('notifications', 'Yes, notify me', 'No thanks')}
          </>
        );
    }
  };

  const isYesNoStep =
    step === 'subtitles' || step === 'resume' || step === 'vault' || step === 'notifications';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']} testID="onboarding-screen">
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.topBar}>
        <Pressable
          testID="onboarding-back"
          hitSlop={12}
          disabled={index === 0}
          onPress={() => setIndex((i) => Math.max(0, i - 1))}
        >
          <Text style={[styles.back, index === 0 && styles.hidden]}>Back</Text>
        </Pressable>
        <Text style={styles.counter}>
          {index + 1} of {STEPS.length}
        </Text>
        <View style={styles.backSpacer} />
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[styles.progressFill, { width: `${((index + 1) / STEPS.length) * 100}%` }]}
        />
      </View>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {renderStep()}
        </ScrollView>
        {!isYesNoStep ? (
          <View style={styles.footer}>
            <Pressable
              testID="onboarding-continue"
              accessibilityRole="button"
              style={[styles.cta, saving && styles.ctaDisabled]}
              disabled={saving}
              onPress={next}
            >
              <Text style={styles.ctaLabel}>
                {step === 'welcome' ? 'Get started' : 'Continue'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    flex: { flex: 1 },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 8,
    },
    back: { color: c.accent, fontWeight: '700', width: 64, fontSize: 16 },
    hidden: { opacity: 0 },
    backSpacer: { width: 64 },
    counter: { flex: 1, textAlign: 'center', color: c.textMuted, fontWeight: '700' },
    progressTrack: {
      height: 6,
      marginHorizontal: 20,
      borderRadius: 999,
      backgroundColor: c.surfaceElevated,
      overflow: 'hidden',
    },
    progressFill: { height: 6, borderRadius: 999, backgroundColor: c.accent },
    content: { padding: 24, paddingTop: 36, gap: 16, flexGrow: 1 },
    emoji: { fontSize: 56 },
    title: { color: c.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
    body: { color: c.textMuted, fontSize: 16, lineHeight: 24 },
    input: {
      marginTop: 8,
      backgroundColor: c.inputBackground,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 18,
      color: c.text,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
    chip: {
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: c.surface,
    },
    speed: {
      minWidth: 92,
      alignItems: 'center',
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 16,
      backgroundColor: c.surface,
    },
    chipSelected: { borderColor: c.accent, backgroundColor: c.accentDim },
    chipLabel: { color: c.text, fontWeight: '700', fontSize: 15 },
    chipLabelSelected: { color: c.accent },
    options: { gap: 12, marginTop: 12 },
    option: {
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 18,
      paddingVertical: 18,
      backgroundColor: c.surface,
      gap: 4,
    },
    optionSelected: { borderColor: c.accent, backgroundColor: c.surfaceElevated },
    optionLabel: { color: c.text, fontWeight: '800', fontSize: 17 },
    optionLabelSelected: { color: c.accent },
    optionDetail: { color: c.textMuted, fontSize: 14 },
    footer: { paddingHorizontal: 24, paddingBottom: 12, paddingTop: 8 },
    cta: {
      backgroundColor: c.accent,
      borderRadius: 999,
      paddingVertical: 17,
      alignItems: 'center',
    },
    ctaDisabled: { opacity: 0.5 },
    ctaLabel: { color: c.accentDim, fontWeight: '800', fontSize: 17 },
  });
