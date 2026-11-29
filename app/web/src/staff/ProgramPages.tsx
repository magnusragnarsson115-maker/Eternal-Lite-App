import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardList, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { get, post, put, qs } from '../api';
import { errorMessage } from '../errors';
import { useI18n } from '../i18n';
import type { FactsReport } from '../mvp-types';
import { hasRole, useSession } from '../session';
import { Badge, Button, Card, Empty, Modal, Notice, PageHead, QueryError, SelectField, Skeleton, Tabs, TextField, useConfirm, useToast } from '../ui';

/**
 * Programy monitorowania (D14) — ekrany personelu: lista pacjentów w programach (zaległe terminy), programy placówki
 * (projekt z szablonu → zatwierdzenie lekarza), zakładki „Program” i „Biomarkery” w karcie pacjenta.
 * Aplikacja liczy terminy z dat wyników (dowolne laboratorium, LOINC) — nie ocenia wartości.
 */

export interface ProgramTest {
  key: string;
  name: string;
  loinc: string[];
  intervalMonths: number;
}

export interface ProgramView {
  id: string;
  templateId?: string;
  name: string;
  consultMonths?: number;
  tests: ProgramTest[];
  note?: string;
  status: 'projekt' | 'zatwierdzony' | 'archiwalny';
  approval?: { by: string; pwz?: string; at: string; current: boolean };
  enrolled: number;
}

export type DueState = 'po-terminie' | 'wkrotce' | 'w-terminie';

export interface EnrollmentView {
  id: string;
  clinicName: string;
  programId: string;
  programName: string;
  programNote?: string;
  approvedBy?: string;
  patientId: string;
  patientName?: string;
  startOn: string;
  status: 'aktywny' | 'zakonczony';
  tests: { key: string; name: string; intervalMonths: number; lastDate?: string; laboratory?: string; due: string; state: DueState }[];
  consult?: { months: number; lastVisit?: string; nextBooked?: string; due: string; state: DueState };
  counts: { overdue: number; soon: number; missingResult: number };
  nextDue?: string;
  endedAt?: string;
}

interface Template {
  id: string;
  name: string;
  forWhom: string;
  consultMonths?: number;
  tests: ProgramTest[];
  note: string;
}

export const STATE_LABEL: Record<DueState, string> = { 'po-terminie': 'Po terminie', wkrotce: 'Termin w ciągu 30 dni', 'w-terminie': 'W terminie' };
export const STATE_KIND: Record<DueState, 'warn' | 'info' | 'ok'> = { 'po-terminie': 'warn', wkrotce: 'info', 'w-terminie': 'ok' };
const STATUS_LABEL: Record<ProgramView['status'], string> = { projekt: 'Projekt', zatwierdzony: 'Zatwierdzony', archiwalny: 'Archiwalny' };

function useMeta() {
  return useQuery({ queryKey: ['programs-meta'], queryFn: () => get<{ templates: Template[]; canApprove: boolean; soonDays: number }>('/api/staff/programs/meta'), staleTime: 300_000 });
}

// --- strona „Programy monitorowania” ------------------------------------------------------------------------------

export function ProgramsPage() {
  const { t } = useI18n();
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get('tab') === 'programs' ? 'programs' : 'worklist') as 'worklist' | 'programs';
  return (
    <div className="page">
      <PageHead
        title={t('Programy monitorowania')}
        sub={t('Cykliczne badania i wizyty kontrolne ustalone przez lekarza placówki. Terminy liczymy z dat wyników z dowolnego laboratorium — aplikacja nie ocenia wyników.')}
      />
      <Tabs
        label={t('Programy monitorowania')}
        value={tab}
        onChange={(v) => setSp(v === 'worklist' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'worklist', label: t('Pacjenci w programach') },
          { value: 'programs', label: t('Programy placówki') },
        ]}
      />
      {tab === 'worklist' ? <Worklist /> : <ProgramList />}
    </div>
  );
}

function Worklist() {
  const { t, fmt } = useI18n();
  const [state, setState] = useState<'' | 'po-terminie' | 'wkrotce'>('');
  const q = useQuery({ queryKey: ['program-worklist', state], queryFn: () => get<{ items: EnrollmentView[] }>(`/api/staff/program-worklist${qs({ state: state || undefined })}`) });
  return (
    <Card>
      <div className="row" style={{ alignItems: 'end', marginBottom: 12 }}>
        <SelectField label={t('Pokaż')} value={state} onChange={(e) => setState(e.target.value as typeof state)}>
          <option value="">{t('Wszyscy pacjenci w programach')}</option>
          <option value="po-terminie">{t('Z terminem po czasie')}</option>
          <option value="wkrotce">{t('Z terminem w ciągu 30 dni')}</option>
        </SelectField>
      </div>
      {q.isLoading ? (
        <Skeleton />
      ) : q.error ? (
        <QueryError error={q.error} retry={() => q.refetch()} />
      ) : !q.data?.items.length ? (
        <Empty icon={<ClipboardList size={28} />} title={t('Brak pacjentów w programach')}>
          {t('Pacjenta zapisujesz w karcie pacjenta, w zakładce „Program”, po zatwierdzeniu programu przez lekarza.')}
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('Pacjent')}</th>
                <th>{t('Program')}</th>
                <th>{t('Po terminie')}</th>
                <th>{t('W ciągu 30 dni')}</th>
                <th>{t('Bez wyniku w aplikacji')}</th>
                <th>{t('Najbliższy termin')}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.items.map((e) => (
                <tr key={e.id}>
                  <td>
                    <Link to={`/panel/pacjenci/${e.patientId}?tab=programy`}>{e.patientName ?? '—'}</Link>
                  </td>
                  <td>{e.programName}</td>
                  <td>{e.counts.overdue ? <Badge kind="warn">{e.counts.overdue}</Badge> : '—'}</td>
                  <td>{e.counts.soon ? <Badge kind="info">{e.counts.soon}</Badge> : '—'}</td>
                  <td>{e.counts.missingResult || '—'}</td>
                  <td>{e.nextDue ? fmt.date(e.nextDue) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="small muted" style={{ marginTop: 12 }}>
        {t('Stan dotyczy wyłącznie terminów z programu (data ostatniego wyniku + odstęp ustalony przez lekarza), nie wartości wyników.')}
      </p>
    </Card>
  );
}

function ProgramList() {
  const { t } = useI18n();
  const toast = useToast();
  const qc = useQueryClient();
  const { me } = useSession();
  const meta = useMeta();
  const q = useQuery({ queryKey: ['programs'], queryFn: () => get<{ items: ProgramView[] }>('/api/staff/programs') });
  const [tpl, setTpl] = useState('');
  const create = useMutation({
    mutationFn: () => post<ProgramView>('/api/staff/programs', { templateId: tpl }),
    onSuccess: () => (toast(t('Projekt programu dodany. Lekarz dostosowuje listę i zatwierdza program.')), setTpl(''), qc.invalidateQueries({ queryKey: ['programs'] })),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  const template = meta.data?.templates.find((x) => x.id === tpl);
  const canEdit = hasRole(me, 'practitioner', 'admin');
  return (
    <div className="stack">
      {canEdit && (
        <Card title={t('Nowy program z szablonu')}>
          <div className="row" style={{ alignItems: 'end' }}>
            <SelectField label={t('Szablon')} value={tpl} onChange={(e) => setTpl(e.target.value)}>
              <option value="">{t('— wybierz —')}</option>
              {meta.data?.templates.map((x) => (
                <option key={x.id} value={x.id}>
                  {t(x.name)}
                </option>
              ))}
            </SelectField>
            <Button icon={<Plus size={16} />} disabled={!tpl} loading={create.isPending} onClick={() => create.mutate()}>
              {t('Dodaj projekt')}
            </Button>
          </div>
          {template && (
            <p className="small muted" style={{ marginTop: 8 }}>
              {t(template.forWhom)} {t(template.note)}
            </p>
          )}
        </Card>
      )}
      {q.isLoading ? (
        <Skeleton />
      ) : q.error ? (
        <QueryError error={q.error} retry={() => q.refetch()} />
      ) : !q.data?.items.length ? (
        <Empty icon={<ClipboardList size={28} />} title={t('Placówka nie ma jeszcze programów')}>
          {t('Dodaj projekt z szablonu albo zastosuj profil placówki (np. „Endokrynologia”, „Longevity”), który doda projekty.')}
        </Empty>
      ) : (
        q.data.items.map((p) => <ProgramCard key={p.id} p={p} canApprove={!!meta.data?.canApprove} canEdit={canEdit} />)
      )}
    </div>
  );
}

function ProgramCard({ p, canApprove, canEdit }: { p: ProgramView; canApprove: boolean; canEdit: boolean }) {
  const { t, fmt } = useI18n();
  const toast = useToast();
  const qc = useQueryClient();
  const { confirm, dialog } = useConfirm();
  const [edit, setEdit] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ['programs'] });
  const approve = useMutation({
    mutationFn: () => post<ProgramView>(`/api/staff/programs/${p.id}/approve`),
    onSuccess: () => (toast(t('Program zatwierdzony.')), refresh()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  const archive = useMutation({
    mutationFn: () => post<ProgramView>(`/api/staff/programs/${p.id}/archive`),
    onSuccess: () => (toast(t('Program przeniesiony do archiwum.')), refresh()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  return (
    <Card
      title={
        <span>
          {t(p.name)}{' '}
          <Badge kind={p.status === 'zatwierdzony' ? 'ok' : p.status === 'projekt' ? 'warn' : undefined}>{t(STATUS_LABEL[p.status])}</Badge>
        </span>
      }
      action={<span className="small muted">{t('pacjentów: {n}', { n: p.enrolled })}</span>}
    >
      {dialog}
      {p.approval && (
        <p className="small">
          {p.approval.current
            ? t('Zatwierdził(a): {who}{pwz}, {d}', { who: p.approval.by, pwz: p.approval.pwz ? `, PWZ ${p.approval.pwz}` : ` (${t('bez numeru PWZ — dane pokazowe')})`, d: fmt.date(p.approval.at) })
            : t('Treść zmieniona po zatwierdzeniu — program wymaga ponownego zatwierdzenia przez lekarza.')}
        </p>
      )}
      {!p.approval && p.status === 'projekt' && <Notice kind="warn">{t('Projekt — przed zapisaniem pacjentów lekarz placówki sprawdza listę badań i odstępy, a potem zatwierdza program.')}</Notice>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{t('Badanie')}</th>
              <th>{t('Kody LOINC')}</th>
              <th>{t('Co ile miesięcy')}</th>
            </tr>
          </thead>
          <tbody>
            {p.tests.map((x) => (
              <tr key={x.key}>
                <td>{t(x.name)}</td>
                <td className="small muted">{x.loinc.join(', ')}</td>
                <td>{x.intervalMonths}</td>
              </tr>
            ))}
            {p.consultMonths && (
              <tr>
                <td>{t('Wizyta kontrolna')}</td>
                <td className="small muted">—</td>
                <td>{p.consultMonths}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {p.note && <p className="small muted">{t(p.note)}</p>}
      {p.status !== 'archiwalny' && (
        <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          {canEdit && (
            <Button variant="secondary" size="sm" onClick={() => setEdit(true)}>
              {t('Edytuj listę')}
            </Button>
          )}
          {canApprove && p.status === 'projekt' && (
            <Button
              size="sm"
              icon={<CheckCircle2 size={16} />}
              loading={approve.isPending}
              onClick={async () => {
                if (await confirm({ title: t('Zatwierdzić program „{p}”?', { p: t(p.name) }), body: t('Zatwierdzasz listę badań i odstępów jako lekarz placówki. Każda zmiana listy wymaga ponownego zatwierdzenia.'), confirmLabel: t('Zatwierdź') })) approve.mutate();
              }}
            >
              {t('Zatwierdź jako lekarz')}
            </Button>
          )}
          {canEdit && (
            <Button variant="ghost" size="sm" loading={archive.isPending} disabled={p.enrolled > 0} title={p.enrolled > 0 ? t('Najpierw zakończ udział pacjentów') : undefined} onClick={() => archive.mutate()}>
              {t('Archiwizuj')}
            </Button>
          )}
        </div>
      )}
      {edit && <EditProgram p={p} onClose={() => setEdit(false)} onSaved={refresh} />}
    </Card>
  );
}

function EditProgram({ p, onClose, onSaved }: { p: ProgramView; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [tests, setTests] = useState<ProgramTest[]>(p.tests);
  const [consult, setConsult] = useState(p.consultMonths ? String(p.consultMonths) : '');
  const [add, setAdd] = useState({ name: '', loinc: '', interval: '12' });
  const save = useMutation({
    mutationFn: () => put<ProgramView>(`/api/staff/programs/${p.id}`, { tests, consultMonths: consult ? Number(consult) : null }),
    onSuccess: (r) => (toast(r.status === 'zatwierdzony' ? t('Zapisano.') : t('Zapisano. Program wymaga zatwierdzenia przez lekarza.')), onSaved(), onClose()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={t('Lista badań: {p}', { p: t(p.name) })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Anuluj')}
          </Button>
          <Button loading={save.isPending} disabled={!tests.length} onClick={() => save.mutate()}>
            {t('Zapisz')}
          </Button>
        </>
      }
    >
      <div className="stack">
        {tests.map((x, i) => (
          <div key={x.key} className="row" style={{ alignItems: 'end' }}>
            <span style={{ flex: 1 }}>
              {t(x.name)} <span className="small muted">({x.loinc.join(', ')})</span>
            </span>
            <TextField
              label={t('Co ile miesięcy')}
              type="number"
              min={1}
              max={120}
              value={String(x.intervalMonths)}
              onChange={(e) => setTests(tests.map((y, j) => (j === i ? { ...y, intervalMonths: Math.max(1, Number(e.target.value) || 1) } : y)))}
            />
            <Button variant="ghost" size="sm" aria-label={t('Usuń')} icon={<Trash2 size={16} />} onClick={() => setTests(tests.filter((_, j) => j !== i))} />
          </div>
        ))}
        <TextField label={t('Wizyta kontrolna co ile miesięcy (puste — bez wizyty w programie)')} type="number" min={1} max={60} value={consult} onChange={(e) => setConsult(e.target.value)} />
        <fieldset className="stack" style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 12 }}>
          <legend className="small">{t('Dodaj badanie')}</legend>
          <TextField label={t('Nazwa badania')} value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} />
          <TextField label={t('Kody LOINC (po przecinku)')} hint={t('Termin liczymy z wyniku o dowolnym z tych kodów.')} value={add.loinc} onChange={(e) => setAdd({ ...add, loinc: e.target.value })} />
          <TextField label={t('Co ile miesięcy')} type="number" min={1} max={120} value={add.interval} onChange={(e) => setAdd({ ...add, interval: e.target.value })} />
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus size={16} />}
            disabled={!add.name.trim() || !add.loinc.trim()}
            onClick={() => {
              setTests([...tests, { key: `w${Date.now().toString(36)}`, name: add.name.trim(), loinc: add.loinc.split(',').map((s) => s.trim()).filter(Boolean), intervalMonths: Math.max(1, Number(add.interval) || 12) }]);
              setAdd({ name: '', loinc: '', interval: '12' });
            }}
          >
            {t('Dodaj do listy')}
          </Button>
        </fieldset>
      </div>
    </Modal>
  );
}

// --- karta pacjenta: „Program” -------------------------------------------------------------------------------------

export function EnrollmentTable({ e }: { e: EnrollmentView }) {
  const { t, fmt } = useI18n();
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>{t('Badanie')}</th>
            <th>{t('Ostatni wynik')}</th>
            <th>{t('Następny termin')}</th>
            <th>{t('Stan terminu')}</th>
          </tr>
        </thead>
        <tbody>
          {e.tests.map((x) => (
            <tr key={x.key}>
              <td>
                {t(x.name)} <span className="small muted">{t('co {n} mies.', { n: x.intervalMonths })}</span>
              </td>
              <td>{x.lastDate ? `${fmt.date(x.lastDate)}${x.laboratory ? ` · ${x.laboratory}` : ''}` : <span className="muted">{t('brak wyniku w aplikacji')}</span>}</td>
              <td>{fmt.date(x.due)}</td>
              <td>
                <Badge kind={STATE_KIND[x.state]}>{t(STATE_LABEL[x.state])}</Badge>
              </td>
            </tr>
          ))}
          {e.consult && (
            <tr>
              <td>
                {t('Wizyta kontrolna')} <span className="small muted">{t('co {n} mies.', { n: e.consult.months })}</span>
              </td>
              <td>{e.consult.lastVisit ? fmt.date(e.consult.lastVisit) : <span className="muted">{t('brak odbytej wizyty')}</span>}</td>
              <td>{e.consult.nextBooked ? t('umówiona: {d}', { d: fmt.date(e.consult.nextBooked) }) : fmt.date(e.consult.due)}</td>
              <td>
                <Badge kind={STATE_KIND[e.consult.state]}>{t(STATE_LABEL[e.consult.state])}</Badge>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function PatientProgramsPanel({ patientId }: { patientId: string }) {
  const { t, fmt } = useI18n();
  const toast = useToast();
  const qc = useQueryClient();
  const { confirm, dialog } = useConfirm();
  const q = useQuery({ queryKey: ['patient-programs', patientId], queryFn: () => get<{ items: EnrollmentView[] }>(`/api/staff/patients/${patientId}/programs`) });
  const programs = useQuery({ queryKey: ['programs'], queryFn: () => get<{ items: ProgramView[] }>('/api/staff/programs') });
  const approved = (programs.data?.items ?? []).filter((p) => p.status === 'zatwierdzony' && !q.data?.items.some((e) => e.status === 'aktywny' && e.programId === p.id));
  const [programId, setProgramId] = useState('');
  const [startOn, setStartOn] = useState(new Date().toISOString().slice(0, 10));
  const refresh = () => (qc.invalidateQueries({ queryKey: ['patient-programs', patientId] }), qc.invalidateQueries({ queryKey: ['programs'] }), qc.invalidateQueries({ queryKey: ['program-worklist'] }));
  const enroll = useMutation({
    mutationFn: () => post<EnrollmentView>(`/api/staff/patients/${patientId}/programs`, { programId, startOn }),
    onSuccess: () => (toast(t('Pacjent zapisany do programu. Dostanie informację w aplikacji.')), setProgramId(''), refresh()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  const end = useMutation({
    mutationFn: (id: string) => post(`/api/staff/program-enrollments/${id}/end`),
    onSuccess: () => (toast(t('Udział w programie zakończony.')), refresh()),
    onError: (e) => toast(errorMessage(e, t), 'error'),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.error) return <QueryError error={q.error} retry={() => q.refetch()} />;
  const active = q.data?.items.filter((e) => e.status === 'aktywny') ?? [];
  const ended = q.data?.items.filter((e) => e.status !== 'aktywny') ?? [];
  return (
    <div className="stack">
      {dialog}
      <Notice>{t('Terminy liczymy z wyników wprowadzonych przez placówkę i wyników udostępnionych przez pacjenta (dowolne laboratorium, po kodzie LOINC). Aplikacja nie ocenia wyników i nie dobiera badań.')}</Notice>
      {active.map((e) => (
        <Card
          key={e.id}
          title={t(e.programName)}
          action={
            <Button
              variant="ghost"
              size="sm"
              loading={end.isPending}
              onClick={async () => {
                if (await confirm({ title: t('Zakończyć udział w programie?'), body: t('Pacjent przestanie dostawać przypomnienia z tego programu. Historia zostaje.'), confirmLabel: t('Zakończ') })) end.mutate(e.id);
              }}
            >
              {t('Zakończ udział')}
            </Button>
          }
        >
          <p className="small muted">
            {t('od {d}', { d: fmt.date(e.startOn) })}
            {e.approvedBy ? ` · ${t('program zatwierdził(a)')}: ${e.approvedBy}` : ''}
          </p>
          <EnrollmentTable e={e} />
        </Card>
      ))}
      {!active.length && <Empty icon={<ClipboardList size={28} />} title={t('Pacjent nie jest w żadnym programie')} />}
      <Card title={t('Zapisz do programu')}>
        {approved.length ? (
          <div className="row" style={{ alignItems: 'end', flexWrap: 'wrap' }}>
            <SelectField label={t('Program (zatwierdzony)')} value={programId} onChange={(ev) => setProgramId(ev.target.value)}>
              <option value="">{t('— wybierz —')}</option>
              {approved.map((p) => (
                <option key={p.id} value={p.id}>
                  {t(p.name)}
                </option>
              ))}
            </SelectField>
            <TextField label={t('Początek programu')} type="date" value={startOn} onChange={(ev) => setStartOn(ev.target.value)} />
            <Button disabled={!programId} loading={enroll.isPending} onClick={() => enroll.mutate()}>
              {t('Zapisz')}
            </Button>
          </div>
        ) : (
          <p className="small muted">
            {t('Brak zatwierdzonych programów do wyboru.')} <Link to="/panel/programy?tab=programs">{t('Programy placówki')}</Link>
          </p>
        )}
      </Card>
      {ended.length > 0 && (
        <p className="small muted">
          {t('Zakończone')}: {ended.map((e) => `${t(e.programName)} (${e.endedAt ? fmt.date(e.endedAt) : '—'})`).join(', ')}
        </p>
      )}
    </div>
  );
}

// --- karta pacjenta: „Biomarkery” (wyniki z wielu laboratoriów) -----------------------------------------------------

export function BiomarkersPanel({ patientId }: { patientId: string }) {
  const { t, fmt } = useI18n();
  const q = useQuery({ queryKey: ['facts', patientId, 'biomarkers'], queryFn: () => get<FactsReport>(`/api/staff/patients/${patientId}/facts`) });
  const [lab, setLab] = useState('');
  const labs = useMemo(() => [...new Set((q.data?.results ?? []).flatMap((r) => r.points.map((p) => p.laboratory ?? '')).filter(Boolean))].sort(), [q.data]);
  if (q.isLoading) return <Skeleton />;
  if (q.error) return <QueryError error={q.error} retry={() => q.refetch()} />;
  const rows = (q.data?.results ?? []).map((r) => ({ ...r, points: lab ? r.points.filter((p) => (p.laboratory ?? '') === lab) : r.points })).filter((r) => r.points.length);
  let group = '';
  return (
    <div className="stack">
      <Notice>
        {t('Wyniki potwierdzone z placówki i z dokumentów udostępnionych przez pacjenta, z nazwą laboratorium. Zakresy referencyjne pochodzą z dokumentów laboratoriów i różnią się między laboratoriami (metoda, jednostka) — aplikacja nie przelicza i nie ocenia wyników.')}
      </Notice>
      <div className="row" style={{ alignItems: 'end', flexWrap: 'wrap' }}>
        <SelectField label={t('Laboratorium')} value={lab} onChange={(e) => setLab(e.target.value)}>
          <option value="">{t('Wszystkie ({n})', { n: labs.length })}</option>
          {labs.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </SelectField>
        <span className="small muted">{t('badań: {n}', { n: rows.length })}</span>
      </div>
      {!rows.length ? (
        <Empty icon={<ClipboardList size={28} />} title={t('Brak potwierdzonych wyników')} />
      ) : (
        rows.map((r) => {
          const head = r.group !== group ? ((group = r.group), <h3 style={{ margin: '8px 0 0' }}>{t(r.group)}</h3>) : null;
          const multi = new Set(r.points.map((p) => p.laboratory ?? '')).size > 1;
          return (
            <div key={r.key} className="stack" style={{ gap: 4 }}>
              {head}
              <Card
                title={
                  <span>
                    {r.name} {r.loinc && <span className="small muted">LOINC {r.loinc}</span>} {multi && <Badge kind="info">{t('różne laboratoria')}</Badge>}
                  </span>
                }
              >
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('Data')}</th>
                        <th>{t('Wynik')}</th>
                        <th>{t('Jednostka')}</th>
                        <th>{t('Zakres z dokumentu')}</th>
                        <th>{t('Laboratorium')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.points.map((p, i) => (
                        <tr key={`${p.date}-${i}`}>
                          <td>{fmt.date(p.date)}</td>
                          <td className="num">{p.value}</td>
                          <td>{p.unit ?? ''}</td>
                          <td>{p.range ?? '—'}</td>
                          <td>{p.laboratory ?? <span className="muted">{t('nie podano')}</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          );
        })
      )}
    </div>
  );
}
