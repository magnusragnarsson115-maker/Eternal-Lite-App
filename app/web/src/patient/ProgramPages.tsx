import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ClipboardList, Printer } from 'lucide-react';
import { get } from '../api';
import { useI18n } from '../i18n';
import { EnrollmentTable, type EnrollmentView } from '../staff/ProgramPages';
import { Button, Card, Empty, LinkButton, Notice, PageHead, QueryError, Skeleton } from '../ui';

/**
 * Pacjent: „Moje programy” — badania kontrolne i wizyty z programów placówek, z terminami liczonymi z dat wyników,
 * które pacjent widzi w aplikacji (własne dokumenty i wyniki udostępnione przez placówkę). Bez oceny wyników.
 */
export function MyProgramsPage() {
  const { t, fmt } = useI18n();
  const q = useQuery({ queryKey: ['my-programs'], queryFn: () => get<{ items: EnrollmentView[] }>('/api/me/programs') });
  return (
    <div className="page">
      <PageHead
        title={t('Moje programy badań')}
        sub={t('Badania kontrolne i wizyty, które zaplanował lekarz Twojej placówki. Terminy liczymy z dat wyników w aplikacji — z dowolnego laboratorium.')}
        action={
          q.data?.items.length ? (
            <Button variant="secondary" icon={<Printer size={16} />} onClick={() => window.print()}>
              {t('Drukuj listę badań')}
            </Button>
          ) : undefined
        }
      />
      <Notice>{t('Aplikacja nie ocenia wyników i nie zmienia programu. O wynikach i o tym, które badania wykonać, rozmawiaj z lekarzem.')}</Notice>
      {q.isLoading ? (
        <Skeleton />
      ) : q.error ? (
        <QueryError error={q.error} retry={() => q.refetch()} />
      ) : !q.data?.items.length ? (
        <Empty icon={<ClipboardList size={28} />} title={t('Nie jesteś w żadnym programie badań')}>
          {t('Program dodaje placówka, jeśli lekarz zaplanuje dla Ciebie cykliczne badania kontrolne.')}
        </Empty>
      ) : (
        q.data.items.map((e) => (
          <Card key={e.id} title={t(e.programName)} action={<span className="small muted">{e.clinicName}</span>}>
            <p className="small muted">
              {t('od {d}', { d: fmt.date(e.startOn) })}
              {e.approvedBy ? ` · ${t('program zatwierdził(a)')}: ${e.approvedBy}` : ''}
            </p>
            <EnrollmentTable e={e} />
            {e.counts.missingResult > 0 && (
              <p className="small muted" style={{ marginTop: 8 }}>
                {t('Wynik z innego laboratorium? Wgraj dokument w „Moje dokumenty” — po zapisaniu termin przeliczy się sam.')}
              </p>
            )}
            {e.consult && !e.consult.nextBooked && (
              <div style={{ marginTop: 12 }}>
                <LinkButton to="/rezerwacja" variant="secondary" size="sm" icon={<CalendarPlus size={16} />}>
                  {t('Umów wizytę kontrolną')}
                </LinkButton>
              </div>
            )}
          </Card>
        ))
      )}
    </div>
  );
}
