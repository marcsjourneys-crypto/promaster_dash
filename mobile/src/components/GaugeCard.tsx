/** Metal-style gauge card with value display and segment bar. */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SegmentBar } from './SegmentBar';
import { colors, fonts } from '../config/theme';

import type { GaugeMode } from '../config/pidRegistry';

interface GaugeCardProps {
  title: string;
  value: string;        // Formatted display value like "225" or "--"
  unit: string;         // "°F" or "V"
  rawValue: number | null;
  min: number;
  max: number;
  mode: GaugeMode;
  warn: number | null;
  crit: number | null;
  /** Display multiplier, from the slot size (barScale). 1 = a ~170 x 140 pt card. */
  scale?: number;
}

export function GaugeCard({
  title,
  value,
  unit,
  rawValue,
  min,
  max,
  mode,
  warn,
  crit,
  scale = 1,
}: GaugeCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.inner}>
        <Text style={[styles.title, { fontSize: fonts.sizeMd * scale }]}>{title}</Text>
        <View style={styles.valueRow}>
          {/* Shrinks rather than pushing the unit out of a narrow slot (e.g. "2500 RPM" in a half-width card). */}
          <Text
            style={[styles.value, { fontSize: fonts.size2xl * scale }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
          >
            {value}
          </Text>
          <Text style={[styles.unit, { fontSize: fonts.sizeLg * scale }]}>{unit}</Text>
        </View>
        <View style={styles.barContainer}>
          <SegmentBar
            value={rawValue}
            min={min}
            max={max}
            mode={mode}
            warn={warn}
            crit={crit}
            scale={scale}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: 'rgba(70, 62, 48, 0.86)',
    padding: 5,
  },
  inner: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: colors.bgCard,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    justifyContent: 'space-between',
    overflow: 'hidden', // backstop: never draw into the neighbouring slot
  },
  title: {
    color: colors.textSecondary,
    fontSize: fonts.sizeMd,
    fontWeight: '900',
    letterSpacing: 1,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
  },
  value: {
    color: colors.textPrimary,
    fontSize: fonts.size2xl,
    fontWeight: '900',
    flexShrink: 1,
  },
  unit: {
    color: colors.textMuted,
    fontSize: fonts.sizeLg,
    fontWeight: '800',
    marginLeft: 4,
    flexShrink: 0,
  },
  barContainer: {
    marginTop: 8,
  },
});
