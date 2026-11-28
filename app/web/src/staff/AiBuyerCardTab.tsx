import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { get } from '../api';
import { useI18n } from '../i18n';
import { Badge, Button, Card, Notice, QueryError, Skeleton } from '../ui';

/** Administracja → „Karta dla nabywcy AI”: odpowiedzi na obszary Poradnika Nabywcy AI z bieżącej konfiguracji. */

interface Area {
  id: string;
  title: string;
  question: string;
  status: 'spelnione' | 'do-uzgodnienia' | 'brak';
  answer: string[];
  evidence: { label: string; value: string }[];
  clinicTodo: string[];
  supplementary?: boolean;
}

interface Card_ {
  version: string;
  generatedAt: string;
  source: { title: string; authors: string; premiere: string; note: string; links: string[] };
  components: { id: string; name: string; provider: string; promptVersion?: string; status: string }[];
  areas: Area[];
}

const STATUS: Record<Area['status'], { label: string; kind: 'ok' | 'warn' | 'danger' }> = {
  spelnione: { label: 'Gotowe', kind: 'ok' },
  'do-uzgodnienia': { label: 'Do uzgodnienia z placówką', kind: 'warn' },
  brak: { label: 'Do wykonania', kind: 'danger' },
};

export function AiBuyerCardTab() {
  const { t, fmt } = useI18n();
  const q = useQuery({ queryKey: ['ai-buyer-card'], queryFn: () => get<Card_>('/api/admin/ai-buyer-card') });
  if (q.isLoading) return <Skeleton />;
  if (q.error) return <QueryError error={q.error} retry={() => q.refetch()} />;
  const c = q.data!;
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `eternal-karta-nabywcy-ai-${c.generatedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="stack">
      <Notice title={t('Karta dla nabywcy AI')}>
        <p>{t('Odpowiedzi Eternal na obszary „Poradnika Nabywcy AI w ochronie zdrowia” (premiera 26.11.2026), z danymi z konfiguracji tej instancji: dostawcy i regiony, wersje modeli i poleceń, rejestr wywołań, nadzór człowieka.')}</p>
        <p className="small">{c.source.authors}</p>
        <p className="small">{t(c.source.note)}</p>
        <p className="small">
          {t('Omówienia poradnika:')}{' '}
          {c.source.links.map((l, i) => (
            <span key={l}>
              {i > 0 && ' · '}
              <a href={l} target="_blank" rel="noreferrer noopener">
                {new URL(l).hostname}
              </a>
            </span>
          ))}
        </p>
      </Notice>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <Button variant="secondary" icon={<Printer size={16} />} onClick={() => window.print()}>
          {t('Drukuj / zapisz PDF')}
        </Button>
        <Button variant="ghost" icon={<Download size={16} />} onClick={download}>
          {t('Pobierz JSON')}
        </Button>
        <span className="small muted">
          {c.version} · {fmt.dateTime(c.generatedAt)}
        </span>
      </div>
      {c.areas.map((a, i) => (
        <Card
          key={a.id}
          title={
            <span>
              {i + 1}. {t(a.title)} <Badge kind={STATUS[a.status].kind}>{t(STATUS[a.status].label)}</Badge>
            </span>
          }
        >
          <p className="small muted">{t(a.question)}</p>
          <ul>
            {a.answer.map((x) => (
              <li key={x}>{t(x)}</li>
            ))}
          </ul>
          {a.evidence.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  {a.evidence.map((e) => (
                    <tr key={e.label}>
                      <th style={{ width: '40%' }}>{t(e.label)}</th>
                      <td>{e.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {a.clinicTodo.length > 0 && (
            <p className="small">
              <strong>{t('Po stronie placówki:')}</strong> {a.clinicTodo.map((x) => t(x)).join(' ')}
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}
