/** One Home screen tile: icon, title, one-line subtitle, optional alert tone. */

import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../config/theme';
import type { TileTone } from '../utils/maintenanceSummary';

export type TileIcon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface HomeTileProps {
  icon: TileIcon;
  title: string;
  subtitle: string;
  tone?: TileTone;
  /** wide: full row. half: two per row. small: three per row, for the less used screens. */
  size?: TileSize;
  onPress: () => void;
}

export type TileSize = 'wide' | 'half' | 'small';

const TONE_COLOR: Record<TileTone, string> = {
  // Readable in windshield glare: ~5.5:1 on the tile (the dimmer grey used
  // elsewhere in the app is ~3.7:1, under the 4.5:1 minimum for 12pt text).
  normal: 'rgb(185, 178, 165)',
  warn: colors.amber,
  bad: 'rgb(240, 80, 60)',
};

export function HomeTile({ icon, title, subtitle, tone = 'normal', size = 'half', onPress }: HomeTileProps) {
  const alert = tone !== 'normal';
  const wide = size === 'wide';
  const small = size === 'small';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        wide ? styles.wide : small ? styles.small : styles.half,
        alert && { borderColor: TONE_COLOR[tone] },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
    >
      <View style={wide ? styles.rowContent : styles.colContent}>
        <MaterialCommunityIcons name={icon} size={wide ? 44 : small ? 28 : 38} color={colors.amber} />
        <View style={wide ? styles.wideText : styles.centerText}>
          <Text style={[styles.title, wide && styles.titleBig, small && styles.titleSmall]} numberOfLines={small ? 2 : 1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: TONE_COLOR[tone] }]} numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {subtitle}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: 'rgba(35, 32, 26, 0.90)',
    borderWidth: 2,
    borderColor: 'rgba(255, 220, 160, 0.33)',
    borderRadius: 14,
    padding: 14,
    justifyContent: 'center',
  },
  half: { width: '48.5%', minHeight: 130 },
  wide: { width: '100%', minHeight: 110 },
  small: { width: '31.5%', minHeight: 104, padding: 8 },
  pressed: { opacity: 0.7 },
  colContent: { alignItems: 'center', gap: 8 },
  rowContent: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  centerText: { alignItems: 'center' },
  wideText: { flex: 1 },
  title: {
    color: colors.textPrimary,
    fontSize: fonts.sizeMd,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  titleBig: { fontSize: fonts.sizeLg },
  titleSmall: { fontSize: fonts.sizeSm, textAlign: 'center' },
  subtitle: {
    fontSize: fonts.sizeXs,
    fontWeight: '700',
    marginTop: 2,
  },
});
