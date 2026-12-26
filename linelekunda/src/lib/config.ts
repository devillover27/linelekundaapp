import Constants from 'expo-constants';

const devHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || `http://${devHost}:8100`).replace(/\/$/, '');
export const EMERGENCY_PHONE = process.env.EXPO_PUBLIC_EMERGENCY_PHONE || '108';
