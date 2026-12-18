/** Small "i" on a gauge: opens the YouTube video that explains it. */

import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../config/theme';
import { openVideo } from '../services/openVideo';
import type { GaugeVideo } from '../data/gaugeVideos';

interface GaugeInfoButtonProps {
  video: GaugeVideo;
  /** Icon size in points; the touch area is padded out to about 44 pt. */
  size: number;
}

export function GaugeInfoButton({ video, size }: GaugeInfoButtonProps) {
  const slop = Math.max(0, (44 - size) / 2);
  return (
    <Pressable
      onPress={() => openVideo(video)}
      hitSlop={slop}
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityLabel={`${video.title} video`}
      accessibilityHint="Opens a video explaining this gauge in YouTube"
    >
      <MaterialCommunityIcons name="information-outline" size={size} color={colors.amber} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
});
