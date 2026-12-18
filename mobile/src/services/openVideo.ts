/** Open a YouTube video: in the YouTube app when installed, otherwise Safari. */

import { Alert, Linking } from 'react-native';
import { watchUrl } from '../utils/videoLibrary';

export function openVideo(v: { id: string; title: string }): void {
  Linking.openURL(watchUrl(v.id)).catch(() =>
    Alert.alert("Can't open video", `Couldn't open "${v.title}" in YouTube.`),
  );
}
