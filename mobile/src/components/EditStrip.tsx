/** Edit-mode controls above the gauge layout: layout choice, Bar | Dial, Cancel, Done. */

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, fonts } from '../config/theme';
import { LAYOUTS, LAYOUT_IDS, type GaugeStyle, type LayoutId } from '../config/gaugeLayout';

interface EditStripProps {
  layout: LayoutId;
  /** Not `onLayout`: that name is View's measurement callback. */
  onChangeLayout: (layout: LayoutId) => void;
  gaugeStyle: GaugeStyle;
  onChangeStyle: (style: GaugeStyle) => void;
  onCancel: () => void;
  onDone: () => void;
}

export function EditStrip({ layout, onChangeLayout, gaugeStyle, onChangeStyle, onCancel, onDone }: EditStripProps) {
  return (
    <View style={styles.strip}>
      <View style={styles.thumbs}>
        {LAYOUT_IDS.map((id) => (
          <Pressable
            key={id}
            style={[styles.thumb, id === layout && styles.thumbOn]}
            onPress={() => onChangeLayout(id)}
            accessibilityRole="button"
            accessibilityLabel={`Layout ${LAYOUTS[id].label}`}
            accessibilityState={{ selected: id === layout }}
          >
            <Thumb id={id} on={id === layout} />
          </Pressable>
        ))}
      </View>
      <View style={styles.actions}>
        <View style={styles.styleToggle}>
          {(['bar', 'dial'] as const).map((s) => (
            <Pressable
              key={s}
              style={[styles.styleBtn, gaugeStyle === s && styles.styleBtnOn]}
              onPress={() => onChangeStyle(s)}
              accessibilityRole="button"
              accessibilityLabel={s === 'bar' ? 'Bar gauges' : 'Dial gauges'}
              accessibilityState={{ selected: gaugeStyle === s }}
            >
              <Text style={[styles.btnText, gaugeStyle === s && styles.styleBtnOnText]}>
                {s.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.btn} onPress={onCancel} accessibilityRole="button">
          <Text style={styles.btnText}>CANCEL</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnDone]} onPress={onDone} accessibilityRole="button">
          <Text style={[styles.btnText, styles.btnDoneText]}>DONE</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** A tiny picture of the layout: rows of boxes in proportion. */
function Thumb({ id, on }: { id: LayoutId; on: boolean }) {
  const fill = on ? colors.amber : 'rgba(255, 220, 160, 0.45)';
  return (
    <View style={styles.thumbInner}>
      {LAYOUTS[id].rows.map((row, r) => (
        <View key={r} style={{ flex: row.flex, flexDirection: 'row', gap: 2 }}>
          {Array.from({ length: row.cols }, (_, c) => (
            <View key={c} style={{ flex: 1, backgroundColor: fill, borderRadius: 2 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    backgroundColor: colors.bgPill,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 10,
    padding: 8,
    marginBottom: 6,
    gap: 8,
  },
  thumbs: { flexDirection: 'row', justifyContent: 'space-between' },
  thumb: {
    width: 48,
    height: 56,
    padding: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
  },
  thumbOn: { borderColor: colors.amber, borderWidth: 2 },
  thumbInner: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDone: { backgroundColor: 'rgba(160, 120, 40, 0.90)', borderColor: colors.amber },
  btnText: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '900', letterSpacing: 1 },
  btnDoneText: { color: '#fff' },
  styleToggle: {
    flex: 1.3,
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    overflow: 'hidden',
  },
  styleBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  styleBtnOn: { backgroundColor: 'rgba(160, 120, 40, 0.90)' },
  styleBtnOnText: { color: '#fff' },
});
