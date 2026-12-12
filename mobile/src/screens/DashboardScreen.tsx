/** Main dashboard screen — the primary driving view. */

import React from 'react';
import { View, Text, StyleSheet, Pressable, SafeAreaView } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVehicleStore } from '../store/vehicleStore';
import { AlertBanner } from '../components/AlertBanner';
import { StatusPill } from '../components/StatusPill';
import { colors, fonts } from '../config/theme';
import { forceEndTrip } from '../services/tripManager';
import { IMPERIAL_UNITS, type Units } from '../utils/units';
import type { GaugeReadings } from '../utils/gaugeFormat';
import { GaugeLayout } from '../components/GaugeLayout';
import { EditStrip } from '../components/EditStrip';
import { GaugePicker } from '../components/GaugePicker';
import { HudView } from '../components/HudView';
import { changeLayout, setSlot, type GaugeSetup, type GaugeStyle } from '../config/gaugeLayout';
import type { Screen } from '../utils/navigation';

function cardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.floor((deg + 22.5) / 45) % 8];
}

function formatTripTime(startTs: number | null): string {
  if (!startTs) return '--:--:--';
  const elapsed = Math.floor(Date.now() / 1000 - startTs);
  if (elapsed < 0) return '00:00:00';
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

interface DashboardScreenProps {
  onNavigate?: (screen: Screen) => void;
  units?: Units;
  gaugeSetup: GaugeSetup;
  gaugeStyle: GaugeStyle;
  onSaveGaugeSetup: (setup: GaugeSetup, style: GaugeStyle) => void;
}

/** The edit-mode draft: layout and style together, so Cancel reverts both. */
type Draft = { setup: GaugeSetup; style: GaugeStyle };

export function DashboardScreen({
  onNavigate,
  units = IMPERIAL_UNITS,
  gaugeSetup,
  gaugeStyle,
  onSaveGaugeSetup,
}: DashboardScreenProps) {
  useKeepAwake();

  const store = useVehicleStore();
  const {
    headingDeg, elevationFt, gradePct, climbing,
    tripActive, tripStartTs, tripDistanceMi,
    alertMessage, alertPriority,
    bleConnected,
    supportedMode01Pids, mode01DiscoveryDone,
  } = store;

  // Edit mode holds a draft; nothing is saved until Done. (There used to be a
  // lock above 5 mph; users didn't want it, so editing works at any speed.)
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [pickerSlot, setPickerSlot] = React.useState<number | null>(null);
  const editing = draft !== null;
  // HUD: the current gauge page, flipped for reading in the windshield.
  const [hud, setHud] = React.useState(false);

  // While editing, leaving the screen would silently drop the draft, so the
  // other buttons are inert until Done or Cancel.
  const go = (screen: Screen) => {
    if (!editing) onNavigate?.(screen);
  };

  const shownSetup = draft?.setup ?? gaugeSetup;
  const shownStyle = draft?.style ?? gaugeStyle;
  const page = shownSetup.pages[0];
  const discovery = { supported: supportedMode01Pids, done: mode01DiscoveryDone };

  // Force re-render for trip timer
  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const headingStr =
    headingDeg !== null
      ? `${cardinal(headingDeg)} ${headingDeg.toString().padStart(3, '0')}`
      : 'HDG --';
  const elevStr = units.elevation(elevationFt);
  const gradeStr =
    gradePct !== null
      ? `${climbing ? '^' : gradePct < -0.5 ? 'v' : ''} ${gradePct > 0 ? '+' : ''}${gradePct.toFixed(1)}%`
      : '-- %';

  if (hud) {
    return (
      <HudView onExit={() => setHud(false)}>
        <AlertBanner message={alertMessage} priority={alertPriority} />
        <View style={styles.gauges}>
          <GaugeLayout
            page={page}
            readings={store as unknown as GaugeReadings}
            units={units}
            discovery={discovery}
            gaugeStyle={shownStyle}
            editing={false}
          />
        </View>
      </HudView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* ---- Top status bar ---- */}
      <View style={styles.statusBar}>
        <Pressable
          style={styles.homeBtn}
          onPress={() => go('home')}
          accessibilityRole="button"
          accessibilityLabel="Home"
        >
          <MaterialCommunityIcons name="home-outline" size={24} color={colors.textPrimary} />
        </Pressable>
        <StatusPill label="TRIP" value={tripActive ? formatTripTime(tripStartTs) : '--:--:--'} />
        <StatusPill label="" value={headingStr} large />
        {/*
          Edit lives here, not on the second bar: that row already carries
          ELEV + GRADE + BLE + HUD, and statusBar is a non-wrapping row
          whose children do not shrink — a fifth child pushes HUD off the
          right edge.
        */}
        <Pressable
          style={styles.editBtn}
          onPress={() => setDraft({ setup: gaugeSetup, style: gaugeStyle })}
          disabled={editing}
          accessibilityRole="button"
          accessibilityLabel="Edit gauges"
        >
          <MaterialCommunityIcons name="pencil-outline" size={22} color={colors.amber} />
        </Pressable>
      </View>

      <View style={styles.statusBar}>
        <StatusPill label="ELEV" value={`${elevStr} ${units.elevationLabel}`} />
        <StatusPill label="GRADE" value={gradeStr} />
        <Pressable onPress={() => go('ble')}>
          <StatusPill label="BLE" value={bleConnected ? 'ON' : '--'} />
        </Pressable>
        {/* HUD replaced the settings gear here; Settings is on the Home screen. */}
        <Pressable
          style={styles.hudBtn}
          onPress={() => { if (!editing) setHud(true); }}
          accessibilityRole="button"
          accessibilityLabel="HUD mode"
          accessibilityHint="Flips the gauges to read in the windshield. Tap anywhere to exit."
        >
          <Text style={styles.hudBtnText}>HUD</Text>
        </Pressable>
      </View>

      {/* ---- Alert Banner ---- */}
      <AlertBanner message={alertMessage} priority={alertPriority} onPress={() => go('alerts')} />

      {/* ---- Live Trip Bar ---- */}
      {tripActive && (
        <View style={styles.tripBar}>
          <Text style={styles.tripLabel}>TRIP</Text>
          <Text style={styles.tripStat}>
            {units.distance(tripDistanceMi)} {units.distanceLabel}
          </Text>
          <Text style={styles.tripSep}>|</Text>
          <Text style={styles.tripStat}>{formatTripTime(tripStartTs)}</Text>
          <Pressable style={styles.tripEndBtn} onPress={() => forceEndTrip()}>
            <Text style={styles.tripEndBtnText}>END</Text>
          </Pressable>
        </View>
      )}

      {/* ---- Gauge layout (edit mode: strip above, slots tappable) ---- */}
      {editing && (
        <EditStrip
          layout={page.layout}
          gaugeStyle={shownStyle}
          onChangeLayout={(l) => setDraft((d) => (d ? { ...d, setup: changeLayout(d.setup, l) } : d))}
          onChangeStyle={(s) => setDraft((d) => (d ? { ...d, style: s } : d))}
          onCancel={() => setDraft(null)}
          onDone={() => { if (draft) onSaveGaugeSetup(draft.setup, draft.style); setDraft(null); }}
        />
      )}

      <View style={styles.gauges}>
        <GaugeLayout
          page={page}
          readings={store as unknown as GaugeReadings}
          units={units}
          discovery={discovery}
          gaugeStyle={shownStyle}
          editing={editing}
          onSlotPress={editing ? setPickerSlot : undefined}
        />
      </View>

      <GaugePicker
        visible={pickerSlot !== null}
        slotIndex={pickerSlot ?? 0}
        slots={page.slots}
        readings={store as unknown as GaugeReadings}
        units={units}
        discovery={discovery}
        onPick={(id) => {
          setDraft((d) => (d && pickerSlot !== null ? { ...d, setup: setSlot(d.setup, pickerSlot, id) } : d));
          setPickerSlot(null);
        }}
        onClose={() => setPickerSlot(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 6,
  },

  // ---- Status bars ----
  statusBar: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    marginBottom: 4,
  },
  // Same 44pt height and amber frame as the edit button (Kip: the small HUD
  // pill was hard to hit). A little wider for the three letters; pushed to
  // the right edge so it lines up under Edit.
  hudBtn: {
    backgroundColor: colors.bgPill,
    borderWidth: 2,
    borderColor: colors.amber,
    borderRadius: 8,
    minWidth: 56,
    height: 44,
    paddingHorizontal: 8,
    marginLeft: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Fixed 44pt square: Apple's minimum touch target, and no wider, because this
  // row does not wrap and its children do not shrink.
  homeBtn: {
    backgroundColor: colors.bgPill,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 8,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Same 44pt square as homeBtn, pushed to the right edge of the row.
  editBtn: {
    backgroundColor: colors.bgPill,
    borderWidth: 2,
    borderColor: colors.amber,
    borderRadius: 8,
    width: 44,
    height: 44,
    marginLeft: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudBtnText: {
    color: colors.amber,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },

  // ---- Trip bar ----
  tripBar: {
    backgroundColor: colors.bgTrip,
    borderWidth: 1,
    borderColor: colors.tripBorder,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  tripLabel: {
    color: colors.tripLabel,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  tripStat: {
    color: colors.textPrimary,
    fontSize: fonts.sizeSm,
    fontWeight: '800',
  },
  tripSep: {
    color: colors.tripLabel,
    fontSize: fonts.sizeSm,
  },
  tripEndBtn: {
    marginLeft: 'auto',
    paddingVertical: 2,
    paddingHorizontal: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(180, 35, 25, 0.6)',
  },
  tripEndBtnText: {
    color: 'rgba(200, 50, 35, 0.9)',
    fontSize: fonts.sizeXs,
    fontWeight: '900',
    letterSpacing: 1,
  },

  // ---- Gauges ----
  gauges: {
    flex: 1,
    marginTop: 4,
  },
});
