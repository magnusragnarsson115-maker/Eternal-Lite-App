import { router } from 'expo-router';
import { Linking, ScrollView } from 'react-native';
import { Button, Card, P, Row } from '../../components/ui';
import { API_URL } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { space, useColors } from '../../lib/theme';
import { VARIANT, VARIANT_META } from '../../lib/variant';

const ROLE: Record<string, string> = { practitioner: 'lekarz', reception: 'rejestracja', admin: 'administrator' };

/** Konto w aplikacji personelu: kto jest zalogowany, bezpieczeństwo, pełny panel w przeglądarce, wylogowanie. */
export default function StaffAccountScreen() {
  const { t, locale, setLocale } = useI18n();
  const { me, logout } = useSession();
  const c = useColors();
  const meta = VARIANT_META[VARIANT];
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <Card title={meta.name}>
        <P>{me?.user?.displayName}</P>
        <P small muted>
          {[me?.user?.email, ...(me?.user?.roles ?? []).map((r) => t(ROLE[r] ?? r))].filter(Boolean).join(' · ')}
        </P>
      </Card>
      <Card>
        <Row title={t('Bezpieczeństwo konta')} onPress={() => router.push('/security')} />
        <Row title={t('Zalogowane urządzenia')} onPress={() => router.push('/devices')} />
        <Row title={t('Numery pomocowe')} onPress={() => router.push('/crisis')} />
        <Row title={locale === 'pl' ? 'English' : 'Polski'} sub={t('Język aplikacji')} onPress={() => setLocale(locale === 'pl' ? 'en' : 'pl')} />
      </Card>
      <Button title={t('Pełny panel w przeglądarce')} variant="secondary" onPress={() => void Linking.openURL(`${API_URL}/panel?app=${meta.webApp}`)} />
      <P small muted>
        {t('Ta sama placówka i te same dane co w panelu w przeglądarce. Zmiany widać od razu w każdej aplikacji Eternal.')}
      </P>
      <Button title={t('Wyloguj się')} variant="danger" onPress={() => void logout()} />
    </ScrollView>
  );
}
