/** One Shop Finder entry: name, Kip badge, address, distance, note, and Call / Directions / Email. */

import React from 'react';
import { View, Text, Pressable, StyleSheet, Linking, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../config/theme';
import type { Units } from '../utils/units';
import {
  distanceText, phoneUrl, directionsUrl, emailUrl, type ShopRow,
} from '../utils/shopFinder';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface ShopCardProps {
  row: ShopRow;
  units: Units;
}

/** No canOpenURL (that would need Info.plist query schemes); a failed open just says so. */
function open(url: string) {
  Linking.openURL(url).catch(() => Alert.alert("Can't open", 'This phone could not open that link.'));
}

function ActionButton({ icon, label, a11yLabel, onPress }: {
  icon: IconName;
  label: string;
  a11yLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
    >
      <MaterialCommunityIcons name={icon} size={18} color={colors.textPrimary} />
      <Text style={styles.btnText} maxFontSizeMultiplier={1.4} numberOfLines={1}
        adjustsFontSizeToFit minimumFontScale={0.8}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ShopCard({ row, units }: ShopCardProps) {
  const { shop, miles } = row;
  const dist = distanceText(miles, units);
  const cityLine = `${shop.city}, ${shop.region} ${shop.postal}`.trim();

  return (
    <View style={[styles.card, shop.kipApproved && styles.cardKip]}>
      <View style={styles.topRow}>
        <Text style={styles.name} maxFontSizeMultiplier={1.4}>{shop.name}</Text>
        {shop.kipApproved && (
          <View style={styles.badge}>
            <MaterialCommunityIcons name="check-decagram" size={14} color={colors.bg} />
            <Text style={styles.badgeText} maxFontSizeMultiplier={1.4}>KIP APPROVED</Text>
          </View>
        )}
      </View>

      <View style={styles.addrRow}>
        <MaterialCommunityIcons name="map-marker-outline" size={18} color={colors.textSecondary} />
        <View style={styles.addrText}>
          <Text style={styles.addr}>{shop.street}</Text>
          <Text style={styles.addr}>{cityLine}</Text>
        </View>
        {!!dist && <Text style={styles.dist} maxFontSizeMultiplier={1.4}>{dist}</Text>}
      </View>

      {!!shop.note && (
        <View style={styles.noteRow}>
          <MaterialCommunityIcons name="information-outline" size={14} color={colors.textMuted} />
          <Text style={styles.note}>{shop.note}</Text>
        </View>
      )}

      <View style={styles.btnRow}>
        {!!shop.phone && (
          <ActionButton
            icon="phone"
            label="CALL"
            a11yLabel={`Call ${shop.name}, ${shop.phone}`}
            onPress={() => open(phoneUrl(shop.phone!))}
          />
        )}
        <ActionButton
          icon="directions"
          label="DIRECTIONS"
          a11yLabel={`Directions to ${shop.name}`}
          onPress={() => open(directionsUrl(shop))}
        />
        {!!shop.email && (
          <ActionButton
            icon="email-outline"
            label="EMAIL"
            a11yLabel={`Email ${shop.name}`}
            onPress={() => open(emailUrl(shop.email!))}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(35, 32, 26, 0.90)',
    borderWidth: 2,
    borderColor: 'rgba(255, 220, 160, 0.33)',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  cardKip: { borderColor: colors.amber },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: colors.amber, fontSize: fonts.sizeMd, fontWeight: '900' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.amber,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { color: colors.bg, fontSize: fonts.sizeXs, fontWeight: '900' },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  addrText: { flex: 1 },
  addr: { color: colors.textSecondary, fontSize: fonts.sizeSm },
  dist: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '800', textAlign: 'right' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { flex: 1, color: colors.textMuted, fontSize: fonts.sizeXs, fontStyle: 'italic' },
  btnRow: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 8,
  },
  pressed: { opacity: 0.7 },
  btnText: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '900' },
});
