import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ThemeColors } from '@/constants/colors';
import { VideoPickerModal } from '@/components/video-picker-modal';
import { VideoThumb } from '@/components/video-thumb';
import { formatBytes } from '@/lib/format';
import { markLibraryChanged } from '@/lib/library';
import { useIapContext } from '@/providers/iap-provider';
import { unlockPrivateFolder, usePrivateUnlocked } from '@/lib/private-lock';
import { getResumeFractions } from '@/lib/resume-position';
import {
  addPrivateItem,
  canAddPrivateItem,
  deleteOriginalsFromLibrary,
  listPrivateItems,
  privateCacheId,
  privateItemUri,
  removePrivateItem,
  restorePrivateItemToLibrary,
  type PrivateItem,
} from '@/lib/private-folder';
import { useColorSchemeName, useThemedStyles } from '@/theme';

function formatSize(size?: number): string {
  return formatBytes(size) ?? 'File';
}

export default function PrivateFolderScreen() {
  const router = useRouter();
  const scheme = useColorSchemeName();
  const styles = useThemedStyles(createStyles);
  const [items, setItems] = useState<PrivateItem[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [resume, setResume] = useState<Record<string, number>>({});
  const [authBusy, setAuthBusy] = useState(false);
  const [authNote, setAuthNote] = useState<string | null>(null);
  const unlocked = usePrivateUnlocked();
  const { isPro } = useIapContext();
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState(false);

  const reload = useCallback(async () => {
    const next = await listPrivateItems();
    setItems(next);
    setResume(await getResumeFractions(next.map((item) => privateCacheId(item))));
  }, []);

  const authenticate = useCallback(async () => {
    setAuthBusy(true);
    try {
      const result = await unlockPrivateFolder();
      setAuthNote(result.ok ? null : result.message);
    } catch (err) {
      setAuthNote(err instanceof Error ? err.message : 'Could not unlock.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  // Ask for Face ID / passcode as soon as the locked screen opens.
  useEffect(() => {
    if (!unlocked) {
      setItems([]);
      void authenticate();
    }
  }, [authenticate, unlocked]);

  useFocusEffect(
    useCallback(() => {
      if (unlocked) {
        void reload();
      }
    }, [reload, unlocked])
  );

  const openItem = (item: PrivateItem) => {
    // Plays from the sandbox copy: <documentDirectory>/private-folder/<storedName>.
    router.push({
      pathname: '/player',
      params: { id: privateCacheId(item), title: item.filename },
    });
  };

  if (!unlocked) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.back}>Back</Text>
          </Pressable>
          <Text style={styles.topTitle}>Private Vault</Text>
          <View style={styles.backSpacer} />
        </View>
        <View style={styles.lockedBox}>
          <Text style={styles.messageTitle}>Your vault is locked</Text>
          <Text style={styles.messageBody}>
            Unlock with Face ID, Touch ID, fingerprint or your device passcode. It locks
            again whenever Playsz goes to the background.
          </Text>
          {authNote ? <Text style={styles.note}>{authNote}</Text> : null}
          <Pressable
            style={styles.unlockBtn}
            disabled={authBusy}
            onPress={() => void authenticate()}
          >
            <Text style={styles.unlockLabel}>{authBusy ? 'Checking' : 'Unlock'}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const onRestore = async (item: PrivateItem) => {
    try {
      await restorePrivateItemToLibrary(item);
      setNote(`Restored ${item.filename} to the media library. It is also still in the vault.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not restore that file.');
    }
  };

  const onRemove = (item: PrivateItem) => {
    Alert.alert(
      'Remove from the vault?',
      `${item.filename} will be deleted from the vault. Restore it to the library first if you still want a copy there.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const result = await removePrivateItem(item.id);
              setItems(await listPrivateItems());
              setNote(`Removed. The vault now has ${result.count} item(s).`);
            })();
          },
        },
      ]
    );
  };

  const onAddVideos = async () => {
    const allowed = await canAddPrivateItem(isPro);
    if (!allowed.allowed) {
      setNote(`The free vault holds ${allowed.cap} videos. Unlock Pro for an unlimited vault.`);
      router.push('/paywall');
      return;
    }
    setPicking(true);
  };

  const onPickVideo = (video: { id?: string; uri: string; title: string }) => {
    setPicking(false);
    void (async () => {
      setAdding(true);
      try {
        const result = await addPrivateItem({
          sourceUri: video.uri,
          filename: video.title,
          sourceAssetId: video.id,
          isPro,
        });
        if (!result.allowed) {
          setNote(`The free vault holds ${result.cap} videos. Unlock Pro for an unlimited vault.`);
          router.push('/paywall');
          return;
        }
        setItems(await listPrivateItems());
        const addedNote = `Added ${video.title} to the vault (${result.count} of ${result.cap}).`;
        setNote(addedNote);
        if (result.verified && video.id) {
          Alert.alert(
            'Delete the original from Photos?',
            'The video is now in your vault. Deleting removes the original from your photo library (iOS keeps it in Recently Deleted for 30 days). The vault copy stays either way.',
            [
              { text: 'Keep', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => {
                  void (async () => {
                    const res = await deleteOriginalsFromLibrary([video.id as string]);
                    if (res.status === 'deleted') {
                      markLibraryChanged();
                      setNote(`${addedNote} Deleted the original from Photos.`);
                    } else {
                      setNote(`${addedNote} ${res.message}`);
                    }
                  })();
                },
              },
            ],
            { cancelable: true }
          );
        }
      } catch (err) {
        setNote(err instanceof Error ? err.message : 'Could not add that video.');
      } finally {
        setAdding(false);
      }
    })();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>Back</Text>
        </Pressable>
        <Text style={styles.topTitle}>Private Vault</Text>
        <Pressable testID="vault-add" onPress={() => void onAddVideos()} disabled={adding} hitSlop={12}>
          <Text style={styles.addLabel}>{adding ? 'Adding' : 'Add videos'}</Text>
        </Pressable>
      </View>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={items.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={
          <View style={styles.message}>
            <Text style={styles.messageTitle}>Your vault is empty</Text>
            <Text style={styles.messageBody}>
              Tap Add videos to move a video into the vault. The free vault
              holds 10 videos.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Pressable onPress={() => openItem(item)}>
              <VideoThumb
                request={{
                  cacheId: privateCacheId(item),
                  version: item.addedAt,
                  fileUri: privateItemUri(item),
                }}
                progress={resume[privateCacheId(item)] ?? 0}
              />
            </Pressable>
            <Pressable style={styles.rowBody} onPress={() => openItem(item)}>
              <Text style={styles.rowTitle} numberOfLines={2}>
                {item.filename}
              </Text>
              <Text style={styles.rowMeta}>{formatSize(item.size)}</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={() => void onRestore(item)}>
              <Text style={styles.smallLabel}>Restore</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={() => onRemove(item)}>
              <Text style={styles.smallLabel}>Remove</Text>
            </Pressable>
          </View>
        )}
      />
      <VideoPickerModal
        visible={picking}
        title="Add a video to the vault"
        onClose={() => setPicking(false)}
        onPick={onPickVideo}
      />
    </SafeAreaView>
  );
}

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    back: { color: c.accent, fontWeight: '700', width: 64 },
    backSpacer: { width: 64 },
    addLabel: { color: c.accent, fontWeight: '700', textAlign: 'right', width: 84 },
    topTitle: {
      flex: 1,
      color: c.text,
      textAlign: 'center',
      fontWeight: '700',
      fontSize: 16,
    },
    note: { color: c.text, paddingHorizontal: 20, paddingBottom: 8, fontSize: 13, lineHeight: 18 },
    list: { padding: 16, gap: 8, paddingBottom: 32 },
    emptyList: { flexGrow: 1, padding: 16 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: c.surface,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 14,
      padding: 12,
    },
    rowBody: { flex: 1, gap: 4 },
    rowTitle: { color: c.text, fontWeight: '600', fontSize: 15 },
    rowMeta: { color: c.textMuted, fontSize: 12 },
    smallBtn: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    smallLabel: { color: c.text, fontWeight: '700', fontSize: 12 },
    message: {
      padding: 20,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      gap: 8,
    },
    messageTitle: { color: c.text, fontSize: 18, fontWeight: '700' },
    lockedBox: {
      margin: 16,
      padding: 20,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      gap: 10,
    },
    unlockBtn: {
      alignSelf: 'flex-start',
      backgroundColor: c.accent,
      borderRadius: 999,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    unlockLabel: { color: c.accentDim, fontWeight: '800' },
    messageBody: { color: c.textMuted, fontSize: 14, lineHeight: 21 },
  });
