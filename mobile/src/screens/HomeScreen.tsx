/** Start screen: a grid of tiles to every part of the app. */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, Image } from 'react-native';
import Constants from 'expo-constants';
import { colors, fonts } from '../config/theme';
import { HomeTile, type TileIcon } from '../components/HomeTile';
import { getScheduleWithStatus } from '../services/maintenanceService';
import { summarizeMaintenance, type TileSummary } from '../utils/maintenanceSummary';
import type { Screen } from '../utils/navigation';

const KIP = require('../../assets/footer/kip.png');
const CAT = require('../../assets/footer/cat-yawning.png');
const COPYRIGHT_YEAR = 2026;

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
 * in live. Eight half tiles, so the grid has no orphan.
 */
const GRID: TileDef[] = [
  { screen: 'maintenance', icon: 'oil', title: 'Maintenance', subtitle: '' },
  { screen: 'shops', icon: 'garage-variant', title: 'Shop Finder', subtitle: 'Find nearby shops' },
  { screen: 'videos', icon: 'youtube', title: 'Video Library', subtitle: 'How-to videos' },
  { screen: 'trips', icon: 'map-marker-path', title: 'Trips', subtitle: 'Drives and routes' },
  { screen: 'codes', icon: 'engine-outline', title: 'Scan Codes', subtitle: 'Read fault codes' },
  { screen: 'alerts', icon: 'bell-alert-outline', title: 'Alert History', subtitle: 'Recent warnings' },
  { screen: 'ble', icon: 'bluetooth', title: 'OBD Dongle', subtitle: 'Connect to your van' },
  { screen: 'settings', icon: 'cog-outline', title: 'Settings', subtitle: 'Units, gauges, limits' },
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

  // "3.0.0" shows as "3.0", like the original app's footer.
  const version = Constants.expoConfig?.version?.replace(/\.0$/, '');

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>PROMASTERS ONLY</Text>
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

        {/* Footer carried over from the original ProMasters Only app. */}
        <View style={styles.footer}>
          <Image source={KIP} style={styles.footerKip} resizeMode="contain" accessible={false} />
          <View style={styles.footerTextBox}>
            {!!version && <Text style={styles.footerText} maxFontSizeMultiplier={1.3}>Version {version}</Text>}
            <Text style={styles.footerText} maxFontSizeMultiplier={1.3}>
              ProMasters Only, LLC is not affiliated or endorsed by Ram, FCA USA, or Stellantis USA.
            </Text>
            <Text style={styles.footerText} maxFontSizeMultiplier={1.3}>
              Copyright {COPYRIGHT_YEAR} ProMasters Only, LLC.
            </Text>
          </View>
          <Image source={CAT} style={styles.footerCat} resizeMode="contain" accessible={false} />
        </View>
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
  footer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 14,
  },
  footerKip: { width: 92, height: 86 },
  footerCat: { width: 80, height: 86 },
  footerTextBox: { flex: 1, paddingHorizontal: 4, paddingBottom: 4, gap: 2 },
  footerText: {
    color: 'rgb(240, 80, 60)', // the original's red; ~5:1 on the background
    fontSize: fonts.sizeXs,
    fontWeight: '800',
    textAlign: 'center',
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
