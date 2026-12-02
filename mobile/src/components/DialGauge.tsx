/**
 * Round dial: a 240 degree arc open at the bottom, warn/crit zones from the
 * gauge's limits, and a pointer at the current value. Value and unit in the
 * middle, title in the bottom opening. Sizes itself to the slot it is given.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Line } from 'react-native-svg';
import { colors } from '../config/theme';
import { DIAL_START, DIAL_END, arcPath, dialZones, polar, valueToAngle } from '../utils/dialGeometry';
import { gaugeStatusLabel, type GaugeCardValues } from '../utils/gaugeFormat';

interface DialGaugeProps extends GaugeCardValues {
  /** The slot's measured size, in points. */
  width: number;
  height: number;
}

/**
 * Card frame padding (matches GaugeCard) plus breathing room round the circle.
 * The dial sizes from the slot's outer size, so INSET must stay larger than
 * the 2 pt dashed edit-mode border in GaugeLayout or the arc gets clipped.
 */
const FRAME = 5;
const INSET = 6;

/**
 * Text sizes already follow the slot, so iOS Dynamic Type is capped: at the
 * accessibility sizes it would push the centre text into the title.
 */
const MAX_FONT_SCALE = 1.2;

export function DialGauge({
  title, value, unit, rawValue, min, max, mode, warn, crit, width, height,
}: DialGaugeProps) {
  const d = Math.max(0, Math.min(width, height) - 2 * (FRAME + INSET));
  const sw = d * 0.09;            // arc thickness
  const c = d / 2;                // centre (x and y)
  const r = c - sw / 2 - 1;       // arc radius, to the middle of the stroke

  const angle = valueToAngle(rawValue, min, max);
  const zones = dialZones(mode, min, max, warn, crit);
  const status = gaugeStatusLabel(mode, rawValue, warn, crit);
  const at = (v: number) => valueToAngle(v, min, max) ?? DIAL_START;

  // The round cap adds half the needle width beyond the tip, so pull the tip
  // in by that much: the needle ends flush with the arc's outer edge.
  const needleW = Math.max(2, sw * 0.45);
  const tip = angle === null ? null : polar(c, c, r + sw / 2 - needleW / 2, angle);
  const tail = angle === null ? null : polar(c, c, r * 0.68, angle);

  // One VoiceOver item per dial ("Coolant 210 °F caution"), not four.
  const a11yLabel = [title, value, unit, status.toLowerCase()].filter(Boolean).join(' ');

  return (
    <View style={styles.card} accessible accessibilityLabel={a11yLabel}>
      <View style={styles.inner} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {d > 0 && (
          <View style={{ width: d, height: d }}>
            <Svg width={d} height={d}>
              <Path
                d={arcPath(c, c, r, DIAL_START, DIAL_END)}
                stroke={colors.segEmpty}
                strokeWidth={sw}
                fill="none"
              />
              {zones.map((z, i) => (
                <Path
                  key={i}
                  d={arcPath(c, c, r, at(z.from), at(z.to))}
                  stroke={z.level === 'crit' ? colors.segCrit : colors.segWarn}
                  strokeWidth={sw}
                  fill="none"
                />
              ))}
              {tip && tail && (
                <Line
                  x1={tail.x} y1={tail.y} x2={tip.x} y2={tip.y}
                  stroke={colors.textPrimary}
                  strokeWidth={needleW}
                  strokeLinecap="round"
                />
              )}
            </Svg>

            {/* Value, unit and status, centred inside the arc. */}
            <View style={[styles.centre, { paddingHorizontal: d * 0.2 }]} pointerEvents="none">
              <Text
                style={[styles.value, { fontSize: d * 0.22 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.5}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {value}
              </Text>
              <Text
                style={[styles.unit, { fontSize: d * 0.08 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {unit}
              </Text>
              {status !== '' && (
                <Text
                  style={[styles.status, { fontSize: d * 0.065 }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                >
                  {status}
                </Text>
              )}
            </View>

            {/* Title in the opening at the bottom of the arc. */}
            <Text
              style={[styles.title, { fontSize: d * 0.085, bottom: d * 0.03, left: d * 0.15, right: d * 0.15 }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              pointerEvents="none"
            >
              {title}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Same frame as GaugeCard, so switching style keeps the screen's look.
  card: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: 'rgba(70, 62, 48, 0.86)',
    padding: FRAME,
  },
  inner: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  centre: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    color: colors.textPrimary,
    fontWeight: '900',
    textAlign: 'center',
  },
  unit: {
    color: colors.textMuted,
    fontWeight: '800',
  },
  status: {
    color: colors.textSecondary,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  title: {
    position: 'absolute',
    color: colors.textSecondary,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
});
