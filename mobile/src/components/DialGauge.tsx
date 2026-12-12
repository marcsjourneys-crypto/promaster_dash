/**
 * Round dial: a 240 degree scale open at the bottom, with major and minor
 * ticks, numbered majors (when there is room), a red band over the danger
 * zone only, and a needle at the current value. Value and unit in the
 * middle, title in the bottom opening. Sizes itself to the slot it is given.
 */

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Path, Line, Text as SvgText } from 'react-native-svg';
import { colors } from '../config/theme';
import {
  DIAL_START, arcPath, dialRedZones, dialTicks, formatTick, polar, valueToAngle,
} from '../utils/dialGeometry';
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

/** Below this dial size the scale numbers would be unreadable, so only ticks show. */
const LABEL_MIN_D = 120;

/**
 * The needle glides to each new reading instead of jumping. Readings arrive
 * about once a second (RPM, speed), so a move a little shorter than that
 * keeps the needle in motion between them. It is a rotation on the native
 * thread: the rest of the dial does not redraw while it moves.
 */
const NEEDLE_MS = 700;

/** Minor ticks: the major tick colour, dimmed, so the labelled ones stand out. */
const MINOR_TICK = 'rgba(230, 215, 190, 0.45)';

export function DialGauge({
  title, value, unit, rawValue, min, max, mode, warn, crit, width, height,
}: DialGaugeProps) {
  const d = Math.max(0, Math.min(width, height) - 2 * (FRAME + INSET));
  const c = d / 2;                       // centre (x and y)
  const R = c - 1;                       // outer edge of the tick ring
  const majorLen = d * 0.085;
  const minorLen = d * 0.045;
  const redW = d * 0.05;                 // red danger band, on the outer edge
  const labelSize = d * 0.07;
  const labelR = R - majorLen - labelSize * 0.85;
  const showLabels = d >= LABEL_MIN_D;

  const angle = valueToAngle(rawValue, min, max);
  const red = dialRedZones(mode, min, max, warn, crit);
  const ticks = dialTicks(min, max);
  const status = gaugeStatusLabel(mode, rawValue, warn, crit);
  const at = (v: number) => valueToAngle(v, min, max) ?? DIAL_START;
  const tick = (v: number, len: number) => {
    const a = at(v);
    return { o: polar(c, c, R, a), i: polar(c, c, R - len, a) };
  };

  // The round cap adds half the needle width beyond the tip, so pull the tip
  // in by that much: the needle ends inside the major ticks. Drawn pointing
  // at 12 o'clock and rotated into place by the animated view below.
  const needleW = Math.max(2, d * 0.035);
  const tip = polar(c, c, R - majorLen * 0.35 - needleW / 2, 0);
  const tail = polar(c, c, R * 0.6, 0);

  const needleAngle = useRef(new Animated.Value(angle ?? DIAL_START)).current;
  useEffect(() => {
    if (angle === null) return;
    const move = Animated.timing(needleAngle, {
      toValue: angle,
      duration: NEEDLE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    move.start();
    return () => move.stop();
  }, [angle, needleAngle]);
  const rotate = needleAngle.interpolate({
    inputRange: [-360, 360],
    outputRange: ['-360deg', '360deg'],
  });

  // One VoiceOver item per dial ("Coolant 210 °F caution"), not four.
  const a11yLabel = [title, value, unit, status.toLowerCase()].filter(Boolean).join(' ');

  return (
    <View style={styles.card} accessible accessibilityLabel={a11yLabel}>
      <View style={styles.inner} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {d > 0 && (
          <View style={{ width: d, height: d }}>
            <Svg width={d} height={d}>
              {red.map((z, i) => (
                <Path
                  key={`z${i}`}
                  d={arcPath(c, c, R - redW / 2, at(z.from), at(z.to))}
                  stroke={colors.segCrit}
                  strokeWidth={redW}
                  fill="none"
                />
              ))}
              {ticks.minor.map((v) => {
                const t = tick(v, minorLen);
                return (
                  <Line
                    key={`n${v}`}
                    x1={t.o.x} y1={t.o.y} x2={t.i.x} y2={t.i.y}
                    stroke={MINOR_TICK}
                    strokeWidth={Math.max(1, d * 0.007)}
                  />
                );
              })}
              {ticks.major.map((v) => {
                const t = tick(v, majorLen);
                return (
                  <Line
                    key={`m${v}`}
                    x1={t.o.x} y1={t.o.y} x2={t.i.x} y2={t.i.y}
                    stroke={colors.textSecondary}
                    strokeWidth={Math.max(1.5, d * 0.014)}
                  />
                );
              })}
              {showLabels && ticks.major.map((v) => {
                const p = polar(c, c, labelR, at(v));
                return (
                  <SvgText
                    key={`l${v}`}
                    x={p.x}
                    y={p.y + labelSize * 0.35}
                    fontSize={labelSize}
                    fontWeight="700"
                    fill={colors.textSecondary}
                    textAnchor="middle"
                  >
                    {formatTick(v, ticks.step)}
                  </SvgText>
                );
              })}
            </Svg>

            {angle !== null && (
              <Animated.View
                style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}
                pointerEvents="none"
              >
                <Svg width={d} height={d}>
                  {/* Dark edge so the needle reads over the red band too. */}
                  <Line
                    x1={tail.x} y1={tail.y} x2={tip.x} y2={tip.y}
                    stroke="rgba(0, 0, 0, 0.55)"
                    strokeWidth={needleW + 2}
                    strokeLinecap="round"
                  />
                  <Line
                    x1={tail.x} y1={tail.y} x2={tip.x} y2={tip.y}
                    stroke={colors.needle}
                    strokeWidth={needleW}
                    strokeLinecap="round"
                  />
                </Svg>
              </Animated.View>
            )}

            {/* Value, unit and status, centred inside the arc. */}
            <View style={[styles.centre, { paddingHorizontal: d * (showLabels ? 0.27 : 0.2) }]} pointerEvents="none">
              <Text
                style={[styles.value, { fontSize: d * (showLabels ? 0.19 : 0.22) }]}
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
