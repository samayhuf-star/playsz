import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ThemeColors } from '@/constants/colors';
import { loadEntitlement } from '@/lib/entitlement';
import { completeOnboarding } from '@/lib/onboarding';
import { useColorSchemeName, useThemedStyles } from '@/theme';

const SLIDES = [
  {
    key: 'vault',
    title: 'Hide videos behind Face ID',
    body: 'Playsz is a private video vault. Move personal videos into a vault that opens only with Face ID or your passcode.',
  },
  {
    key: 'offline',
    title: 'Out of Photos, off the cloud',
    body: 'Vaulted videos are kept in private storage on this device. No account, no ads, and nothing is uploaded.',
  },
  {
    key: 'player',
    title: 'A player for what you hide',
    body: 'Watch inside the vault with speed, loop, A-B repeat, subtitles and picture in picture. The free vault holds 10 videos; Pro lifts the cap.',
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
    if (entitlement.isPro) {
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
