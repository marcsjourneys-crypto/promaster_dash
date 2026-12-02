/** Start screen: a grid of tiles to every part of the app. */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import Constants from 'expo-constants';
import { colors, fonts } from '../config/theme';
import { HomeTile, type TileIcon } from '../components/HomeTile';
import { getScheduleWithStatus } from '../services/maintenanceService';
import { summarizeMaintenance, type TileSummary } from '../utils/maintenanceSummary';
import type { Screen } from '../utils/navigation';

interface HomeScreenProps {
  onNavigate: (screen: Screen) => void;
  severeDuty: boolean;
}

interface TileDef {
  screen: Screen;
  icon: TileIcon;
  title: string;
  subtitle: string;
  wide?: boolean;
}

/**
 * Below the full-width Gauges tile, in two-column order. Maintenance is filled
 * in live. Six half tiles, then Settings full width so the grid has no orphan.
 */
const GRID: TileDef[] = [
  { screen: 'maintenance', icon: 'oil', title: 'Maintenance', subtitle: '' },
  { screen: 'shops', icon: 'garage-variant', title: 'Shop Finder', subtitle: 'Find nearby shops' },
  { screen: 'trips', icon: 'map-marker-path', title: 'Trips', subtitle: 'Drives and routes' },
  { screen: 'codes', icon: 'engine-outline', title: 'Scan Codes', subtitle: 'Read and clear faults' },
  { screen: 'alerts', icon: 'bell-alert-outline', title: 'Alert History', subtitle: 'Recent warnings' },
  { screen: 'ble', icon: 'bluetooth', title: 'Bluetooth', subtitle: 'OBD adapter' },
  { screen: 'settings', icon: 'cog-outline', title: 'Settings', subtitle: 'Units, gauges, limits', wide: true },
];

export function HomeScreen({ onNavigate, severeDuty }: HomeScreenProps) {
  const [maint, setMaint] = useState<TileSummary>(summarizeMaintenance(null));

  useEffect(() => {
    let live = true;
    getScheduleWithStatus(severeDuty)
      .then((rows) => { if (live) setMaint(summarizeMaintenance(rows)); })
      .catch(() => { if (live) setMaint(summarizeMaintenance(null)); });
    return () => { live = false; };
  }, [severeDuty]);

  const version = Constants.expoConfig?.version;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>PROMASTERS ONLY</Text>
        {!!version && <Text style={styles.version}>Version {version}</Text>}
      </View>

      <ScrollView contentContainerStyle={styles.grid}>
        <HomeTile
          wide
          icon="gauge"
          title="Gauges"
          subtitle="Live engine data"
          onPress={() => onNavigate('dashboard')}
        />
        {GRID.map((t) => {
          const isMaint = t.screen === 'maintenance';
          return (
            <HomeTile
              key={t.screen}
              icon={t.icon}
              title={t.title}
              subtitle={isMaint ? maint.text : t.subtitle}
              tone={isMaint ? maint.tone : 'normal'}
              wide={t.wide}
              onPress={() => onNavigate(t.screen)}
            />
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  title: {
    color: colors.textPrimary,
    fontSize: fonts.sizeXl,
    fontWeight: '900',
    letterSpacing: 2,
  },
  version: {
    color: 'rgb(185, 178, 165)', // ~5.5:1 on the background; the old grey was under 4.5:1
    fontSize: fonts.sizeXs,
    fontWeight: '700',
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
});
