import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Field, Loading, Notice, P, Screen } from '../../components/ui';
import { get, post } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useI18n } from '../../lib/i18n';
import { space, useColors } from '../../lib/theme';
import type { StaffThread } from '../../lib/types';

/** Wątek z pacjentem: odczyt (zapisywany w dzienniku dostępu na serwerze) i odpowiedź placówki. */
export default function StaffThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, dateTime } = useI18n();
  const c = useColors();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const q = useQuery({ queryKey: ['staff-thread', id], queryFn: () => get<StaffThread>(`/api/staff/threads/${id}`) });
  const send = useMutation({
    mutationFn: () => post(`/api/staff/threads/${id}/reply`, { body: text.trim() }),
    onSuccess: () => {
      setText('');
      void qc.invalidateQueries({ queryKey: ['staff-thread', id] });
      void qc.invalidateQueries({ queryKey: ['staff-threads'] });
    },
  });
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
  const th = q.data!;
  return (
    <Screen>
      <Card title={th.subject || t('Wiadomość')}>
        <P small muted>
          {th.patientName}
        </P>
        {(th.messages ?? []).map((m) => (
          <View key={m.id} style={{ alignSelf: m.from === 'clinic' ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: m.from === 'clinic' ? c.primarySoft : c.surface2, borderRadius: 12, padding: space(3), gap: 2 }}>
            <P small muted>
              {m.senderName} · {dateTime(m.sent)}
            </P>
            <P>{m.body}</P>
          </View>
        ))}
      </Card>
      {send.error ? <Notice kind="danger">{errorMessage(send.error, t)}</Notice> : null}
      <Field label={t('Odpowiedź')} value={text} onChangeText={setText} multiline maxLength={2000} />
      <Button title={t('Wyślij')} loading={send.isPending} disabled={!text.trim()} onPress={() => send.mutate()} />
    </Screen>
  );
}
