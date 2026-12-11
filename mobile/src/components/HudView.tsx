/**
 * HUD mode: lay the phone flat on the dash, long way toward the windshield,
 * and read the gauges in the glass. The reflection flips the picture top to
 * bottom, so the content is drawn flipped (scaleY -1) to read correctly there.
 * Pure black background (black doesn't reflect), status bar hidden, screen
 * brightness at maximum while it is open. Tap anywhere to exit.
 */

import React, { useEffect } from 'react';
import { View, Pressable, StatusBar, StyleSheet, SafeAreaView, AppState } from 'react-native';
import * as Brightness from 'expo-brightness';

interface HudViewProps {
  onExit: () => void;
  children: React.ReactNode;
}

/** Full brightness while mounted; the user's level comes back on exit. */
function useMaxBrightness() {
  useEffect(() => {
    let saved: number | null = null;
    let live = true;
    (async () => {
      try {
        saved = await Brightness.getBrightnessAsync();
        if (live) await Brightness.setBrightnessAsync(1);
      } catch {
        // No brightness control: HUD still works, just not boosted.
      }
    })();
    // iOS drops the boost when the phone locks or the app leaves the
    // foreground, so set it again on return.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') Brightness.setBrightnessAsync(1).catch(() => {});
    });
    return () => {
      live = false;
      sub.remove();
      if (saved !== null) Brightness.setBrightnessAsync(saved).catch(() => {});
    };
  }, []);
}

export function HudView({ onExit, children }: HudViewProps) {
  useMaxBrightness();
  return (
    <Pressable
      style={styles.fill}
      onPress={onExit}
      accessibilityRole="button"
      accessibilityLabel="Exit HUD mode"
    >
      <StatusBar hidden />
      {/* Safe area outside the flip, so the notch inset stays at the real top. */}
      <SafeAreaView style={styles.fill}>
        <View style={[styles.content, styles.flip]} pointerEvents="none">
          {children}
        </View>
      </SafeAreaView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  content: { flex: 1, paddingHorizontal: 10, paddingVertical: 6 },
  flip: { transform: [{ scaleY: -1 }] },
});
