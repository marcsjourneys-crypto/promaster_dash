/**
 * Draws one gauge page: rows of slots that fill the available height, no
 * scrolling. Each slot measures itself so the gauge (bar or dial) can size to fit.
 */

import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, type LayoutChangeEvent } from 'react-native';
import { GaugeCard } from './GaugeCard';
import { DialGauge } from './DialGauge';
import { GaugeInfoButton } from './GaugeInfoButton';
import { gaugeVideo } from '../data/gaugeVideos';
import { colors, fonts } from '../config/theme';
import { LAYOUTS, type GaugePage, type GaugeStyle } from '../config/gaugeLayout';
import { gaugeLabel, type GaugeId } from '../config/displayGauges';
import { barScale, displayGaugeValues, type GaugeReadings } from '../utils/gaugeFormat';
import type { Mode01Discovery } from '../config/pidRegistry';
import type { Units } from '../utils/units';

interface GaugeLayoutProps {
  page: GaugePage;
  readings: GaugeReadings;
  units: Units;
  discovery: Mode01Discovery;
  /** Bar or dial for every slot. */
  gaugeStyle: GaugeStyle;
  /** Edit mode: slots are outlined and tappable. */
  editing?: boolean;
  onSlotPress?: (index: number) => void;
  /** Show the "i" explainer-video button on gauges that have a video (never while editing). */
  showInfo?: boolean;
}

export function GaugeLayout({
  page, readings, units, discovery, gaugeStyle, editing, onSlotPress, showInfo,
}: GaugeLayoutProps) {
  let index = 0;
  return (
    <View style={styles.page}>
      {LAYOUTS[page.layout].rows.map((row, r) => (
        <View key={r} style={[styles.row, { flex: row.flex }]}>
          {Array.from({ length: row.cols }, () => {
            const i = index++;
            return (
              <Slot
                // Keyed by layout so a layout change remounts the slot and it
                // re-measures, instead of drawing one frame at the old size.
                key={`${page.layout}-${i}`}
                id={page.slots[i] ?? null}
                readings={readings}
                units={units}
                discovery={discovery}
                gaugeStyle={gaugeStyle}
                editing={!!editing}
                showInfo={!!showInfo && !editing}
                onPress={onSlotPress ? () => onSlotPress(i) : undefined}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

interface SlotProps {
  id: GaugeId | null;
  readings: GaugeReadings;
  units: Units;
  discovery: Mode01Discovery;
  gaugeStyle: GaugeStyle;
  editing: boolean;
  showInfo: boolean;
  onPress?: () => void;
}

/** Dial info icon: a share of the dial, kept between these sizes (points). */
const DIAL_INFO_MIN = 16;
const DIAL_INFO_MAX = 28;

function Slot({ id, readings, units, discovery, gaugeStyle, editing, showInfo, onPress }: SlotProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const video = showInfo && id !== null ? gaugeVideo(id) : null;

  const body = id === null
    ? <View style={styles.empty}><Text style={styles.emptyText}>{editing ? '+ ADD' : ''}</Text></View>
    : (() => {
        const { unsupported: _u, ...card } = displayGaugeValues(id, readings, units, discovery);
        return gaugeStyle === 'dial'
          ? <DialGauge {...card} width={size.w} height={size.h} />
          : <GaugeCard {...card} scale={barScale(size.w, size.h)} video={video} />;
      })();

  return (
    <Pressable
      style={[styles.slot, editing && styles.slotEditing]}
      onLayout={onLayout}
      onPress={onPress}
      disabled={!editing}
      // Outside edit mode a disabled Pressable would read as "dimmed" to VoiceOver.
      accessible={editing}
      accessibilityRole={editing ? 'button' : undefined}
      accessibilityLabel={editing ? `Change slot: ${id === null ? 'empty' : gaugeLabel(id)}` : undefined}
    >
      {size.h > 0 && body}
      {/*
        Dial: the "i" sits in the card's empty bottom-right corner. It is an
        overlay, not inside DialGauge, because the dial is one VoiceOver item
        that hides its children; here the button stays reachable.
      */}
      {video && gaugeStyle === 'dial' && size.h > 0 && (
        <View style={styles.dialInfo}>
          <GaugeInfoButton
            video={video}
            size={Math.min(DIAL_INFO_MAX, Math.max(DIAL_INFO_MIN, Math.min(size.w, size.h) * 0.11))}
          />
        </View>
      )}
      {editing && id !== null && <Text style={styles.changeTag}>CHANGE</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  slot: { flex: 1, borderRadius: 10 },
  slotEditing: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.amber },
  empty: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { color: colors.amber, fontSize: fonts.sizeSm, fontWeight: '900', letterSpacing: 1 },
  dialInfo: { position: 'absolute', right: 12, bottom: 12 },
  changeTag: {
    position: 'absolute',
    top: 6,
    right: 8,
    color: colors.amber,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
