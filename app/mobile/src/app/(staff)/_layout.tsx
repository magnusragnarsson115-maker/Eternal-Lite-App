import { Tabs } from 'expo-router/js-tabs';
import { Text, type ColorValue } from 'react-native';
import { useI18n } from '../../lib/i18n';
import { useColors } from '../../lib/theme';
import { VARIANT } from '../../lib/variant';

/** Dolne menu aplikacji personelu: Eternal Lekarz (własna kolejka) albo Eternal Placówka (cała placówka + programy). */
export default function StaffTabsLayout() {
  const { t } = useI18n();
  const c = useColors();
  const doctor = VARIANT === 'doctor';
  const icon = (glyph: string) =>
    function TabIcon({ color }: { color: ColorValue }) {
      return (
        <Text style={{ color, fontSize: 18 }} accessibilityElementsHidden importantForAccessibility="no">
          {glyph}
        </Text>
      );
    };
  return (
    <Tabs
      initialRouteName="today"
      screenOptions={{
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, minHeight: 60 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        headerStyle: { backgroundColor: c.surface },
        headerTitleStyle: { color: c.ink },
      }}
    >
      <Tabs.Screen name="today" options={{ title: doctor ? t('Moi pacjenci dziś') : t('Wizyty dziś'), tabBarLabel: t('Dziś'), tabBarIcon: icon('◷') }} />
      <Tabs.Screen name="messages" options={{ title: t('Wiadomości'), tabBarIcon: icon('✉') }} />
      <Tabs.Screen name="programs" options={{ title: t('Programy badań'), tabBarLabel: t('Programy'), tabBarIcon: icon('↻'), href: doctor ? null : undefined }} />
      <Tabs.Screen name="account" options={{ title: t('Konto'), tabBarIcon: icon('≡') }} />
    </Tabs>
  );
}
