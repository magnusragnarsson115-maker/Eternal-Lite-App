import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { RefreshControl, ScrollView } from 'react-native';
import { Badge, Card, Empty, Loading, Notice, Row } from '../../components/ui';
import { get } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useI18n } from '../../lib/i18n';
import { space, useColors } from '../../lib/theme';
import type { StaffThread } from '../../lib/types';

/** Wiadomości od pacjentów placówki — te same wątki co w panelu w przeglądarce. */
export default function StaffMessagesScreen() {
  const { t, dateTime } = useI18n();
  const c = useColors();
  const q = useQuery({ queryKey: ['staff-threads'], queryFn: () => get<{ items: StaffThread[] }>('/api/staff/threads') });
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(4), gap: space(4) }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <Notice kind="danger">{errorMessage(q.error, t)}</Notice>
      ) : (
        <Card>
          {q.data!.items.length ? (
            q.data!.items.map((th) => (
              <Row
                key={th.id}
                title={th.subject || t('Wiadomość')}
                sub={`${th.patientName} · ${dateTime(th.lastMessageAt)}`}
                right={th.unread ? <Badge kind="warn">{t('nowa')}</Badge> : undefined}
                onPress={() => router.push(`/staff-thread/${th.id}`)}
              />
            ))
          ) : (
            <Empty title={t('Brak wiadomości.')} />
          )}
        </Card>
      )}
    </ScrollView>
  );
}
