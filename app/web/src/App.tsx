import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ChangePasswordPage, ForgotPasswordPage, LoginPage, MfaPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from './auth/AuthPages';
import { NfzPage, NotificationsPage, PrivacyPage, ProfilePage } from './patient/AccountPages';
import { AppointmentDetailPage, AppointmentsPage, QuestionnairePage, TelePage } from './patient/AppointmentPages';
import { BookingPage } from './patient/BookingPage';
import { MeasurementsPage, MedicationsPage } from './patient/HealthPages';
import { HomePage } from './patient/HomePage';
import { MessagesPage, ThreadPage } from './patient/MessagePages';
import { MorePage, PatientShell } from './patient/PatientShell';
import { RecordDetailPage, RecordsPage } from './patient/RecordPages';
import { ReportPage } from './patient/ReportPage';
import { SurveyPage, SurveyResponsePage, SurveysPage } from './patient/SurveyPages';
import { FamilyPage } from './patient/FamilyPages';
import { JournalPage } from './patient/JournalPages';
import { WomenHealthPage } from './patient/WomenHealthPage';
import { AirWeatherPage, PharmaciesPage, PreventivePage, RemindersPage } from './patient/EverydayPages';
import { HistoryPage } from './patient/HistoryPages';
import { DoctorReportPage } from './patient/DoctorReportPage';
import { HealthCalendarPage, PlanPage } from './patient/PlanPages';
import { OfflinePage } from './patient/OfflinePages';
import { EternalIdCardPage, EternalIdPage, InterviewChatPage, InterviewListPage, MyHealthPage } from './patient/Round5Pages';
import { AiCardsPage } from './shared/SystemStatus';
import { CardDetailPage, CardsPage, DocumentDetailPage, DocumentsPage, HelpPage, SafetyPage, SharingPage, TimelinePage } from './patient/MvpPages';
import { lazy, Suspense, useEffect } from 'react';
import { hasRole, useSession } from './session';
import { Spinner } from './ui';

// Panel placówki ładowany osobno — aplikacja pacjenta na telefonie nie pobiera jego kodu.
const StaffShell = lazy(() => import('./staff/StaffShell').then((m) => ({ default: m.StaffShell })));
const StaffDashboardPage = lazy(() => import('./staff/DashboardPage').then((m) => ({ default: m.StaffDashboardPage })));
const WorkspacePage = lazy(() => import('./staff/WorkspacePage').then((m) => ({ default: m.WorkspacePage })));
const CalendarPage = lazy(() => import('./staff/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const PatientsPage = lazy(() => import('./staff/PatientPages').then((m) => ({ default: m.PatientsPage })));
const PatientDetailPage = lazy(() => import('./staff/PatientPages').then((m) => ({ default: m.PatientDetailPage })));
const StaffMessagesPage = lazy(() => import('./staff/OrgPages').then((m) => ({ default: m.StaffMessagesPage })));
const SchedulePage = lazy(() => import('./staff/OrgPages').then((m) => ({ default: m.SchedulePage })));
const OutboxPage = lazy(() => import('./staff/OrgPages').then((m) => ({ default: m.OutboxPage })));
const AdminPage = lazy(() => import('./staff/OrgPages').then((m) => ({ default: m.AdminPage })));
const PozPage = lazy(() => import('./staff/PozPages').then((m) => ({ default: m.PozPage })));
const ProgramsPage = lazy(() => import('./staff/ProgramPages').then((m) => ({ default: m.ProgramsPage })));
const MyProgramsPage = lazy(() => import('./patient/ProgramPages').then((m) => ({ default: m.MyProgramsPage })));
const AestheticPage = lazy(() => import('./staff/AestheticPages').then((m) => ({ default: m.AestheticPage })));
const MyPozPage = lazy(() => import('./patient/ClinicProfilePages').then((m) => ({ default: m.MyPozPage })));
const MyProceduresPage = lazy(() => import('./patient/ClinicProfilePages').then((m) => ({ default: m.MyProceduresPage })));
const InboxPage = lazy(() => import('./staff/VisitPages').then((m) => ({ default: m.InboxPage })));
const VisitPage = lazy(() => import('./staff/VisitPages').then((m) => ({ default: m.VisitPage })));
const SharedPatientsPage = lazy(() => import('./staff/VisitPages').then((m) => ({ default: m.SharedPatientsPage })));
const FactsPage = lazy(() => import('./staff/VisitPages').then((m) => ({ default: m.FactsPage })));
const MetricsPage = lazy(() => import('./staff/ClinicPages').then((m) => ({ default: m.MetricsPage })));
const OrgManagePage = lazy(() => import('./staff/ClinicPages').then((m) => ({ default: m.OrgManagePage })));
const StaffAccountPage = lazy(() => import('./staff/ClinicPages').then((m) => ({ default: m.StaffAccountPage })));
// strony pod linkiem (bez konta) — osobny pakiet, ładowany na telefonie pacjenta
const ModuleMapPage = lazy(() => import('./shared/ModuleMapPage').then((m) => ({ default: m.ModuleMapPage })));
const IntakeLinkPage = lazy(() => import('./link/LinkPages').then((m) => ({ default: m.IntakeLinkPage })));
const CardLinkPage = lazy(() => import('./link/LinkPages').then((m) => ({ default: m.CardLinkPage })));
const PhoneRecordPage = lazy(() => import('./link/LinkPages').then((m) => ({ default: m.PhoneRecordPage })));
const SosCardPage = lazy(() => import('./link/LinkPages').then((m) => ({ default: m.SosCardPage })));
const StaffInviteAcceptPage = lazy(() => import('./link/LinkPages').then((m) => ({ default: m.StaffInviteAcceptPage })));
const MagicLinkPage = lazy(() => import('./link/LinkPages').then((m) => ({ default: m.MagicLinkPage })));
const site = () => import('./site/SitePages');
const SiteLayout = lazy(() => site().then((m) => ({ default: m.SiteLayout })));
const siteMk = () => import('./site/SiteMarketing');
const SiteHomePage = lazy(() => siteMk().then((m) => ({ default: m.SiteHomePage })));
const SiteFeaturesPage = lazy(() => siteMk().then((m) => ({ default: m.SiteFeaturesPage })));
const SiteAppsPage = lazy(() => site().then((m) => ({ default: m.SiteAppsPage })));
const SitePricingPage = lazy(() => site().then((m) => ({ default: m.SitePricingPage })));
const SiteEconomicsPage = lazy(() => site().then((m) => ({ default: m.SiteEconomicsPage })));
const SiteGuidePage = lazy(() => site().then((m) => ({ default: m.SiteGuidePage })));
const SiteContactPage = lazy(() => site().then((m) => ({ default: m.SiteContactPage })));
const SiteNewsletterPage = lazy(() => site().then((m) => ({ default: m.SiteNewsletterPage })));
const SiteLegalPage = lazy(() => site().then((m) => ({ default: m.SiteLegalPage })));
const SiteConsentsPage = lazy(() => site().then((m) => ({ default: m.SiteConsentsPage })));
const ClinicEntryPage = lazy(() => import('./entry/EntryPages').then((m) => ({ default: m.ClinicEntryPage })));
const DoctorEntryPage = lazy(() => import('./entry/EntryPages').then((m) => ({ default: m.DoctorEntryPage })));

function AdminOnly({ children }: { children: React.ReactElement }) {
  const { me } = useSession();
  return hasRole(me, 'admin') ? children : <Navigate to="/panel" replace />;
}

/** Kolorystyka paneli (runda 5): panel lekarza pod /panel, panel pacjenta — reszta aplikacji. */
function usePanelPalette(): void {
  const { pathname } = useLocation();
  // strona projektu i wejścia placówki/lekarza — kolory marki (bez palety panelu)
  const panel = pathname.startsWith('/strona') || /^\/(placowka|lekarz)\//.test(pathname) ? 'site' : pathname.startsWith('/panel') ? 'staff' : 'patient';
  useEffect(() => {
    document.documentElement.dataset.panel = panel;
  }, [panel]);
}

export function App() {
  const { networkDown } = useSession();
  usePanelPalette();
  // brak połączenia z serwerem przy starcie — kopia z urządzenia i numery alarmowe zamiast ekranu logowania
  if (networkDown) return <OfflinePage />;
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/logowanie" element={<LoginPage />} />
      <Route path="/rejestracja" element={<RegisterPage />} />
      <Route path="/zapomniane-haslo" element={<ForgotPasswordPage />} />
      <Route path="/reset-hasla" element={<ResetPasswordPage />} />
      <Route path="/potwierdz-email" element={<VerifyEmailPage />} />
      <Route path="/mfa" element={<MfaPage />} />
      <Route path="/panel/logowanie" element={<LoginPage staff />} />
      <Route path="/panel/mfa" element={<MfaPage staff />} />
      <Route path="/panel/zmiana-hasla" element={<ChangePasswordPage forced />} />
      <Route path="/panel/zaproszenie/:token" element={<StaffInviteAcceptPage />} />
      <Route path="/z/:token" element={<IntakeLinkPage />} />
      <Route path="/k/:token" element={<CardLinkPage />} />
      <Route path="/nagranie/:token" element={<PhoneRecordPage />} />
      <Route path="/ratunek/:token" element={<SosCardPage />} />
      <Route path="/id/:token" element={<EternalIdCardPage />} />
      <Route path="/logowanie/link" element={<MagicLinkPage />} />
      <Route path="/moduly" element={<ModuleMapPage />} />
      <Route path="/placowka/:key" element={<ClinicEntryPage />} />
      <Route path="/lekarz/:key" element={<DoctorEntryPage />} />
      <Route path="/strona" element={<SiteLayout />}>
        <Route index element={<SiteHomePage />} />
        <Route path="funkcje" element={<SiteFeaturesPage />} />
        <Route path="aplikacje" element={<SiteAppsPage />} />
        <Route path="cennik" element={<SitePricingPage />} />
        <Route path="ekonomia" element={<SiteEconomicsPage />} />
        <Route path="instrukcja" element={<SiteGuidePage />} />
        <Route path="kontakt" element={<SiteContactPage />} />
        <Route path="newsletter" element={<SiteNewsletterPage />} />
        <Route path="regulamin" element={<SiteLegalPage id="regulamin" />} />
        <Route path="prywatnosc" element={<SiteLegalPage id="prywatnosc" />} />
        <Route path="cookies" element={<SiteLegalPage id="cookies" />} />
        <Route path="zgody" element={<SiteConsentsPage />} />
        <Route path="*" element={<Navigate to="/strona" replace />} />
      </Route>

      <Route path="/panel" element={<StaffShell />}>
        <Route index element={<WorkspacePage />} />
        <Route path="pulpit" element={<StaffDashboardPage />} />
        <Route path="kalendarz" element={<CalendarPage />} />
        <Route path="pacjenci" element={<PatientsPage />} />
        <Route path="pacjenci/:id" element={<PatientDetailPage />} />
        <Route path="wiadomosci" element={<StaffMessagesPage />} />
        <Route path="wiadomosci/:id" element={<StaffMessagesPage />} />
        <Route path="grafik" element={<SchedulePage />} />
        <Route path="wysylka" element={<OutboxPage />} />
        <Route path="powiadomienia" element={<NotificationsPage staff />} />
        <Route path="admin" element={<AdminOnly><AdminPage /></AdminOnly>} />
        <Route path="skrzynka" element={<InboxPage />} />
        <Route path="wizyta/:id" element={<VisitPage />} />
        <Route path="udostepnienia" element={<SharedPatientsPage />} />
        <Route path="raport/:patientId" element={<FactsPage />} />
        <Route path="mierniki" element={<MetricsPage />} />
        <Route path="organizacja" element={<AdminOnly><OrgManagePage /></AdminOnly>} />
        <Route path="konto" element={<StaffAccountPage />} />
        <Route path="poz" element={<PozPage />} />
        <Route path="programy" element={<ProgramsPage />} />
        <Route path="zabiegi" element={<AestheticPage />} />
        <Route path="*" element={<Navigate to="/panel" replace />} />
      </Route>

      <Route path="/" element={<PatientShell />}>
        <Route index element={<HomePage />} />
        <Route path="rezerwacja" element={<BookingPage />} />
        <Route path="wizyty" element={<AppointmentsPage />} />
        <Route path="wizyty/:id" element={<AppointmentDetailPage />} />
        <Route path="wizyty/:id/wywiad" element={<QuestionnairePage />} />
        <Route path="wizyty/:id/teleporada" element={<TelePage />} />
        <Route path="wyniki" element={<RecordsPage />} />
        <Route path="wyniki/:kind/:id" element={<RecordDetailPage />} />
        <Route path="wiadomosci" element={<MessagesPage />} />
        <Route path="wiadomosci/:id" element={<ThreadPage />} />
        <Route path="pomiary" element={<MeasurementsPage />} />
        <Route path="leki" element={<MedicationsPage />} />
        <Route path="prywatnosc" element={<PrivacyPage />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route path="powiadomienia" element={<NotificationsPage />} />
        <Route path="nfz" element={<NfzPage />} />
        <Route path="wiecej" element={<MorePage />} />
        <Route path="dokumenty" element={<DocumentsPage />} />
        <Route path="dokumenty/:id" element={<DocumentDetailPage />} />
        <Route path="os-czasu" element={<TimelinePage />} />
        <Route path="raport" element={<ReportPage />} />
        <Route path="ankiety" element={<SurveysPage />} />
        <Route path="rodzina" element={<FamilyPage />} />
        <Route path="dzienniki" element={<JournalPage />} />
        <Route path="zdrowie-kobiety" element={<WomenHealthPage />} />
        <Route path="historia-zdrowia" element={<HistoryPage />} />
        <Route path="dla-lekarza" element={<DoctorReportPage />} />
        <Route path="kalendarz" element={<HealthCalendarPage />} />
        <Route path="plan" element={<PlanPage />} />
        <Route path="przypomnienia" element={<RemindersPage />} />
        <Route path="moje-zdrowie" element={<MyHealthPage />} />
        <Route path="wywiad" element={<InterviewListPage />} />
        <Route path="wywiad/:id" element={<InterviewChatPage />} />
        <Route path="eternal-id" element={<EternalIdPage />} />
        <Route path="moja-poz" element={<MyPozPage />} />
        <Route path="moje-programy" element={<MyProgramsPage />} />
        <Route path="moje-zabiegi" element={<MyProceduresPage />} />
        <Route path="profilaktyka" element={<PreventivePage />} />
        <Route path="apteki" element={<PharmaciesPage />} />
        <Route path="powietrze" element={<AirWeatherPage />} />
        <Route path="jak-dziala-ai" element={<AiCardsPage />} />
        <Route path="ankiety/odpowiedzi/:id" element={<SurveyResponsePage />} />
        <Route path="ankiety/:id" element={<SurveyPage />} />
        <Route path="udostepnianie" element={<SharingPage />} />
        <Route path="karty" element={<CardsPage />} />
        <Route path="karty/:id" element={<CardDetailPage />} />
        <Route path="pomoc" element={<HelpPage />} />
        <Route path="bezpieczenstwo" element={<SafetyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
