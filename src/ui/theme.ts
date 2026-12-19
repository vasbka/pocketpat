import { Platform } from 'react-native';

export const colors = {
  bg: '#FFF6EC',
  card: '#FFFFFF',
  ink: '#3B2F2F',
  muted: '#8A7A72',
  accent: '#FF8A65',
  accentDark: '#E8664A',
  wall: '#FCE4CF',
  floor: '#E7C59A',
  border: '#F0DCC8',
  heart: '#F2547D',
  coin: '#E0A800',
};

export const nativeDriver = Platform.OS !== 'web';

export const shadow = {
  shadowColor: '#7A4B2A',
  shadowOpacity: 0.12,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 3 },
  elevation: 3,
};
