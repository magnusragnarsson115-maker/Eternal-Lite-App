/**
 * Treść strony projektu (/strona) w układzie znanym ze stron systemów gabinetowych: nagłówek z korzyścią i zrzutem
 * aplikacji, ścieżki „dla lekarza / dla placówki / dla pacjenta”, przegląd funkcji ze zrzutami, profile placówek,
 * integracje ze stanem, bezpieczeństwo, „jak zacząć”, cennik i FAQ. Wszystko opisuje to, co jest w aplikacji;
 * czego jeszcze nie ma, jest oznaczone „w planie”. Bez opinii klientów i liczb użytkowników — projekt jest przed
 * pierwszym pilotażem. Zrzuty pochodzą z instancji pokazowej (dane fikcyjne).
 */
import lekarzKolejka from '../assets/site/lekarz-kolejka.jpg';
import lekarzRaport from '../assets/site/lekarz-raport.jpg';
import lekarzScribe from '../assets/site/lekarz-scribe.jpg';
import lekarzSnapshot from '../assets/site/lekarz-snapshot.jpg';
import pacjentStart from '../assets/site/pacjent-start.jpg';
import pacjentUdostepnianie from '../assets/site/pacjent-udostepnianie.jpg';
import pacjentWyniki from '../assets/site/pacjent-wyniki.jpg';
import placowkaKalendarz from '../assets/site/placowka-kalendarz.jpg';
import placowkaProgramy from '../assets/site/placowka-programy.jpg';
import placowkaSkrzynka from '../assets/site/placowka-skrzynka.jpg';

export type Text = { pl: string; en: string };

export const SHOTS = {
  lekarzKolejka,
  lekarzRaport,
  lekarzScribe,
  lekarzSnapshot,
  pacjentStart,
  pacjentUdostepnianie,
  pacjentWyniki,
  placowkaKalendarz,
  placowkaProgramy,
  placowkaSkrzynka,
};

export const HERO = {
  eyebrow: { pl: 'System dla placówki, lekarza i pacjenta', en: 'A system for the clinic, the doctor and the patient' },
  title: {
    pl: 'Pacjent przychodzi z kompletem wyników. Lekarz kończy wizytę z gotową notatką.',
    en: 'Patients arrive with all their results. Doctors finish the visit with the note ready.',
  },
  lead: {
    pl: 'Eternal zbiera materiały od pacjenta przed wizytą, pokazuje lekarzowi fakty ze źródłem każdej wartości i przygotowuje szkic notatki do zatwierdzenia. Trzy aplikacje — Pacjent, Placówka, Lekarz — na jednym koncie i tych samych danych.',
    en: 'Eternal collects materials from the patient before the visit, shows the doctor facts with the source of every value and prepares a draft note for approval. Three apps — Patient, Clinic, Doctor — on one account and the same data.',
  },
  primary: { pl: 'Umów prezentację', en: 'Book a demo' },
  secondary: { pl: 'Zobacz funkcje', en: 'See the features' },
  note: { pl: 'Pilotaż dla pierwszych placówek · wdrożenie w jeden dzień · dane w UE', en: 'Pilot for the first clinics · set up in a day · data in the EU' },
};

/** Pasek zaufania — fakty o produkcie zamiast logotypów klientów. */
export const TRUST: Text[] = [
  { pl: 'Dane w UE albo na serwerze placówki', en: 'Data in the EU or on the clinic’s server' },
  { pl: 'Standard HL7 FHIR R4', en: 'HL7 FHIR R4 standard' },
  { pl: 'Dziennik każdego dostępu do danych', en: 'A log of every data access' },
  { pl: 'Logowanie dwuetapowe personelu', en: 'Two-step sign-in for staff' },
  { pl: 'Nie ocenia wyników — decyduje lekarz', en: 'Never assesses results — the doctor decides' },
];

export interface Segment {
  id: 'lekarz' | 'placowka' | 'pacjent';
  title: Text;
  lead: Text;
  points: Text[];
  cta: Text;
  href: string;
}

export const SEGMENTS: Segment[] = [
  {
    id: 'lekarz',
    title: { pl: 'Dla lekarza', en: 'For doctors' },
    lead: { pl: 'Mniej szukania w papierach, więcej czasu dla pacjenta.', en: 'Less digging through paper, more time for the patient.' },
    points: [
      { pl: 'Kolejka dnia z kompletnością materiałów każdego pacjenta', en: 'The day’s queue with each patient’s material completeness' },
      { pl: 'Raport faktów: wartość, data, laboratorium i źródłowa linia dokumentu', en: 'Facts report: value, date, laboratory and the source line of the document' },
      { pl: 'Scribe: szkic notatki z rozmowy, który zatwierdzasz sekcja po sekcji', en: 'Scribe: a draft note from the conversation that you approve section by section' },
      { pl: 'Własna aplikacja Eternal Lekarz na telefon i komputer', en: 'Your own Eternal Doctor app for phone and computer' },
    ],
    cta: { pl: 'Funkcje dla lekarza', en: 'Features for doctors' },
    href: '/strona/funkcje#wizyta',
  },
  {
    id: 'placowka',
    title: { pl: 'Dla placówki', en: 'For clinics' },
    lead: { pl: 'Rejestracja, która nie dzwoni po wyniki.', en: 'Reception that does not chase results by phone.' },
    points: [
      { pl: 'Zaproszenie SMS albo kod QR — pacjent wgrywa wyniki bez zakładania konta', en: 'SMS invitation or QR code — patients upload results without an account' },
      { pl: 'Skrzynka materiałów: kto ma braki, przypomnienia jednym kliknięciem', en: 'Materials inbox: who has gaps, reminders in one click' },
      { pl: 'Kalendarz, grafik, programy badań kontrolnych, profile POZ i estetyki', en: 'Calendar, schedules, follow-up test programmes, primary care and aesthetic profiles' },
      { pl: 'Własny adres i aplikacja placówki z kodem QR', en: 'The clinic’s own address and app with a QR code' },
    ],
    cta: { pl: 'Funkcje dla placówki', en: 'Features for clinics' },
    href: '/strona/funkcje#przed-wizyta',
  },
  {
    id: 'pacjent',
    title: { pl: 'Dla pacjenta', en: 'For patients' },
    lead: { pl: 'Wszystkie wyniki w jednym miejscu — bezpłatnie.', en: 'All results in one place — free of charge.' },
    points: [
      { pl: 'Wyniki i dokumenty z każdego laboratorium, oś czasu', en: 'Results and documents from any laboratory, a timeline' },
      { pl: 'Udostępnianie na czas i „Kto oglądał moje dane”', en: 'Time-limited sharing and “Who viewed my data”' },
      { pl: 'Wizyty, wiadomości, przypomnienia o badaniach kontrolnych', en: 'Visits, messages, follow-up test reminders' },
      { pl: 'Profile dzieci i osób pod opieką', en: 'Profiles for children and dependants' },
    ],
    cta: { pl: 'Funkcje dla pacjenta', en: 'Features for patients' },
    href: '/strona/funkcje#pacjent',
  },
];

export interface Feature {
  id: string;
  kicker: Text;
  title: Text;
  text: Text;
  points: Text[];
  shot: string;
  /** zrzut z telefonu (węższy) */
  phone?: boolean;
  alt: Text;
}

export const FEATURES: Feature[] = [
  {
    id: 'przed-wizyta',
    kicker: { pl: 'Przed wizytą', en: 'Before the visit' },
    title: { pl: 'Komplet materiałów, zanim pacjent wejdzie do gabinetu', en: 'Complete materials before the patient walks in' },
    text: {
      pl: 'Rejestracja wysyła link SMS albo kod QR. Pacjent wyraża zgodę i wgrywa zdjęcie lub PDF wyników — bez zakładania konta. Eternal odczytuje dokument, pacjent potwierdza wartości, a skrzynka pokazuje, komu czegoś brakuje.',
      en: 'Reception sends an SMS link or a QR code. The patient consents and uploads a photo or PDF of results — no account needed. Eternal reads the document, the patient confirms the values and the inbox shows who is missing something.',
    },
    points: [
      { pl: 'Wymagane dokumenty ustawiane dla usługi i specjalizacji', en: 'Required documents set per service and specialty' },
      { pl: 'Odczyt PDF i zdjęć (OCR) z linią źródłową przy każdej wartości', en: 'PDF and photo reading (OCR) with the source line for every value' },
      { pl: 'Automatyczne i ręczne przypomnienia — bez danych o zdrowiu w SMS', en: 'Automatic and manual reminders — no health data in the SMS' },
    ],
    shot: placowkaSkrzynka,
    alt: { pl: 'Skrzynka materiałów w aplikacji Eternal Placówka', en: 'Materials inbox in the Eternal Clinic app' },
  },
  {
    id: 'wizyta',
    kicker: { pl: 'W gabinecie', en: 'In the consulting room' },
    title: { pl: 'Fakty ze źródłem każdej wartości', en: 'Facts with the source of every value' },
    text: {
      pl: 'Raport faktów i Medical Snapshot zbierają potwierdzone wyniki z wielu laboratoriów: wartość, jednostkę, zakres i oznaczenie z dokumentu, datę i źródło. „Co się zmieniło od ostatniej wizyty” wylicza nowe wpisy — bez oceniania ich przez program.',
      en: 'The facts report and Medical Snapshot gather confirmed results from many laboratories: value, unit, range and flag from the document, date and source. “What changed since the last visit” lists new entries — without the software assessing them.',
    },
    points: [
      { pl: 'Kliknięcie w wartość prowadzi do dokumentu i linii, z której pochodzi', en: 'Clicking a value leads to the document and line it came from' },
      { pl: 'Biomarkery z wielu laboratoriów z nazwą laboratorium przy wyniku', en: 'Biomarkers from many laboratories with the laboratory name on each result' },
      { pl: 'Raport do PDF dla dokumentacji', en: 'Report to PDF for the records' },
    ],
    shot: lekarzSnapshot,
    alt: { pl: 'Karta pacjenta z Medical Snapshot w aplikacji Eternal Lekarz', en: 'Patient chart with Medical Snapshot in the Eternal Doctor app' },
  },
  {
    id: 'scribe',
    kicker: { pl: 'Notatka', en: 'The note' },
    title: { pl: 'Scribe: szkic notatki z rozmowy, decyzja należy do lekarza', en: 'Scribe: a draft note from the conversation, the doctor decides' },
    text: {
      pl: 'Za zgodą pacjenta wizyta jest nagrywana, transkrybowana (dostawcy z rezydencją danych w UE) i zamieniana na szkic notatki według szablonu — SOAP, ogólny, kardiologia, pediatria. Każda sekcja ma źródło w rozmowie; lekarz akceptuje, poprawia albo odrzuca. Karta „Po wizycie” trafia do pacjenta dopiero po zatwierdzeniu.',
      en: 'With the patient’s consent the visit is recorded, transcribed (providers with EU data residency) and turned into a draft note by template — SOAP, general, cardiology, paediatrics. Every section has its source in the conversation; the doctor accepts, corrects or rejects. The after-visit card reaches the patient only after approval.',
    },
    points: [
      { pl: 'Zgoda na nagranie jako osobny dokument', en: 'Recording consent as a separate document' },
      { pl: 'Nagrania usuwane po okresie przechowywania', en: 'Recordings deleted after the retention period' },
      { pl: 'Kopiowanie pól do systemu gabinetowego; w pakiecie Clinic Pro', en: 'Copying fields into the practice system; in the Clinic Pro plan' },
    ],
    shot: lekarzScribe,
    alt: { pl: 'Szkic notatki Scribe z transkrypcją', en: 'Scribe draft note with the transcript' },
  },
  {
    id: 'pacjent',
    kicker: { pl: 'Aplikacja pacjenta', en: 'Patient app' },
    title: { pl: 'Pacjent ma swoje wyniki i decyduje, kto je widzi', en: 'Patients have their results and decide who sees them' },
    text: {
      pl: 'Eternal Pacjent to bezpłatna aplikacja na telefon i komputer: wyniki z każdego laboratorium, wizyty, wiadomości, programy badań, karta „Po wizycie”. Udostępnienie placówce ma termin ważności, a „Kto oglądał moje dane” pokazuje każdy odczyt.',
      en: 'Eternal Patient is a free app for phone and computer: results from any laboratory, visits, messages, test programmes, the after-visit card. Sharing with a clinic has an expiry date, and “Who viewed my data” shows every read.',
    },
    points: [
      { pl: 'Android, iOS i instalacja z przeglądarki', en: 'Android, iOS and installation from the browser' },
      { pl: 'PIN i biometria, wylogowanie po bezczynności', en: 'PIN and biometrics, sign-out after inactivity' },
      { pl: 'Numery pomocowe dostępne zawsze, także bez logowania', en: 'Helpline numbers always available, also without signing in' },
    ],
    shot: pacjentStart,
    phone: true,
    alt: { pl: 'Ekran startowy aplikacji Eternal Pacjent na telefonie', en: 'Eternal Patient home screen on a phone' },
  },
  {
    id: 'programy',
    kicker: { pl: 'Opieka ciągła', en: 'Continuous care' },
    title: { pl: 'Programy badań kontrolnych bez arkuszy', en: 'Follow-up test programmes without spreadsheets' },
    text: {
      pl: 'Lekarz zatwierdza listę badań i odstępy (np. tarczyca, metabolika, longevity, profilaktyka roczna). Terminy liczą się z dat wyników z dowolnego laboratorium, rejestracja widzi zaległości, a pacjent dostaje przypomnienie bez nazw badań w treści.',
      en: 'The doctor approves the list of tests and intervals (e.g. thyroid, metabolic, longevity, annual prevention). Due dates are calculated from result dates from any laboratory, reception sees what is overdue and the patient gets a reminder without test names in the text.',
    },
    points: [
      { pl: 'Szablony programów do zatwierdzenia przez lekarza', en: 'Programme templates for the doctor to approve' },
      { pl: 'Lista zaległości dla rejestracji', en: 'Overdue list for reception' },
      { pl: 'Bez wieku biologicznego i ocen ryzyka — tylko terminy', en: 'No biological age or risk scores — just dates' },
    ],
    shot: placowkaProgramy,
    alt: { pl: 'Programy badań kontrolnych w aplikacji Eternal Placówka', en: 'Follow-up test programmes in the Eternal Clinic app' },
  },
];

/** Profile placówek (moduły specjalistyczne). */
export const PROFILES: { name: Text; text: Text }[] = [
  { name: { pl: 'POZ (NFZ)', en: 'Primary care (NFZ)' }, text: { pl: 'Deklaracje, opieka koordynowana z planem, bilans „Moje Zdrowie”.', en: 'Choice declarations, coordinated care with a plan, “Moje Zdrowie” health check.' } },
  { name: { pl: 'Medycyna estetyczna', en: 'Aesthetic medicine' }, text: { pl: 'Karty zabiegów, serie produktów, zgody pisemne, zdjęcia przed i po.', en: 'Procedure records, product batches, written consents, before/after photos.' } },
  { name: { pl: 'Specjalistyka', en: 'Specialist clinics' }, text: { pl: 'Pakiety: interna, kardiologia, pediatria — dokumenty i szablony notatek.', en: 'Packages: internal medicine, cardiology, paediatrics — documents and note templates.' } },
  { name: { pl: 'Longevity i profilaktyka', en: 'Longevity and prevention' }, text: { pl: 'Programy badań, biomarkery z wielu laboratoriów.', en: 'Test programmes, biomarkers from many laboratories.' } },
  { name: { pl: 'Endokrynologia i metabolika', en: 'Endocrinology and metabolism' }, text: { pl: 'Programy kontroli tarczycy i metaboliczne.', en: 'Thyroid and metabolic follow-up programmes.' } },
  { name: { pl: 'Fizjoterapia', en: 'Physiotherapy' }, text: { pl: 'Plan rehabilitacji z odhaczaniem dni przez pacjenta.', en: 'Rehab plan with days checked off by the patient.' } },
  { name: { pl: 'Zdrowie psychiczne', en: 'Mental health' }, text: { pl: 'Dzienniki nastroju i snu, numery pomocowe zawsze pod ręką.', en: 'Mood and sleep diaries, helpline numbers always at hand.' } },
  { name: { pl: 'Medycyna sportowa', en: 'Sports medicine' }, text: { pl: 'Program badań dla sportowców, pomiary z urządzeń.', en: 'A test programme for athletes, device measurements.' } },
];

export type IntegrationState = 'works' | 'key' | 'planned';

/** Integracje ze stanem: działa od razu / po podłączeniu konta dostawcy / w planie. */
export const INTEGRATIONS: { name: string; what: Text; state: IntegrationState }[] = [
  { name: 'ZnanyLekarz / Docplanner', what: { pl: 'terminy i rezerwacje', en: 'slots and bookings' }, state: 'key' },
  { name: 'NFZ — terminy leczenia', what: { pl: 'wyszukiwarka wolnych terminów dla pacjenta', en: 'free slot search for patients' }, state: 'works' },
  { name: 'SMSAPI.pl', what: { pl: 'zaproszenia i przypomnienia SMS', en: 'SMS invitations and reminders' }, state: 'key' },
  { name: 'Whereby / Jitsi', what: { pl: 'teleporady z poczekalnią', en: 'teleconsultations with a waiting room' }, state: 'key' },
  { name: 'ElevenLabs, Azure, OpenAI', what: { pl: 'mowa na tekst dla Scribe (UE)', en: 'speech-to-text for Scribe (EU)' }, state: 'key' },
  { name: 'Mistral OCR, Google Document AI, AWS Textract', what: { pl: 'odczyt zdjęć i skanów', en: 'reading photos and scans' }, state: 'key' },
  { name: 'Withings, Validic', what: { pl: 'pomiary z urządzeń pacjenta', en: 'measurements from patient devices' }, state: 'key' },
  { name: 'Apple Health, Health Connect', what: { pl: 'kroki i sen w aplikacji mobilnej', en: 'steps and sleep in the mobile app' }, state: 'works' },
  { name: 'Medplum / serwer FHIR R4', what: { pl: 'repozytorium danych klinicznych', en: 'clinical data repository' }, state: 'works' },
  { name: 'API dla partnerów (FHIR, webhooki)', what: { pl: 'dostęp dla systemów zewnętrznych w zakresie placówki', en: 'access for external systems within the clinic’s scope' }, state: 'works' },
  { name: 'e-Recepta, e-Skierowanie, P1', what: { pl: 'wymaga certyfikacji CeZ', en: 'requires e-Health Centre certification' }, state: 'planned' },
  { name: 'eWUŚ, rozliczenia NFZ', what: { pl: 'po certyfikacji', en: 'after certification' }, state: 'planned' },
];

export const SECURITY: { title: Text; text: Text }[] = [
  { title: { pl: 'RODO', en: 'GDPR' }, text: { pl: 'Zgody osobne i wersjonowane, eksport danych pacjenta (FHIR), usuwanie danych z zachowaniem dokumentacji medycznej.', en: 'Separate, versioned consents, patient data export (FHIR), data deletion keeping medical records.' } },
  { title: { pl: 'Dziennik dostępu', en: 'Access log' }, text: { pl: 'Każdy odczyt danych pacjenta zapisany w łańcuchu podpisanym HMAC; pacjent widzi, kto oglądał jego dane.', en: 'Every read of patient data recorded in an HMAC-signed chain; patients see who viewed their data.' } },
  { title: { pl: 'Granica wyrobu medycznego', en: 'Medical device boundary' }, text: { pl: 'Aplikacja pokazuje dane i terminy, nie stawia rozpoznań i nie ocenia wyników — decyzje podejmuje lekarz.', en: 'The app shows data and dates, never diagnoses or assesses results — the doctor decides.' } },
  { title: { pl: 'AI pod nadzorem', en: 'Supervised AI' }, text: { pl: 'Szkic notatki zawsze do zatwierdzenia, identyfikatory usuwane przed wysłaniem do modelu, karta dla nabywcy AI.', en: 'The draft note is always approved by a person, identifiers removed before text reaches a model, an AI buyer card.' } },
  { title: { pl: 'Twoja infrastruktura', en: 'Your infrastructure' }, text: { pl: 'Serwer w UE albo w placówce, instalacja jednym poleceniem, szyfrowane kopie zapasowe.', en: 'A server in the EU or at the clinic, one-command install, encrypted backups.' } },
  { title: { pl: 'Dostęp personelu', en: 'Staff access' }, text: { pl: 'Logowanie dwuetapowe, role i najmniejsze uprawnienia, dostęp awaryjny z uzasadnieniem i przeglądem.', en: 'Two-step sign-in, roles and least privilege, emergency access with a reason and review.' } },
];

export const STEPS: { title: Text; text: Text }[] = [
  { title: { pl: 'Prezentacja', en: 'Demo' }, text: { pl: '30 minut online: pokazujemy aplikacje na danych fikcyjnych i ustalamy, czego potrzebuje placówka.', en: '30 minutes online: we show the apps on fictional data and agree what the clinic needs.' } },
  { title: { pl: 'Pilotaż', en: 'Pilot' }, text: { pl: 'Serwer w UE albo u Ciebie, profil placówki, lekarze i grafik — jeden dzień. Pierwsze zaproszenia do pacjentów.', en: 'A server in the EU or on your premises, clinic profile, doctors and schedules — one day. The first patient invitations.' } },
  { title: { pl: 'Praca na co dzień', en: 'Day-to-day use' }, text: { pl: 'Kody QR dla pacjentów, aplikacje na telefonach personelu, comiesięczny raport z pilotażu.', en: 'QR codes for patients, apps on staff phones, a monthly pilot report.' } },
];

export const FAQ: { q: Text; a: Text }[] = [
  {
    q: { pl: 'Czy Eternal zastępuje system gabinetowy?', en: 'Does Eternal replace the practice system?' },
    a: {
      pl: 'Nie musi. Eternal zbiera materiały od pacjenta, przygotowuje raport faktów i notatkę, a pola notatki kopiuje się do dotychczasowego systemu. e-Recepta, e-Skierowanie i rozliczenia NFZ zostają na razie w systemie gabinetowym — w Eternal są w planie po certyfikacji CeZ.',
      en: 'It does not have to. Eternal collects materials from the patient, prepares the facts report and the note, and the note fields are copied into the existing system. e-Prescriptions, e-referrals and NFZ settlements stay in the practice system for now — in Eternal they are planned after e-Health Centre certification.',
    },
  },
  {
    q: { pl: 'Czy to wyrób medyczny?', en: 'Is it a medical device?' },
    a: {
      pl: 'Nie. Aplikacja pokazuje dane z datą i źródłem, terminy i dokumenty. Nie stawia rozpoznań, nie ocenia wyników ani pomiarów i nie dobiera leczenia — decyzje podejmuje lekarz.',
      en: 'No. The app shows data with date and source, dates and documents. It does not diagnose, assess results or measurements or choose treatment — the doctor decides.',
    },
  },
  {
    q: { pl: 'Gdzie są przechowywane dane?', en: 'Where is the data stored?' },
    a: {
      pl: 'Na serwerze w Unii Europejskiej albo na serwerze placówki. Dane kliniczne są w standardzie HL7 FHIR R4, więc można je wyeksportować i przenieść.',
      en: 'On a server in the European Union or on the clinic’s server. Clinical data is in the HL7 FHIR R4 standard, so it can be exported and moved.',
    },
  },
  {
    q: { pl: 'Czy pacjent musi zakładać konto?', en: 'Does the patient need an account?' },
    a: {
      pl: 'Nie, żeby przesłać wyniki przed wizytą — wystarczy link SMS albo kod QR. Konto w aplikacji Eternal Pacjent jest bezpłatne i daje dostęp do wyników, wizyt i wiadomości.',
      en: 'Not to send results before the visit — an SMS link or QR code is enough. An account in the Eternal Patient app is free and gives access to results, visits and messages.',
    },
  },
  {
    q: { pl: 'Jak działa Scribe i co z nagraniami?', en: 'How does Scribe work and what happens to recordings?' },
    a: {
      pl: 'Nagranie startuje dopiero po zgodzie pacjenta. Transkrypcja i szkic powstają u dostawców z rezydencją danych w UE, lekarz zatwierdza każdą sekcję, a nagrania są usuwane po okresie przechowywania ustawionym przez placówkę.',
      en: 'Recording starts only after the patient consents. The transcript and draft are produced by providers with EU data residency, the doctor approves every section and recordings are deleted after the retention period set by the clinic.',
    },
  },
  {
    q: { pl: 'Ile trwa wdrożenie?', en: 'How long does setup take?' },
    a: {
      pl: 'Instalacja serwera to jedno polecenie i kilkanaście minut. Konfiguracja placówki — profil, lekarze, usługi, grafik i kody QR — zwykle jeden dzień.',
      en: 'Installing the server is one command and a few minutes. Setting up the clinic — profile, doctors, services, schedules and QR codes — usually one day.',
    },
  },
  {
    q: { pl: 'Czy współpracuje z ZnanyLekarz?', en: 'Does it work with ZnanyLekarz?' },
    a: {
      pl: 'Tak, przez Docplanner Integrations API: terminy z kalendarza Eternal trafiają do ZnanyLekarz, a rezerwacje wracają do Eternal. Wymaga konta klienta Docplanner.',
      en: 'Yes, through the Docplanner Integrations API: slots from the Eternal calendar go to ZnanyLekarz and bookings come back to Eternal. Requires a Docplanner client account.',
    },
  },
  {
    q: { pl: 'Ile to kosztuje?', en: 'How much does it cost?' },
    a: {
      pl: 'Aplikacja pacjenta jest bezpłatna. Pakiety dla lekarzy i placówek są w cenniku — to propozycja do potwierdzenia w pilotażu; SMS i transkrypcje rozliczane są według zużycia.',
      en: 'The patient app is free. Plans for doctors and clinics are on the pricing page — a proposal to confirm in the pilot; SMS and transcriptions are billed by usage.',
    },
  },
];

export const CTA = {
  title: { pl: 'Zobacz Eternal na danych Twojej placówki', en: 'See Eternal with your clinic’s workflow' },
  text: { pl: 'Pokażemy trzy aplikacje i ustalimy pilotaż. Odpowiadamy w ciągu 2 dni roboczych.', en: 'We will show the three apps and agree a pilot. We reply within 2 working days.' },
  primary: { pl: 'Umów prezentację', en: 'Book a demo' },
  secondary: { pl: 'Cennik', en: 'Pricing' },
};

/** Funkcje w cenniku — porównanie pakietów zgodne z PLANS (server/content/website.ts). */
const opt: Text = { pl: 'opcja', en: 'option' };
export const PLAN_MATRIX: { feature: Text; plans: Record<string, boolean | Text> }[] = [
  { feature: { pl: 'Kolejka pacjentów i kalendarz', en: 'Patient queue and calendar' }, plans: { solo: true, small: true, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Zaproszenie z linkiem i dokumenty przed wizytą', en: 'Invitation link and pre-visit documents' }, plans: { solo: true, small: true, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Raport faktów, karta „Po wizycie”', en: 'Facts report, after-visit card' }, plans: { solo: true, small: true, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Aplikacja pacjenta (bezpłatna dla pacjentów)', en: 'Patient app (free for patients)' }, plans: { solo: true, small: true, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Skrzynka materiałów, przypomnienia SMS/e-mail, wideo', en: 'Materials inbox, SMS/e-mail reminders, video' }, plans: { solo: false, small: true, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Programy badań kontrolnych, biomarkery z wielu laboratoriów', en: 'Follow-up programmes, biomarkers from several labs' }, plans: { solo: false, small: true, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Profile placówek (POZ, estetyka, longevity…)', en: 'Clinic profiles (primary care, aesthetics, longevity…)' }, plans: { solo: false, small: false, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Role, mierniki pilotażu, wiele lokalizacji', en: 'Roles, pilot metrics, multiple locations' }, plans: { solo: false, small: false, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'API dla partnerów (FHIR R4, webhooki)', en: 'Partner API (FHIR R4, webhooks)' }, plans: { solo: false, small: false, clinic: true, 'clinic-pro': true } },
  { feature: { pl: 'Eternal Scribe — szkic notatki z rozmowy', en: 'Eternal Scribe — note draft from the conversation' }, plans: { solo: false, small: false, clinic: false, 'clinic-pro': true } },
  { feature: { pl: 'Odczyt zdjęć i skanów (OCR)', en: 'Reading photos and scans (OCR)' }, plans: { solo: false, small: false, clinic: false, 'clinic-pro': true } },
  { feature: { pl: 'Integracje: ZnanyLekarz, Medplum, urządzenia', en: 'Integrations: ZnanyLekarz, Medplum, devices' }, plans: { solo: false, small: false, clinic: false, 'clinic-pro': true } },
  { feature: { pl: 'Serwer w placówce zamiast chmury', en: 'On-premises server instead of cloud' }, plans: { solo: opt, small: opt, clinic: opt, 'clinic-pro': opt } },
];
