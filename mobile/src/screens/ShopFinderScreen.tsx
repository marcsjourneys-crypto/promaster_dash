/** Shop Finder: ProMaster-friendly shops, Kip Approved first, then nearest first, with search. */

import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TextInput, FlatList, Pressable, StyleSheet, SafeAreaView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../config/theme';
import { useVehicleStore } from '../store/vehicleStore';
import { SHOPS } from '../data/shops';
import { ShopCard } from '../components/ShopCard';
import { rankShops, filterShops, movedEnough, type LatLon } from '../utils/shopFinder';
import type { Units } from '../utils/units';

interface ShopFinderScreenProps {
  onBack: () => void;
  units: Units;
}

/** ~5.5:1 on the background; the readable grey used on Home. */
const READABLE_GREY = 'rgb(185, 178, 165)';

export function ShopFinderScreen({ onBack, units }: ShopFinderScreenProps) {
  const lat = useVehicleStore((s) => s.lat);
  const lon = useVehicleStore((s) => s.lon);
  const gpsOk = useVehicleStore((s) => s.gpsOk);

  const [origin, setOrigin] = useState<LatLon | null>(null);
  const [query, setQuery] = useState('');
  const [kipOnly, setKipOnly] = useState(false);

  // Move the sort origin only after a real move, and never clear it: a brief
  // GPS dropout must not flip the list back to state order. The functional
  // update keeps `origin` out of the deps, so setting it can't re-run this.
  useEffect(() => {
    if (!gpsOk || lat === null || lon === null) return;
    const next = { lat, lon };
    setOrigin((prev) => (movedEnough(prev, next) ? next : prev));
  }, [lat, lon, gpsOk]);

  const ranked = useMemo(() => rankShops(SHOPS, origin), [origin]);
  const shown = useMemo(() => filterShops(ranked, query, kipOnly), [ranked, query, kipOnly]);

  const clear = () => {
    setQuery('');
    setKipOnly(false);
  };

  const trimmed = query.trim();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable
          style={styles.backBtn}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backBtnText}>← Back</Text>
        </Pressable>
        <Text style={styles.title}>SHOP FINDER</Text>
        <Text style={styles.count} accessibilityLabel={`${shown.length} shops shown`}>
          {shown.length}
        </Text>
      </View>

      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <MaterialCommunityIcons name="magnify" size={20} color={READABLE_GREY} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name, city, state or ZIP"
            placeholderTextColor={READABLE_GREY}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            returnKeyType="search"
            accessibilityLabel="Search shops"
          />
        </View>
        <Pressable
          onPress={() => setKipOnly((v) => !v)}
          style={({ pressed }) => [styles.chip, kipOnly && styles.chipOn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Kip Approved only"
          accessibilityState={{ selected: kipOnly }}
        >
          <MaterialCommunityIcons
            name="check-decagram"
            size={16}
            color={kipOnly ? colors.bg : colors.amber}
          />
          <Text style={[styles.chipText, kipOnly && styles.chipTextOn]}>KIP APPROVED ONLY</Text>
        </Pressable>
        {origin === null && (
          <Text style={styles.locNote}>Turn on location to sort by distance</Text>
        )}
      </View>

      <FlatList
        data={shown}
        keyExtractor={(r) => r.shop.id}
        renderItem={({ item }) => <ShopCard row={item} units={units} />}
        ItemSeparatorComponent={Separator}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {trimmed ? `No shops match "${trimmed}"` : 'No shops match'}
            </Text>
            <Pressable
              onPress={clear}
              style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Clear search and filter"
            >
              <Text style={styles.clearBtnText}>CLEAR</Text>
            </Pressable>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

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
  controls: { paddingHorizontal: 12, paddingBottom: 10, gap: 8 },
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
  searchInput: {
    flex: 1,
    minHeight: 44,
    color: colors.textPrimary,
    fontSize: fonts.sizeMd,
  },
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.amber,
    borderRadius: 22,
  },
  chipOn: { backgroundColor: colors.amber },
  chipText: { color: colors.textPrimary, fontSize: fonts.sizeXs, fontWeight: '900' },
  chipTextOn: { color: colors.bg },
  pressed: { opacity: 0.7 },
  locNote: { color: colors.textMuted, fontSize: fonts.sizeXs },
  list: { paddingHorizontal: 12, paddingBottom: 24 },
  separator: { height: 10 },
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
