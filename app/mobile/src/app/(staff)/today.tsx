import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Badge, Card, Chips, Empty, Loading, Notice, P, Row } from '../../components/ui';
import { get } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useI18n } from '../../lib/i18n';
import { space, useColors } from '../../lib/theme';
import type { StaffVisitPrep } from '../../lib/types';
import { VARIANT } from '../../lib/variant';

export const PREP_STATUS: Record<StaffVisitPrep['status'], { label: string; kind: 'ok' | 'warn' | 'danger' }> = {
  ready: { label: 'Komplet', kind: 'ok' },
  to_confirm: { label: 'Do potwierdzenia', kind: 'warn' },
  missing: { label: 'Braki', kind: 'danger' },
};

/**
 * Dziś: Eternal Lekarz — własne wizyty lekarza, Eternal Placówka — wszystkie wizyty dnia. Widać kompletność materiałów
 * (czy pacjent dostarczył wymagane dokumenty), nie ocenę wyników.
 */
export default function StaffTodayScreen() {
  const { t, dateTime } = useI18n();
  const c = useColors();
  const doctor = VARIANT === 'doctor';
  const [filter, setFilter] = useState<'all' | 'missing'>('all');
  const q = useQuery({
    queryKey: ['staff-inbox', doctor, filter],
    queryFn: () => get<{ date: string; items: StaffVisitPrep[] }>(`/api/staff/inbox?filter=${filter}${doctor ? '&mine=true' : ''}`),
  });
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(4), gap: space(4) }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
      <Chips
        label={t('Pokaż')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('Wszystkie') },
          { value: 'missing', label: t('Z brakami') },
        ]}
      />
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <Notice kind="danger">{errorMessage(q.error, t)}</Notice>
      ) : (
        <Card title={t('Wizyty: {d}', { d: q.data!.date })}>
          {q.data!.items.length ? (
            q.data!.items.map((v) => {
              const st = PREP_STATUS[v.status];
              const time = dateTime(v.appointment.start);
              return (
                <Row
                  key={v.appointment.id}
                  title={`${time} · ${v.appointment.patientName ?? t('Pacjent')}`}
                  sub={[v.appointment.serviceName, doctor ? undefined : v.appointment.practitionerName, t('materiały {p}%', { p: v.completeness })].filter(Boolean).join(' · ')}
                  right={<Badge kind={st.kind}>{t(st.label)}</Badge>}
                  onPress={() => router.push(`/staff-visit/${v.appointment.id}`)}
                />
              );
            })
          ) : (
            <Empty title={filter === 'missing' ? t('Brak wizyt z brakującymi materiałami.') : t('Brak wizyt na dziś.')} />
          )}
        </Card>
      )}
      <View>
        <P small muted>
          {t('Aplikacja pokazuje, czy materiały dotarły i czy pacjent je potwierdził. Nie ocenia wyników — decyzje podejmuje lekarz.')}
        </P>
      </View>
    </ScrollView>
  );
}
