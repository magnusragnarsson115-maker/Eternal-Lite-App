import { useQuery } from '@tanstack/react-query';
import { Linking, RefreshControl, ScrollView } from 'react-native';
import { Badge, Button, Card, Empty, Loading, Notice, Row } from '../../components/ui';
import { API_URL, get } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useI18n } from '../../lib/i18n';
import { space, useColors } from '../../lib/theme';

interface Program {
  id: string;
  name: string;
  status: string;
  enrolled: number;
  tests: unknown[];
}

const STATUS: Record<string, { label: string; kind: 'ok' | 'warn' | 'info' }> = {
  zatwierdzony: { label: 'Zatwierdzony', kind: 'ok' },
  projekt: { label: 'Projekt — czeka na zatwierdzenie lekarza', kind: 'warn' },
  archiwalny: { label: 'Archiwalny', kind: 'info' },
};

/** Eternal Placówka: programy badań kontrolnych placówki (zakładanie i zatwierdzanie — w panelu). */
export default function StaffProgramsScreen() {
  const { t } = useI18n();
  const c = useColors();
  const q = useQuery({ queryKey: ['staff-programs'], queryFn: () => get<{ items: Program[] }>('/api/staff/programs') });
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(4), gap: space(4) }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <Notice kind="danger">{errorMessage(q.error, t)}</Notice>
      ) : (
        <Card>
          {q.data!.items.length ? (
            q.data!.items.map((p) => {
              const st = STATUS[p.status] ?? { label: p.status, kind: 'info' as const };
              return <Row key={p.id} title={p.name} sub={t('{n} badań · {e} pacjentów w programie', { n: p.tests.length, e: p.enrolled })} right={<Badge kind={st.kind}>{t(st.label)}</Badge>} />;
            })
          ) : (
            <Empty title={t('Brak programów badań.')} />
          )}
        </Card>
      )}
      <Button title={t('Zarządzaj programami w panelu')} variant="secondary" onPress={() => void Linking.openURL(`${API_URL}/panel/programy?app=placowka`)} />
    </ScrollView>
  );
}
