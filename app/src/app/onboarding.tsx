import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ThemeColors } from '@/constants/colors';
import { loadEntitlement } from '@/lib/entitlement';
import { completeOnboarding } from '@/lib/onboarding';
import { useColorSchemeName, useThemedStyles } from '@/theme';

const SLIDES = [
  {
    key: 'library',
    title: 'Play what is already on this phone',
    body: 'Playsz opens videos stored on this device. The player stays free, including playback, resume, and subtitles.',
  },
  {
    key: 'offline',
    title: Platform.OS === 'android' ? 'Offline. Your files stay yours' : 'No ads. Your files stay yours',
    body:
      Platform.OS === 'android'
        ? 'Nothing is uploaded. Playback works offline, and your videos stay in standard formats.'
        : 'Nothing is uploaded. Playback works offline, and your videos stay in standard formats.',
  },
  {
    key: 'private',
    title: 'A private folder, when you want one',
    body:
      Platform.OS === 'android'
        ? 'Lock copied videos with Face ID or your passcode. The private folder and exports are unlimited.'
        : 'Lock copied videos with Face ID or your passcode. Free includes a capped folder. Pro lifts that cap and the export cap.',
  },
] as const;

export default function OnboardingScreen() {
  const router = useRouter();
  const scheme = useColorSchemeName();
  const styles = useThemedStyles(createStyles);
  const [page, setPage] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const slide = SLIDES[page] ?? SLIDES[0];
  const last = page === SLIDES.length - 1;

  const finish = async () => {
    if (leaving) return;
    setLeaving(true);
    await completeOnboarding();
    const entitlement = await loadEntitlement();
    if (Platform.OS === 'android' || entitlement.isPro) {
      router.replace('/');
      return;
    }
    router.replace({ pathname: '/paywall', params: { after: 'onboarding' } });
  };

  const next = () => {
    if (last) {
      void finish();
      return;
    }
    setPage((current) => Math.min(current + 1, SLIDES.length - 1));
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']} testID="onboarding-screen">
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.top}>
        <Text style={styles.brand}>Playsz</Text>
        <Pressable testID="onboarding-skip" onPress={() => void finish()} hitSlop={12} disabled={leaving}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <View style={styles.slide}>
        <Text style={styles.title} testID={`onboarding-title-${slide.key}`}>
          {slide.title}
        </Text>
        <Text style={styles.body}>{slide.body}</Text>
      </View>

      <View style={styles.dots}>
        {SLIDES.map((slide, index) => (
          <View key={slide.key} style={[styles.dot, index === page && styles.dotActive]} />
        ))}
      </View>

      <Pressable
        testID="onboarding-next"
        style={[styles.cta, leaving && styles.ctaDisabled]}
        onPress={next}
        disabled={leaving}
      >
        <Text style={styles.ctaLabel}>{last ? 'Get started' : 'Continue'}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background, paddingHorizontal: 24, paddingBottom: 12 },
    top: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 8,
    },
    brand: { color: c.text, fontSize: 18, fontWeight: '800' },
    skip: { color: c.accent, fontWeight: '700', fontSize: 16 },
    slide: { flex: 1, justifyContent: 'center', gap: 14 },
    title: { color: c.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.5, lineHeight: 38 },
    body: { color: c.textMuted, fontSize: 17, lineHeight: 24 },
    dots: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginBottom: 18 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.border },
    dotActive: { width: 22, backgroundColor: c.accent },
    cta: {
      backgroundColor: c.accent,
      borderRadius: 999,
      paddingVertical: 16,
      alignItems: 'center',
    },
    ctaDisabled: { opacity: 0.5 },
    ctaLabel: { color: c.accentDim, fontWeight: '800', fontSize: 16 },
  });
