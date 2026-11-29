import AsyncStorage from '@react-native-async-storage/async-storage';

/** Answers from the first-launch onboarding. Stored only on this device. */
export type WatchKind = 'movies' | 'shows' | 'clips' | 'family' | 'lectures' | 'music' | 'sports';
export type DefaultOrientation = 'auto' | 'landscape' | 'portrait';

export type UserProfile = {
  name: string;
  watches: WatchKind[];
  /** Starting playback speed for every video (also the player's saved speed). */
  speed: number;
  /** Load a video's saved subtitle file automatically when it opens. */
  subtitlesOn: boolean;
  /** Jump back to where you stopped when a video opens again. */
  resumeOn: boolean;
  /** Show the Private Vault shortcut at the top of the library. */
  vaultInterest: boolean;
  orientation: DefaultOrientation;
  /** The user said yes to new-feature notifications (OneSignal consent). */
  notifications: boolean;
  completedAt: number;
};

export const WATCH_KINDS: { id: WatchKind; label: string }[] = [
  { id: 'movies', label: 'Movies' },
  { id: 'shows', label: 'TV episodes' },
  { id: 'clips', label: 'Phone clips' },
  { id: 'family', label: 'Family videos' },
  { id: 'lectures', label: 'Lectures & courses' },
  { id: 'music', label: 'Music videos' },
  { id: 'sports', label: 'Sports & workouts' },
];

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  watches: [],
  speed: 1,
  subtitlesOn: true,
  resumeOn: true,
  vaultInterest: true,
  orientation: 'auto',
  notifications: false,
  completedAt: 0,
};

const KEY = 'playsz:profile:v1';

let cache: UserProfile | null = null;

export async function loadProfile(): Promise<UserProfile> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    cache = { ...DEFAULT_PROFILE, ...parsed };
    return cache;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export async function hasCompletedOnboarding(): Promise<boolean> {
  return (await loadProfile()).completedAt > 0;
}

export async function saveProfile(next: Partial<UserProfile>): Promise<UserProfile> {
  const merged = { ...(await loadProfile()), ...next };
  cache = merged;
  await AsyncStorage.setItem(KEY, JSON.stringify(merged));
  return merged;
}

/** "Good evening, Sam" style greeting; falls back to a plain greeting without a name. */
export function greetingFor(name: string, now: Date = new Date()): string {
  const hour = now.getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const trimmed = name.trim();
  return trimmed ? `${part}, ${trimmed}` : part;
}
