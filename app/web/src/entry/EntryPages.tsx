import { useQuery } from '@tanstack/react-query';
import { Download, LogIn, Share } from 'lucide-react';
import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { get } from '../api';
import { useI18n } from '../i18n';
import { APP_META, applyAppHead, setStaffApp, type AppId } from '../lib/appMode';
import { APP_ICON } from '../lib/appIcons';
import { useInstall } from '../lib/install';
import { hasRole, useSession } from '../session';
import { Button, Notice, QueryError, Skeleton } from '../ui';
import '../site/site.css';

/**
 * Wejście danej placówki (/placowka/<klucz>) i danego lekarza (/lekarz/<klucz>): osobna aplikacja do zainstalowania
 * (manifest z nazwą placówki albo lekarza), te same konta i dane co reszta Eternal. Zalogowany personel przechodzi
 * od razu do panelu w odpowiednim trybie (Eternal Placówka / Eternal Lekarz).
 */

export function InstallBanner({ app }: { app: AppId }) {
  const { t } = useI18n();
  const inst = useInstall();
  if (inst.standalone) return null;
  if (inst.canInstall) {
    return (
      <div className="install-banner">
        <span>{t('Zainstaluj {name} na tym urządzeniu — osobna ikona i okno.', { name: APP_META[app].name })}</span>
        <Button size="sm" icon={<Download size={15} />} onClick={() => void inst.install()}>
          {t('Zainstaluj aplikację')}
        </Button>
      </div>
    );
  }
  if (inst.ios) {
    return (
      <div className="install-banner">
        <Share size={16} aria-hidden /> {t('iPhone / iPad: „Udostępnij” → „Do ekranu początkowego”, żeby dodać {name}.', { name: APP_META[app].name })}
      </div>
    );
  }
  return null;
}

interface ClinicEntry {
  key: string;
  orgId: string;
  name: string;
  phone?: string;
  address?: string;
}

interface DoctorEntry {
  key: string;
  practitionerId: string;
  name: string;
  specialty?: string;
  orgName: string;
  orgKey: string;
}

export function ClinicEntryPage() {
  const { key = '' } = useParams();
  const { t } = useI18n();
  const { me } = useSession();
  const q = useQuery({ queryKey: ['entry-clinic', key], queryFn: () => get<ClinicEntry>(`/api/public/entry/clinic/${encodeURIComponent(key)}`), retry: false });
  useEffect(() => {
    if (q.data) setStaffApp('placowka', q.data.key);
    else applyAppHead('placowka', key);
  }, [q.data, key]);
  const staffIn = me?.authenticated && hasRole(me, 'practitioner', 'reception', 'admin');
  if (staffIn && q.data) return <Navigate to="/panel?app=placowka" replace />;
  return (
    <div className="entry placowka">
      <div className="entry-card">
        <img src={APP_ICON.placowka} alt="" width={72} height={72} />
        {q.isLoading ? (
          <Skeleton count={2} />
        ) : q.error ? (
          <QueryError error={q.error} />
        ) : (
          <>
            <p className="small muted" style={{ margin: 0 }}>
              Eternal Placówka
            </p>
            <h1>{q.data!.name}</h1>
            {(q.data!.address || q.data!.phone) && (
              <p className="small muted" style={{ margin: 0 }}>
                {[q.data!.address, q.data!.phone].filter(Boolean).join(' · ')}
              </p>
            )}
            <p>{t('Aplikacja personelu tej placówki: rejestracja, kalendarz, materiały od pacjentów, programy badań i administracja.')}</p>
            <a className="btn block" href="/panel/logowanie?app=placowka">
              <LogIn size={18} aria-hidden /> {t('Zaloguj się do placówki')}
            </a>
            <InstallBanner app="placowka" />
            <p className="small muted">
              {t('Jesteś pacjentem tej placówki?')} <a href="/?app=pacjent">{t('Otwórz Eternal Pacjent')}</a>
            </p>
          </>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          <Link to="/strona">{t('O Eternal')}</Link> · <Link to="/strona/prywatnosc">{t('Polityka prywatności')}</Link>
        </p>
      </div>
    </div>
  );
}

export function DoctorEntryPage() {
  const { key = '' } = useParams();
  const { t } = useI18n();
  const { me } = useSession();
  const q = useQuery({ queryKey: ['entry-doctor', key], queryFn: () => get<DoctorEntry>(`/api/public/entry/doctor/${encodeURIComponent(key)}`), retry: false });
  useEffect(() => {
    if (q.data) setStaffApp('lekarz', q.data.key);
    else applyAppHead('lekarz', key);
  }, [q.data, key]);
  const doctorIn = me?.authenticated && hasRole(me, 'practitioner');
  if (doctorIn && q.data) return <Navigate to="/panel?app=lekarz" replace />;
  return (
    <div className="entry lekarz">
      <div className="entry-card">
        <img src={APP_ICON.lekarz} alt="" width={72} height={72} />
        {q.isLoading ? (
          <Skeleton count={2} />
        ) : q.error ? (
          <QueryError error={q.error} />
        ) : (
          <>
            <p className="small muted" style={{ margin: 0 }}>
              Eternal Lekarz
            </p>
            <h1>{q.data!.name}</h1>
            <p className="small muted" style={{ margin: 0 }}>
              {[q.data!.specialty, q.data!.orgName].filter(Boolean).join(' · ')}
            </p>
            <p>{t('Aplikacja lekarza: kolejka pacjentów na dziś, wizyty, raport faktów, Scribe i wiadomości — te same dane co w placówce.')}</p>
            {me?.authenticated && !hasRole(me, 'practitioner') && <Notice kind="warn">{t('To konto nie ma roli lekarza. Użyj aplikacji Eternal Placówka albo Eternal Pacjent.')}</Notice>}
            <a className="btn block" href="/panel/logowanie?app=lekarz">
              <LogIn size={18} aria-hidden /> {t('Zaloguj się jako lekarz')}
            </a>
            <InstallBanner app="lekarz" />
          </>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          <Link to="/strona">{t('O Eternal')}</Link> · <Link to="/strona/prywatnosc">{t('Polityka prywatności')}</Link>
        </p>
      </div>
    </div>
  );
}
