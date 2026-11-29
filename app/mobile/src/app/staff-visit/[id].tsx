import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Linking } from 'react-native';
import { Badge, Button, Card, Loading, Notice, P, Row, Screen } from '../../components/ui';
import { API_URL, get } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useI18n } from '../../lib/i18n';
import type { StaffVisitPrep } from '../../lib/types';
import { VARIANT, VARIANT_META } from '../../lib/variant';
import { PREP_STATUS } from '../(staff)/today';

const SHARING: Record<StaffVisitPrep['sharing'], string> = {
  none: 'Nie wysłano zaproszenia',
  invited: 'Zaproszenie wysłane — brak zgody pacjenta',
  shared: 'Pacjent udostępnił materiały',
  withdrawn: 'Udostępnienie wycofane albo wygasło',
};

/** Przygotowanie wizyty: które wymagane materiały dotarły (serwer zapisuje odczyt w dzienniku dostępu). */
export default function StaffVisitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, dateTime } = useI18n();
  const q = useQuery({ queryKey: ['staff-prep', id], queryFn: () => get<StaffVisitPrep>(`/api/staff/appointments/${id}/prep`) });
  if (q.isLoading) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (q.error) {
    return (
      <Screen>
        <Notice kind="danger">{errorMessage(q.error, t)}</Notice>
      </Screen>
    );
  }
  const v = q.data!;
  const st = PREP_STATUS[v.status];
  return (
    <Screen>
      <Card title={v.appointment.patientName ?? t('Pacjent')}>
        <P>{[dateTime(v.appointment.start), v.appointment.serviceName, v.appointment.practitionerName].filter(Boolean).join(' · ')}</P>
        <Badge kind={st.kind}>{t(st.label)}</Badge>
        <P small muted>
          {t(SHARING[v.sharing])}
        </P>
      </Card>
      <Card title={t('Wymagane materiały')}>
        {v.requirements.map((r) => {
          const rs = PREP_STATUS[r.status];
          return <Row key={r.id} title={r.label} sub={r.optional ? t('opcjonalnie') : undefined} right={<Badge kind={rs.kind}>{t(rs.label)}</Badge>} />;
        })}
        <P small muted>
          {t('Przesłane: {u} · do potwierdzenia: {c} · nieczytelne: {n}', { u: v.counts.uploaded, c: v.counts.toConfirm, n: v.counts.unreadable })}
        </P>
      </Card>
      <Button title={t('Otwórz wizytę w panelu')} variant="secondary" onPress={() => void Linking.openURL(`${API_URL}/panel/wizyta/${v.appointment.id}?app=${VARIANT_META[VARIANT].webApp}`)} />
    </Screen>
  );
}
