/** Start screen: a grid of tiles to every part of the app. */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, Image } from 'react-native';
import Constants from 'expo-constants';
import { colors, fonts } from '../config/theme';
import { HomeTile, type TileIcon, type TileSize } from '../components/HomeTile';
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
  size: TileSize;
}

/**
 * In order of importance (Kip, 2026-12-12): Gauges full width, then Scan
 * Codes and OBD Dongle as two big tiles, then Maintenance and Alerts as a
 * second pair (Trips was removed, which left five small tiles — an orphan in
 * a three-across grid), then the rest as small tiles three across.
 * Maintenance's subtitle is filled in live.
 */
const GRID: TileDef[] = [
  { screen: 'dashboard', icon: 'gauge', title: 'Gauges', subtitle: 'Live engine data', size: 'wide' },
  { screen: 'codes', icon: 'engine-outline', title: 'Scan Codes', subtitle: 'Read fault codes', size: 'half' },
  { screen: 'ble', icon: 'bluetooth', title: 'OBD Dongle', subtitle: 'Connect to your van', size: 'half' },
  { screen: 'maintenance', icon: 'oil', title: 'Maintenance', subtitle: '', size: 'half' },
  { screen: 'alerts', icon: 'bell-alert-outline', title: 'Alerts', subtitle: 'History', size: 'half' },
  { screen: 'shops', icon: 'garage-variant', title: 'Shop Finder', subtitle: 'Nearby', size: 'small' },
  { screen: 'videos', icon: 'youtube', title: 'Videos', subtitle: 'How-tos', size: 'small' },
  { screen: 'settings', icon: 'cog-outline', title: 'Settings', subtitle: 'Units, limits', size: 'small' },
];

/** Tiles per row, and each row's minimum height (the tile's min height). */
const PER_ROW: Record<TileSize, number> = { wide: 1, half: 2, small: 3 };
const ROW_MIN: Record<TileSize, number> = { wide: 110, half: 130, small: 104 };

/**
 * GRID split into rows of same-size tiles. Each row grows in proportion to its
 * minimum height, so on a tall phone the tiles share the spare height instead
 * of leaving a gap under the grid (Marc, 2026-12-18).
 */
function gridRows(tiles: readonly TileDef[]): TileDef[][] {
  const rows: TileDef[][] = [];
  for (const t of tiles) {
    const last = rows[rows.length - 1];
    if (last && last[0].size === t.size && last.length < PER_ROW[t.size]) last.push(t);
    else rows.push([t]);
  }
  return rows;
}

const ROWS = gridRows(GRID);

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

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.grid}>
          {ROWS.map((row) => {
            const size = row[0].size;
            return (
              <View
                key={row[0].screen}
                style={[styles.row, { flexGrow: ROW_MIN[size], minHeight: ROW_MIN[size] }]}
              >
                {row.map((t) => {
                  const isMaint = t.screen === 'maintenance';
                  return (
                    <HomeTile
                      key={t.screen}
                      icon={t.icon}
                      title={t.title}
                      subtitle={isMaint ? maint.text : t.subtitle}
                      tone={isMaint ? maint.tone : 'normal'}
                      size={t.size}
                      onPress={() => onNavigate(t.screen)}
                    />
                  );
                })}
              </View>
            );
          })}
        </View>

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
  // flexGrow lets the content fill the screen when it is shorter; when it is
  // taller (small phone, large text) it scrolls as before.
  scroll: { flexGrow: 1, paddingHorizontal: 12, paddingBottom: 16 },
  grid: { flexGrow: 1, gap: 10 },
  // Tiles stretch to the row's height (alignItems defaults to stretch).
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
