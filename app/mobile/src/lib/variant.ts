import Constants from 'expo-constants';

/** Wariant aplikacji z app.config.ts (APP_VARIANT): Eternal Pacjent, Eternal Placówka albo Eternal Lekarz. */
export type AppVariant = 'patient' | 'clinic' | 'doctor';

const raw = (Constants.expoConfig?.extra as { appVariant?: string } | undefined)?.appVariant;
export const VARIANT: AppVariant = raw === 'clinic' || raw === 'doctor' ? raw : 'patient';
export const STAFF_APP = VARIANT !== 'patient';

export const VARIANT_META: Record<AppVariant, { name: string; short: string; webApp: string; color: { light: string; dark: string } }> = {
  patient: { name: 'Eternal Pacjent', short: 'Pacjent', webApp: 'pacjent', color: { light: '#5b3fc4', dark: '#ab9bff' } },
  clinic: { name: 'Eternal Placówka', short: 'Placówka', webApp: 'placowka', color: { light: '#0e6f78', dark: '#7fd6dd' } },
  doctor: { name: 'Eternal Lekarz', short: 'Lekarz', webApp: 'lekarz', color: { light: '#1e3a6e', dark: '#9db8f0' } },
};
