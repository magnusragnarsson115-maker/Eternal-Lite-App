import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Trzy osobne aplikacje z jednego kodu: APP_VARIANT=patient | clinic | doctor (profile w eas.json).
 * Każda ma własną nazwę, identyfikator w sklepie, schemat linków i ikonę koloru; wszystkie łączą się z tym samym
 * serwerem (EXPO_PUBLIC_API_URL), więc dane są zsynchronizowane.
 */
type Variant = 'patient' | 'clinic' | 'doctor';

const VARIANTS: Record<Variant, { name: string; id: string; scheme: string; color: string }> = {
  patient: { name: 'Eternal Pacjent', id: 'pl.eternal.app', scheme: 'eternal', color: '#6B46C1' },
  clinic: { name: 'Eternal Placówka', id: 'pl.eternal.placowka', scheme: 'eternal-placowka', color: '#0E6F78' },
  doctor: { name: 'Eternal Lekarz', id: 'pl.eternal.lekarz', scheme: 'eternal-lekarz', color: '#1E3A6E' },
};

export default ({ config }: ConfigContext): ExpoConfig => {
  const raw = process.env.APP_VARIANT ?? 'patient';
  const variant: Variant = raw === 'clinic' || raw === 'doctor' ? raw : 'patient';
  const v = VARIANTS[variant];
  const staff = variant !== 'patient';
  // Wtyczki zostają we wszystkich wariantach: moduły natywne są linkowane do każdej binarki, a App Store wymaga wtedy
  // opisów uprawnień. Personel nie czyta kroków ani snu z telefonu, więc na Androidzie nie deklaruje uprawnień Health Connect.
  return {
    ...config,
    name: v.name,
    slug: config.slug ?? 'eternal',
    scheme: v.scheme,
    ios: { ...config.ios, bundleIdentifier: v.id },
    android: {
      ...config.android,
      package: v.id,
      adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: v.color },
      permissions: staff ? [] : config.android?.permissions,
    },
    extra: { ...config.extra, appVariant: variant },
  };
};
