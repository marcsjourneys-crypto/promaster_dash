/** Choose the gauge for one slot. Gauges elsewhere on the page are marked. */

import React from 'react';
import { Modal, View, Text, Pressable, FlatList, StyleSheet, SafeAreaView } from 'react-native';
import { colors, fonts } from '../config/theme';
import { DISPLAY_GAUGE_IDS, gaugeLabel, type GaugeId } from '../config/displayGauges';
import { displayGaugeValues, type GaugeReadings } from '../utils/gaugeFormat';
import type { Mode01Discovery } from '../config/pidRegistry';
import type { Units } from '../utils/units';

interface GaugePickerProps {
  visible: boolean;
  slotIndex: number;
  slots: (GaugeId | null)[];
  readings: GaugeReadings;
  units: Units;
  discovery: Mode01Discovery;
  onPick: (id: GaugeId | null) => void;
  onClose: () => void;
}

export function GaugePicker({
  visible, slotIndex, slots, readings, units, discovery, onPick, onClose,
}: GaugePickerProps) {
  const rows: (GaugeId | null)[] = [...DISPLAY_GAUGE_IDS, null];
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>SLOT {slotIndex + 1}</Text>
          <Pressable style={styles.close} onPress={onClose} accessibilityRole="button">
            <Text style={styles.closeText}>CLOSE</Text>
          </Pressable>
        </View>
        <FlatList
          data={rows}
          keyExtractor={(id) => id ?? '__empty'}
          renderItem={({ item: id }) => {
            const current = slots[slotIndex] === id;
            const elsewhere = id !== null && !current ? slots.indexOf(id) : -1;
            const v = id === null ? null : displayGaugeValues(id, readings, units, discovery);
            return (
              <Pressable
                style={[styles.row, current && styles.rowCurrent]}
                onPress={() => onPick(id)}
                accessibilityRole="button"
                accessibilityState={{ selected: current }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, elsewhere >= 0 && styles.dim]}>
                    {id === null ? 'EMPTY' : gaugeLabel(id)}
                  </Text>
                  {elsewhere >= 0 && (
                    <Text style={styles.note}>
                      In slot {elsewhere + 1}: picking moves it here and empties slot {elsewhere + 1}
                    </Text>
                  )}
                </View>
                {v && (
                  <Text style={[styles.value, elsewhere >= 0 && styles.dim]}>
                    {v.unsupported ? v.value : `${v.value} ${v.unit}`}
                  </Text>
                )}
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  title: { flex: 1, color: colors.textPrimary, fontSize: fonts.sizeLg, fontWeight: '900', letterSpacing: 1 },
  close: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    justifyContent: 'center',
  },
  closeText: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '900' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 220, 160, 0.10)',
  },
  rowCurrent: { backgroundColor: 'rgba(160, 120, 40, 0.25)' },
  label: { color: colors.textPrimary, fontSize: fonts.sizeMd, fontWeight: '800' },
  value: { color: colors.textSecondary, fontSize: fonts.sizeMd, fontWeight: '700' },
  dim: { opacity: 0.55 },
  note: { color: colors.amber, fontSize: fonts.sizeXs, fontWeight: '700', marginTop: 2 },
});
