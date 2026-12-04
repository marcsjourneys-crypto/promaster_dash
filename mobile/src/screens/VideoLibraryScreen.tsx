/**
 * Video Library: the ProMasters Only how-to videos, grouped in collapsible
 * categories, with search. Tapping a video opens it in YouTube.
 */

import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, Pressable, Image, StyleSheet, SafeAreaView, Linking, Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../config/theme';
import { VIDEO_CATEGORIES, type Video } from '../data/videos';
import { filterCategories, thumbUrl, videoCount, watchUrl } from '../utils/videoLibrary';

interface VideoLibraryScreenProps {
  onBack: () => void;
}

/** ~5.5:1 on the background; the readable grey used on Home. */
const READABLE_GREY = 'rgb(185, 178, 165)';

function openVideo(v: Video) {
  Linking.openURL(watchUrl(v.id)).catch(() =>
    Alert.alert("Can't open video", `Couldn't open "${v.title}" in YouTube.`),
  );
}

export function VideoLibraryScreen({ onBack }: VideoLibraryScreenProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  const shown = useMemo(() => filterCategories(VIDEO_CATEGORIES, query), [query]);
  const count = videoCount(shown);
  const searching = query.trim() !== '';

  const toggle = (name: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable
          style={styles.backBtn}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backBtnText} maxFontSizeMultiplier={1.4}>← Back</Text>
        </Pressable>
        <Text style={styles.title} maxFontSizeMultiplier={1.4}>VIDEO LIBRARY</Text>
        <Text style={styles.count} accessibilityLabel={`${count} videos shown`}>{count}</Text>
      </View>

      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <MaterialCommunityIcons name="magnify" size={20} color={READABLE_GREY} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search videos or categories"
            placeholderTextColor={READABLE_GREY}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            returnKeyType="search"
            accessibilityLabel="Search videos"
            maxFontSizeMultiplier={1.4}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {shown.map((cat) => {
          // While searching, every matching category is open so results are visible.
          const expanded = searching || open.has(cat.name);
          return (
            <View key={cat.name} style={styles.category}>
              <Pressable
                onPress={() => toggle(cat.name)}
                disabled={searching}
                style={({ pressed }) => [styles.catHeader, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`${cat.name}, ${cat.videos.length} ${cat.videos.length === 1 ? 'video' : 'videos'}`}
                accessibilityState={{ expanded }}
              >
                <Text style={[styles.catName, expanded && styles.catNameOpen]} maxFontSizeMultiplier={1.4}>
                  {cat.name}
                </Text>
                <MaterialCommunityIcons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={26}
                  color={READABLE_GREY}
                />
              </Pressable>
              {expanded && cat.videos.map((v) => <VideoRow key={v.id} video={v} />)}
            </View>
          );
        })}

        {shown.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyText} maxFontSizeMultiplier={1.4}>
              {searching ? `No videos match "${query.trim()}"` : 'No videos yet'}
            </Text>
            {searching && (
              <Pressable
                onPress={() => setQuery('')}
                style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={styles.clearBtnText} maxFontSizeMultiplier={1.4}>CLEAR</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const VideoRow = React.memo(function VideoRow({ video }: { video: Video }) {
  return (
    <Pressable
      onPress={() => openVideo(video)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityLabel={video.title}
      accessibilityHint="Opens in YouTube"
    >
      {/* The thumbnail loads from YouTube; offline, the play icon shows instead. */}
      <View style={styles.thumbBox}>
        <MaterialCommunityIcons name="play-circle-outline" size={28} color={READABLE_GREY} />
        <Image source={{ uri: thumbUrl(video.id) }} style={styles.thumb} accessible={false} />
      </View>
      <Text style={styles.videoTitle} maxFontSizeMultiplier={1.4}>{video.title}</Text>
      <MaterialCommunityIcons name="open-in-new" size={22} color={READABLE_GREY} />
    </Pressable>
  );
});

const THUMB_W = 112;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.bgPill,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
  },
  backBtnText: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: fonts.sizeLg, fontWeight: '900', letterSpacing: 1, flex: 1 },
  count: { color: colors.textMuted, fontSize: fonts.sizeSm, fontWeight: '700' },
  controls: { paddingHorizontal: 12, paddingBottom: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 8,
    backgroundColor: colors.bgPill,
  },
  searchInput: { flex: 1, minHeight: 44, color: colors.textPrimary, fontSize: fonts.sizeMd },
  list: { paddingHorizontal: 12, paddingBottom: 24 },
  category: { borderBottomWidth: 1, borderBottomColor: colors.amberBorder },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 12,
  },
  catName: { flex: 1, color: colors.textPrimary, fontSize: fonts.sizeLg, fontWeight: '800' },
  catNameOpen: { color: colors.amber },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    minHeight: 44,
  },
  thumbBox: {
    width: THUMB_W,
    height: (THUMB_W * 9) / 16,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.bgPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { ...StyleSheet.absoluteFillObject },
  videoTitle: { flex: 1, color: colors.textPrimary, fontSize: fonts.sizeMd, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  empty: { alignItems: 'center', marginTop: 40, gap: 16 },
  emptyText: { color: colors.textMuted, fontSize: fonts.sizeMd, textAlign: 'center' },
  clearBtn: {
    minHeight: 44,
    minWidth: 120,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 8,
  },
  clearBtnText: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '900' },
});
