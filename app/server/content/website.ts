import { config } from '../config.js';

/**
 * Treści strony projektu (/strona): cennik, ekonomia projektu, zgody, regulamin, polityka prywatności, instrukcja.
 *
 * - Cennik to PROPOZYCJA z analizy rynku z 26.11.2026 („do walidacji, nie ustalony cennik”) — strona mówi to wprost.
 * - Model kosztów pochodzi z arkusza W4 pliku `docs/ETERNAL_11_1_WYBOR_ROZWIAZAN.xlsx` (założenia oznaczone tam jako
 *   ZAŁOŻENIE — do zastąpienia ofertami); bez kosztu pracy zespołu.
 * - Regulamin i polityka prywatności są WZORAMI do weryfikacji przez prawnika; dane administratora pochodzą z `.env`
 *   (SITE_*). Bez nich strona pokazuje baner „wersja robocza”.
 */

export interface Text {
  pl: string;
  en: string;
}

export const SITE_CONTENT_VERSION = 'strona/2026-11-1';

// --- cennik ------------------------------------------------------------------------------------------------------------

export interface Plan {
  id: string;
  name: string;
  forWhom: Text;
  priceFrom: number;
  priceTo: number;
  features: Text[];
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: 'patient',
    name: 'Eternal Patient',
    forWhom: { pl: 'Pacjent — aplikacja od placówki albo konto własne', en: 'Patient — app from the clinic or own account' },
    priceFrom: 0,
    priceTo: 0,
    features: [
      { pl: 'Wyniki, dokumenty i oś czasu w jednym miejscu', en: 'Results, documents and a timeline in one place' },
      { pl: 'Udostępnianie lekarzowi na czas i „Kto oglądał moje dane”', en: 'Time-limited sharing with a doctor and “Who viewed my data”' },
      { pl: 'Wizyty, przypomnienia, karta „Po wizycie”, programy badań', en: 'Visits, reminders, after-visit card, test programmes' },
      { pl: 'Aplikacja w przeglądarce i na telefon', en: 'Browser and mobile app' },
    ],
  },
  {
    id: 'solo',
    name: 'Solo',
    forWhom: { pl: 'Pojedynczy specjalista', en: 'Single specialist' },
    priceFrom: 49,
    priceTo: 99,
    features: [
      { pl: '1 lekarz, kolejka pacjentów i kalendarz', en: '1 doctor, patient queue and calendar' },
      { pl: 'Zaproszenie z linkiem i przyjęcie dokumentów przed wizytą', en: 'Invitation link and document intake before the visit' },
      { pl: 'Raport faktów przed wizytą, karta „Po wizycie”', en: 'Pre-visit facts report, after-visit card' },
    ],
  },
  {
    id: 'small',
    name: 'Small',
    forWhom: { pl: 'Mały gabinet (kilka osób personelu)', en: 'Small practice (a few staff)' },
    priceFrom: 199,
    priceTo: 399,
    features: [
      { pl: 'Wszystko z Solo dla kilku osób personelu i rejestracji', en: 'Everything in Solo for a few staff and reception' },
      { pl: 'Skrzynka materiałów, przypomnienia SMS/e-mail, wideo', en: 'Materials inbox, SMS/e-mail reminders, video' },
      { pl: 'Programy badań kontrolnych i biomarkery z wielu laboratoriów', en: 'Follow-up test programmes and biomarkers from several labs' },
    ],
  },
  {
    id: 'clinic',
    name: 'Clinic',
    forWhom: { pl: 'Placówka (POZ, specjalistyczna, longevity, estetyka)', en: 'Clinic (primary, specialist, longevity, aesthetic)' },
    priceFrom: 499,
    priceTo: 999,
    highlight: true,
    features: [
      { pl: 'Profile placówek (POZ, medycyna estetyczna, endokrynologia, longevity, sport…)', en: 'Clinic profiles (primary care, aesthetics, endocrinology, longevity, sports…)' },
      { pl: 'Role, dziennik dostępu, mierniki pilotażu, wiele lokalizacji', en: 'Roles, access log, pilot metrics, multiple locations' },
      { pl: 'API dla partnerów (FHIR R4, webhooki) w zakresie odczytu', en: 'Partner API (FHIR R4, webhooks), read access' },
    ],
  },
  {
    id: 'clinic-pro',
    name: 'Clinic Pro',
    forWhom: { pl: 'Placówka z AI i rozbudowanymi integracjami', en: 'Clinic with AI and extended integrations' },
    priceFrom: 999,
    priceTo: 1999,
    features: [
      { pl: 'Eternal Scribe — szkic notatki z rozmowy, zatwierdzany przez lekarza', en: 'Eternal Scribe — note draft from the conversation, approved by the doctor' },
      { pl: 'Odczyt zdjęć i skanów dokumentów (OCR)', en: 'Reading photos and scans of documents (OCR)' },
      { pl: 'Integracje: ZnanyLekarz, Medplum, urządzenia, webhooki; wsparcie wdrożenia', en: 'Integrations: ZnanyLekarz, Medplum, devices, webhooks; onboarding support' },
    ],
  },
];

export const PRICING_NOTE: Text = {
  pl: 'Ceny netto za miesiąc (do kwot doliczamy 23% VAT). To propozycja z analizy rynku z 26.11.2026 do sprawdzenia w pilotażu, nie ustalony cennik — ostateczna oferta po rozmowie. Placówki pilotażowe: warunki indywidualne.',
  en: 'Net prices per month (23% VAT is added). This is a proposal from the market analysis of 26.11.2026 to be validated in the pilot, not a fixed price list — the final offer follows a conversation. Pilot clinics: individual terms.',
};

export const PRICING_EXTRAS: { name: Text; value: Text }[] = [
  { name: { pl: 'SMS (zaproszenia, przypomnienia)', en: 'SMS (invitations, reminders)' }, value: { pl: 'według zużycia, po kosztach operatora (ok. 0,12–0,17 zł netto za SMS)', en: 'by usage, at operator cost (approx. PLN 0.12–0.17 net per SMS)' } },
  { name: { pl: 'Wdrożenie, migracja danych, szkolenie personelu', en: 'Onboarding, data migration, staff training' }, value: { pl: 'wycena indywidualna', en: 'individual quote' } },
  { name: { pl: 'Serwer w placówce zamiast chmury', en: 'On-premises server instead of cloud' }, value: { pl: 'instalator w zestawie; utrzymanie — wycena', en: 'installer included; maintenance — quote' } },
  { name: { pl: 'Aplikacja pacjenta', en: 'Patient app' }, value: { pl: 'bezpłatna dla pacjentów placówek', en: 'free for clinic patients' } },
];

/** Ceny wejściowe konkurencji z analizy rynku (26.11.2026) — niezweryfikowane niezależnie. */
export const COMPETITOR_PRICES: { name: string; price: Text }[] = [
  { name: 'Medfile Free', price: { pl: '0 zł', en: 'PLN 0' } },
  { name: 'mMedica', price: { pl: 'od 375 zł/rok netto', en: 'from PLN 375/year net' } },
  { name: 'drEryk eGabinet', price: { pl: 'od 79 zł/mies. netto', en: 'from PLN 79/month net' } },
  { name: 'Medfile Plus', price: { pl: '119 zł/mies. brutto', en: 'PLN 119/month gross' } },
  { name: 'Proassist (kalendarz)', price: { pl: '139 zł/mies. netto', en: 'PLN 139/month net' } },
  { name: 'MyDr EDM Pro', price: { pl: '339 zł/mies. brutto', en: 'PLN 339/month gross' } },
  { name: 'ZnanyLekarz', price: { pl: '399 zł/mies. netto', en: 'PLN 399/month net' } },
];

// --- ekonomia projektu (arkusz W4) ------------------------------------------------------------------------------------

/** Ceny jednostkowe kosztów zewnętrznych (zł) przeliczone z arkusza W4 (kurs USD 3,70 — ZAŁOŻENIE arkusza). */
export const UNIT_COSTS = {
  usdPln: 3.7,
  /** zapytanie do modelu: 3 000 tokenów wejścia + 500 wyjścia, 20% większy model / 80% mniejszy */
  llmPerQuery: 0.02849,
  /** transkrypcja: 0,0067 USD/min (ZAŁOŻENIE arkusza) → 15-minutowa wizyta ok. 0,37 zł */
  sttPerMinute: 0.02479,
  /** OCR: 4 USD za 1 000 stron */
  ocrPerPage: 0.0148,
  /** SMS: 0,12 zł (ZAŁOŻENIE arkusza w przedziale 0,109–0,135 zł) */
  sms: 0.12,
  /** e-mail transakcyjny: 0,10 USD za 1 000 */
  email: 0.00037,
};

export interface CostStage {
  id: string;
  name: string;
  clinics: number;
  activeUsers: number;
  costs: { key: string; label: Text; value: number }[];
}

const c = (key: string, pl: string, en: string, value: number) => ({ key, label: { pl, en }, value });

export const COST_STAGES: CostStage[] = [
  {
    id: 'demo',
    name: 'DEMO',
    clinics: 1,
    activeUsers: 50,
    costs: [c('infra', 'Infrastruktura bazowa', 'Base infrastructure', 100), c('sms', 'SMS', 'SMS', 6), c('stt', 'Transkrypcja (Scribe)', 'Transcription (Scribe)', 3.72), c('llm', 'Modele językowe', 'Language models', 2.85), c('ocr', 'Odczyt dokumentów', 'Document reading', 0.27), c('email', 'E-mail', 'E-mail', 0.07)],
  },
  {
    id: 'mvp',
    name: 'MVP 2027',
    clinics: 5,
    activeUsers: 2000,
    costs: [
      c('sms', 'SMS', 'SMS', 1200),
      c('infra', 'Infrastruktura bazowa', 'Base infrastructure', 800),
      c('eas', 'Budowanie aplikacji mobilnej (Expo EAS)', 'Mobile app builds (Expo EAS)', 736.3),
      c('oss', 'Serwery narzędzi open source', 'Open-source tool servers', 400),
      c('video', 'Serwer wideo', 'Video server', 350),
      c('llm', 'Modele językowe', 'Language models', 227.92),
      c('deepl', 'Tłumaczenia', 'Translations', 126.44),
      c('stt', 'Transkrypcja (Scribe)', 'Transcription (Scribe)', 92.96),
      c('zammad', 'Zgłoszenia (helpdesk)', 'Support tickets (helpdesk)', 59.5),
      c('ocr', 'Odczyt dokumentów', 'Document reading', 7.1),
      c('email', 'E-mail', 'E-mail', 2.96),
    ],
  },
  {
    id: 'mlp',
    name: 'MLP 2028',
    clinics: 30,
    activeUsers: 20000,
    costs: [
      c('sms', 'SMS', 'SMS', 7200),
      c('thryve', 'Agregator danych z urządzeń', 'Device data aggregator', 5308.25),
      c('llm', 'Modele językowe', 'Language models', 3418.8),
      c('infra', 'Infrastruktura bazowa', 'Base infrastructure', 2000),
      c('stt', 'Transkrypcja (Scribe)', 'Transcription (Scribe)', 1004),
      c('oss', 'Serwery narzędzi open source', 'Open-source tool servers', 1000),
      c('eas', 'Budowanie aplikacji mobilnej (Expo EAS)', 'Mobile app builds (Expo EAS)', 736.3),
      c('video', 'Serwer wideo', 'Video server', 600),
      c('zammad', 'Zgłoszenia (helpdesk)', 'Support tickets (helpdesk)', 148.75),
      c('deepl', 'Tłumaczenia', 'Translations', 126.44),
      c('weather', 'Pogoda i powietrze', 'Weather and air', 107.3),
      c('ocr', 'Odczyt dokumentów', 'Document reading', 71.04),
      c('email', 'E-mail', 'E-mail', 29.6),
    ],
  },
  {
    id: 'final',
    name: 'FINAL 2029–30',
    clinics: 150,
    activeUsers: 150000,
    costs: [
      c('thryve', 'Agregator danych z urządzeń', 'Device data aggregator', 48870.75),
      c('sms', 'SMS', 'SMS', 36000),
      c('llm', 'Modele językowe', 'Language models', 34188),
      c('infra', 'Infrastruktura bazowa', 'Base infrastructure', 8000),
      c('stt', 'Transkrypcja (Scribe)', 'Transcription (Scribe)', 7808.85),
      c('oss', 'Serwery narzędzi open source', 'Open-source tool servers', 3000),
      c('video', 'Serwer wideo', 'Video server', 1500),
      c('zammad', 'Zgłoszenia (helpdesk)', 'Support tickets (helpdesk)', 1020),
      c('eas', 'Budowanie aplikacji mobilnej (Expo EAS)', 'Mobile app builds (Expo EAS)', 736.3),
      c('ocr', 'Odczyt dokumentów', 'Document reading', 399.6),
      c('email', 'E-mail', 'E-mail', 222),
      c('deepl', 'Tłumaczenia', 'Translations', 126.44),
      c('weather', 'Pogoda i powietrze', 'Weather and air', 107.3),
    ],
  },
];

export const ECONOMICS_NOTES: Text[] = [
  {
    pl: 'Koszty zewnętrzne z arkusza W4 (plik 11.1 „Wybór rozwiązań”): wartości oznaczone tam jako ZAŁOŻENIE trzeba zastąpić ofertami dostawców. Bez kosztu pracy zespołu, sprzedaży, marketingu i podatków.',
    en: 'External costs from sheet W4 (file 11.1 “Choice of solutions”): values marked there as ASSUMPTION must be replaced with vendor quotes. Excluding team, sales, marketing and taxes.',
  },
  {
    pl: 'Przychody: średni abonament 700 zł netto miesięcznie na placówkę — scenariusz z analizy rynku, nie prognoza. Cennik pakietów to propozycja do walidacji.',
    en: 'Revenue: average subscription PLN 700 net per clinic per month — a scenario from the market analysis, not a forecast. Package prices are a proposal to be validated.',
  },
  {
    pl: 'SMS-y i agregator danych z urządzeń to największe pozycje przy dużej skali. Wniosek do cennika: SMS rozliczane według zużycia, agregator urządzeń jako płatny dodatek.',
    en: 'SMS and the device-data aggregator are the largest items at scale. Pricing conclusion: SMS billed by usage, device aggregator as a paid add-on.',
  },
];

export const AVG_SUBSCRIPTION = 700;

// --- dane administratora (z .env) -----------------------------------------------------------------------------------

export interface SiteCompany {
  name: string;
  address: string;
  nip: string;
  krs: string;
  email: string;
  phone: string;
  dpoEmail: string;
  url: string;
  draft: boolean;
}

export function siteCompany(): SiteCompany {
  const s = config.site;
  const ph = (v: string, envName: string) => v || `[uzupełnij ${envName}]`;
  const demo = config.demoMode && !s.companyName;
  return {
    name: demo ? 'Eternal (dane pokazowe)' : ph(s.companyName, 'SITE_COMPANY_NAME'),
    address: demo ? 'ul. Przykładowa 1, 60-001 Poznań (adres fikcyjny)' : ph(s.address, 'SITE_COMPANY_ADDRESS'),
    nip: demo ? '—' : ph(s.nip, 'SITE_COMPANY_NIP'),
    krs: s.krs,
    email: demo ? 'kontakt@eternal.local' : ph(s.contactEmail, 'SITE_CONTACT_EMAIL'),
    phone: s.contactPhone,
    dpoEmail: s.dpoEmail || s.contactEmail || (demo ? 'iod@eternal.local' : '[uzupełnij SITE_DPO_EMAIL]'),
    url: config.publicUrl,
    draft: !s.companyName || !s.address || !s.contactEmail,
  };
}

// --- zgody i informacje ------------------------------------------------------------------------------------------------

export interface ConsentDef {
  id: string;
  version: string;
  title: Text;
  text: Text;
}

export const NEWSLETTER_CONSENT: ConsentDef = {
  id: 'newsletter',
  version: 'newsletter/2026-11-1',
  title: { pl: 'Zgoda na newsletter', en: 'Newsletter consent' },
  text: {
    pl: 'Chcę otrzymywać od {company} newsletter Eternal (nowe funkcje, pilotaże, wydarzenia) na podany adres e-mail. Zgoda jest dobrowolna. Mogę ją wycofać w każdej chwili linkiem w każdej wiadomości albo pisząc na {email}; wycofanie nie wpływa na zgodność z prawem wcześniejszej wysyłki.',
    en: 'I want to receive the Eternal newsletter (new features, pilots, events) from {company} at the e-mail address provided. Consent is voluntary. I can withdraw it at any time via the link in every message or by writing to {email}; withdrawal does not affect the lawfulness of earlier mailings.',
  },
};

export const CONTACT_NOTICE: ConsentDef = {
  id: 'contact',
  version: 'kontakt/2026-11-1',
  title: { pl: 'Informacja o danych z formularza', en: 'Information about form data' },
  text: {
    pl: 'Administratorem danych z formularza jest {company}. Przetwarzamy je, żeby odpowiedzieć na zapytanie (art. 6 ust. 1 lit. f RODO, a przy zapytaniu o ofertę — lit. b), najdłużej 12 miesięcy od ostatniej wiadomości. Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania i sprzeciwu. Szczegóły: polityka prywatności. Nie wpisuj w formularzu danych o zdrowiu.',
    en: 'The controller of the form data is {company}. We process it to answer your enquiry (Art. 6(1)(f) GDPR, or (b) for a quote request) for no longer than 12 months after the last message. You have the right to access, rectify, erase, restrict and object. Details: privacy policy. Do not enter health data in the form.',
  },
};

export const fill = (s: string, co: SiteCompany) => s.replaceAll('{company}', co.name).replaceAll('{email}', co.email);

// --- dokumenty prawne (wzory) ---------------------------------------------------------------------------------------

export interface LegalDoc {
  id: 'regulamin' | 'prywatnosc' | 'cookies';
  version: string;
  effective: string;
  title: Text;
  sections: { heading: string; paragraphs: string[] }[];
}

export const LEGAL_DRAFT_NOTE: Text = {
  pl: 'Wzór dokumentu przygotowany na potrzeby pilotażu — przed publikacją wymaga weryfikacji przez prawnika i uzupełnienia danych administratora.',
  en: 'Template prepared for the pilot — it must be reviewed by a lawyer and completed with the controller’s details before publication. The binding version is in Polish.',
};

const REGULAMIN: LegalDoc = {
  id: 'regulamin',
  version: 'regulamin/2026-11-1',
  effective: '2026-12-01',
  title: { pl: 'Regulamin serwisu Eternal', en: 'Eternal terms of service (Polish)' },
  sections: [
    {
      heading: '§1. Postanowienia ogólne',
      paragraphs: [
        'Regulamin określa zasady świadczenia usług drogą elektroniczną w serwisie Eternal dostępnym pod adresem {url} (art. 8 ustawy z dnia 18 lipca 2002 r. o świadczeniu usług drogą elektroniczną).',
        'Usługodawcą jest {company}, {address}, NIP {nip}{krs}, e-mail: {email} (dalej: Usługodawca).',
        'Regulamin jest udostępniany nieodpłatnie przed zawarciem umowy, w sposób umożliwiający jego pobranie, utrwalenie i wydrukowanie.',
      ],
    },
    {
      heading: '§2. Usługi',
      paragraphs: [
        'Usługodawca świadczy nieodpłatnie: (a) udostępnianie treści strony projektu, w tym cennika, opisu funkcji i instrukcji; (b) formularz kontaktowy; (c) newsletter; (d) konto w aplikacji Eternal Pacjent, jeżeli zostało założone samodzielnie albo z zaproszenia placówki medycznej.',
        'Usługi dla placówek medycznych (panel Eternal Doctor i moduły płatne) są świadczone na podstawie odrębnej umowy z placówką i umowy powierzenia przetwarzania danych (art. 28 RODO). Cennik na stronie ma charakter informacyjny i nie stanowi oferty w rozumieniu art. 66 Kodeksu cywilnego.',
        'Eternal nie jest wyrobem medycznym: nie stawia rozpoznań, nie ocenia wyników badań, nie dobiera badań ani leczenia i nie zastępuje porady lekarza. W nagłym zagrożeniu życia lub zdrowia należy dzwonić pod numer 112.',
      ],
    },
    {
      heading: '§3. Wymagania techniczne',
      paragraphs: [
        'Do korzystania z serwisu potrzebne są: urządzenie z dostępem do internetu, aktualna przeglądarka internetowa (np. Chrome, Firefox, Safari, Edge) z włączoną obsługą JavaScript, a do newslettera i konta — aktywny adres e-mail. Aplikacja mobilna wymaga aktualnej wersji systemu iOS albo Android.',
        'Serwis wykorzystuje wyłącznie niezbędne pliki cookie i pamięć przeglądarki (np. sesja logowania, wybrany język) — szczegóły w informacji o plikach cookie.',
      ],
    },
    {
      heading: '§4. Zasady korzystania',
      paragraphs: [
        'Zakazane jest dostarczanie treści o charakterze bezprawnym, w tym naruszających dobra osobiste osób trzecich, oraz działania zakłócające pracę serwisu.',
        'W formularzu kontaktowym nie należy podawać danych o zdrowiu. Dokumenty medyczne przekazuje się placówce wyłącznie w aplikacji Eternal, po wyrażeniu zgody na udostępnienie.',
      ],
    },
    {
      heading: '§5. Zawarcie i rozwiązanie umowy',
      paragraphs: [
        'Umowa o korzystanie z treści strony i formularza kontaktowego zostaje zawarta z chwilą rozpoczęcia korzystania z nich i rozwiązana z chwilą jego zakończenia.',
        'Umowa o newsletter zostaje zawarta z chwilą potwierdzenia zapisu linkiem z wiadomości e-mail (podwójne potwierdzenie). Użytkownik może ją rozwiązać w każdej chwili, bez podawania przyczyny i bez kosztów, linkiem „wypisz się” w każdej wiadomości albo pisząc na {email}.',
        'Umowa o konto w aplikacji zostaje zawarta z chwilą założenia konta i może zostać rozwiązana w każdej chwili przez usunięcie konta w ustawieniach aplikacji. Dokumentację medyczną przechowuje placówka zgodnie z przepisami o prawach pacjenta.',
      ],
    },
    {
      heading: '§6. Reklamacje',
      paragraphs: [
        'Reklamacje dotyczące usług można składać na adres {email}, podając opis problemu i adres e-mail do odpowiedzi.',
        'Usługodawca rozpatruje reklamację w terminie 14 dni od jej otrzymania i odpowiada na adres e-mail podany w reklamacji.',
        'Konsument może skorzystać z pozasądowych sposobów rozpatrywania reklamacji i dochodzenia roszczeń, m.in. z pomocy powiatowego (miejskiego) rzecznika konsumentów; informacje są dostępne na stronie Urzędu Ochrony Konkurencji i Konsumentów.',
      ],
    },
    {
      heading: '§7. Dane osobowe',
      paragraphs: ['Zasady przetwarzania danych osobowych opisuje polityka prywatności dostępna na stronie {url}/strona/prywatnosc.'],
    },
    {
      heading: '§8. Postanowienia końcowe',
      paragraphs: [
        'Usługodawca może zmienić regulamin z ważnych przyczyn (zmiana przepisów, zmiana zakresu usług, względy bezpieczeństwa). O zmianie informuje na stronie, a użytkowników newslettera i kont — e-mailem, co najmniej 14 dni przed wejściem zmian w życie; użytkownik, który nie akceptuje zmian, może rozwiązać umowę.',
        'W sprawach nieuregulowanych stosuje się prawo polskie. Postanowienia regulaminu nie ograniczają praw konsumentów wynikających z bezwzględnie obowiązujących przepisów.',
        'Regulamin obowiązuje od {effective}.',
      ],
    },
  ],
};

const PRYWATNOSC: LegalDoc = {
  id: 'prywatnosc',
  version: 'prywatnosc/2026-11-1',
  effective: '2026-12-01',
  title: { pl: 'Polityka prywatności', en: 'Privacy policy (Polish)' },
  sections: [
    {
      heading: '1. Administrator danych',
      paragraphs: [
        'Administratorem danych osobowych przetwarzanych na stronie projektu (formularz kontaktowy, newsletter) jest {company}, {address}, e-mail: {email}. W sprawach ochrony danych: {dpo}.',
        'Dane medyczne w aplikacji Eternal (wyniki, dokumenty, notatki z wizyt) przetwarza placówka medyczna jako administrator; {company} przetwarza je w imieniu placówki na podstawie umowy powierzenia (art. 28 RODO). W sprawie tych danych należy kontaktować się z placówką.',
      ],
    },
    {
      heading: '2. Cele i podstawy prawne',
      paragraphs: [
        'Odpowiedź na zapytanie z formularza — art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes: komunikacja z osobą, która się do nas zwraca), a gdy zapytanie dotyczy oferty dla placówki — art. 6 ust. 1 lit. b RODO (działania przed zawarciem umowy).',
        'Newsletter — art. 6 ust. 1 lit. a RODO (zgoda) w związku z art. 398 ustawy Prawo komunikacji elektronicznej; dowód zgody (treść, wersja, data, skrót adresu IP) przechowujemy na podstawie art. 6 ust. 1 lit. c i f RODO.',
        'Bezpieczeństwo serwisu i dziennik zdarzeń — art. 6 ust. 1 lit. f RODO; ustalenie, dochodzenie i obrona roszczeń — art. 6 ust. 1 lit. f RODO; obowiązki księgowe i podatkowe wobec klientów — art. 6 ust. 1 lit. c RODO.',
      ],
    },
    {
      heading: '3. Zakres danych',
      paragraphs: [
        'Formularz: imię i nazwisko, adres e-mail, opcjonalnie telefon, nazwa placówki i rola, treść wiadomości. Newsletter: adres e-mail i dowód zgody. Adres IP zapisujemy wyłącznie jako skrót (hash), w celach bezpieczeństwa i dowodowych.',
        'Podanie danych jest dobrowolne, ale bez adresu e-mail nie odpowiemy na zapytanie ani nie wyślemy newslettera.',
      ],
    },
    {
      heading: '4. Okres przechowywania',
      paragraphs: [
        'Zapytania — do 12 miesięcy od ostatniej wiadomości, chyba że zostanie zawarta umowa (wtedy przez okres umowy i przedawnienia roszczeń).',
        'Newsletter — do wycofania zgody; dowód zgody i wypisania przechowujemy do upływu okresu przedawnienia ewentualnych roszczeń.',
      ],
    },
    {
      heading: '5. Odbiorcy danych',
      paragraphs: [
        'Dane mogą otrzymać podmioty przetwarzające je w naszym imieniu na podstawie umów powierzenia: dostawca serwera (hosting w Unii Europejskiej), dostawca wysyłki poczty e-mail, dostawca obsługi informatycznej. Nie sprzedajemy danych i nie przekazujemy ich w celach marketingowych innym podmiotom.',
        'Domyślnie nie przekazujemy danych poza Europejski Obszar Gospodarczy. Jeżeli dostawca przetwarzałby dane poza EOG, stosujemy mechanizmy z rozdziału V RODO (np. standardowe klauzule umowne) i informujemy o tym w tym dokumencie.',
      ],
    },
    {
      heading: '6. Twoje prawa',
      paragraphs: [
        'Przysługuje Ci prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia danych, sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie oraz wycofania zgody w dowolnym momencie (bez wpływu na zgodność z prawem przetwarzania przed wycofaniem).',
        'Przysługuje Ci prawo wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa).',
        'Nie podejmujemy decyzji opartych wyłącznie na zautomatyzowanym przetwarzaniu, w tym profilowaniu, które wywoływałyby skutki prawne.',
      ],
    },
    {
      heading: '7. Pliki cookie',
      paragraphs: ['Serwis używa wyłącznie niezbędnych plików cookie i pamięci przeglądarki — szczegóły w informacji o plikach cookie ({url}/strona/cookies). Nie stosujemy narzędzi analitycznych ani reklamowych.'],
    },
    {
      heading: '8. Zmiany',
      paragraphs: ['O zmianach polityki informujemy na stronie, a przy istotnych zmianach — także e-mailem. Polityka obowiązuje od {effective}.'],
    },
  ],
};

const COOKIES: LegalDoc = {
  id: 'cookies',
  version: 'cookies/2026-11-1',
  effective: '2026-12-01',
  title: { pl: 'Pliki cookie i pamięć przeglądarki', en: 'Cookies and browser storage (Polish)' },
  sections: [
    {
      heading: 'Co zapisujemy',
      paragraphs: [
        'Ciasteczko sesji (po zalogowaniu do aplikacji) — utrzymanie zalogowania i ochrona przed fałszowaniem żądań; usuwane po wylogowaniu albo wygaśnięciu sesji.',
        'Pamięć przeglądarki: wybrany język i ustawienia czytelności, a w aplikacji pacjenta — kopia offline tylko na wyraźne żądanie użytkownika.',
      ],
    },
    {
      heading: 'Podstawa',
      paragraphs: [
        'To zapisy niezbędne do świadczenia usługi, o którą prosi użytkownik — art. 399 ustawy Prawo komunikacji elektronicznej zwalnia je z obowiązku zgody. Nie używamy plików cookie analitycznych, reklamowych ani zewnętrznych skryptów śledzących, dlatego strona nie wyświetla banera zgody.',
        'Ustawienia plików cookie można zmienić w przeglądarce; zablokowanie ciasteczka sesji uniemożliwi zalogowanie.',
      ],
    },
  ],
};

export const LEGAL_DOCS: LegalDoc[] = [REGULAMIN, PRYWATNOSC, COOKIES];

export function renderLegal(doc: LegalDoc, co: SiteCompany): LegalDoc {
  const f = (s: string) =>
    fill(s, co)
      .replaceAll('{address}', co.address)
      .replaceAll('{nip}', co.nip)
      .replaceAll('{krs}', co.krs ? `, KRS ${co.krs}` : '')
      .replaceAll('{dpo}', co.dpoEmail)
      .replaceAll('{url}', co.url)
      .replaceAll('{effective}', doc.effective.split('-').reverse().join('.'));
  return { ...doc, sections: doc.sections.map((s) => ({ heading: s.heading, paragraphs: s.paragraphs.map(f) })) };
}

// --- instrukcja ----------------------------------------------------------------------------------------------------------

export interface GuideSection {
  id: string;
  title: Text;
  steps: { title: Text; text: Text; code?: string }[];
}

export const GUIDE: GuideSection[] = [
  {
    id: 'placowka',
    title: { pl: 'Dla placówki — start w pilotażu', en: 'For clinics — starting the pilot' },
    steps: [
      { title: { pl: 'Rozmowa i umowy', en: 'Conversation and agreements' }, text: { pl: 'Napisz przez formularz kontaktowy. Podpisujemy umowę na usługę i umowę powierzenia przetwarzania danych (RODO art. 28); placówka pozostaje administratorem dokumentacji.', en: 'Write via the contact form. We sign the service agreement and the data processing agreement (GDPR Art. 28); the clinic remains the controller of medical records.' } },
      { title: { pl: 'Profil placówki', en: 'Clinic profile' }, text: { pl: 'Administrator wybiera profil (POZ, specjalistyczna, longevity, estetyka…) — Eternal dodaje usługi, wymagane dokumenty i szablony; nic nie nadpisuje.', en: 'The administrator picks a profile (primary care, specialist, longevity, aesthetics…) — Eternal adds services, required documents and templates; nothing is overwritten.' } },
      { title: { pl: 'Personel i grafik', en: 'Staff and schedule' }, text: { pl: 'Zaproszenia dla lekarzy i rejestracji (logowanie dwuetapowe), grafik i usługi; opcjonalnie połączenie z ZnanyLekarz.', en: 'Invitations for doctors and reception (two-step sign-in), schedule and services; optionally the ZnanyLekarz connection.' } },
      { title: { pl: 'Pierwsi pacjenci', en: 'First patients' }, text: { pl: 'Rejestracja wysyła link SMS albo kod QR; pacjent wgrywa wyniki przed wizytą, lekarz widzi raport faktów. Mierniki pilotażu liczą czas dokumentacji przed i po.', en: 'Reception sends an SMS link or QR code; the patient uploads results before the visit and the doctor sees the facts report. Pilot metrics measure documentation time before and after.' } },
    ],
  },
  {
    id: 'pacjent',
    title: { pl: 'Dla pacjenta', en: 'For patients' },
    steps: [
      { title: { pl: 'Link od placówki', en: 'Link from the clinic' }, text: { pl: 'Otwórz link z SMS-a, przeczytaj, do czego służy strona, i wyraź zgodę na udostępnienie dokumentów na czas wizyty.', en: 'Open the SMS link, read what the page is for and agree to share documents for the visit.' } },
      { title: { pl: 'Dokumenty', en: 'Documents' }, text: { pl: 'Dodaj zdjęcie albo PDF wyniku i potwierdź odczytane wartości. Aplikacja niczego nie ocenia — o wynikach rozmawiasz z lekarzem.', en: 'Add a photo or PDF of the result and confirm the values read. The app assesses nothing — you discuss results with your doctor.' } },
      { title: { pl: 'Konto i telefon', en: 'Account and phone' }, text: { pl: 'Załóż konto, żeby mieć historię wyników, wizyty, przypomnienia i kartę „Po wizycie”. Dostęp placówki wycofasz jednym ruchem; widzisz, kto oglądał Twoje dane.', en: 'Create an account for result history, visits, reminders and the after-visit card. You can revoke the clinic’s access in one step and see who viewed your data.' } },
    ],
  },
  {
    id: 'serwer',
    title: { pl: 'Uruchomienie na serwerze (dla zespołu technicznego)', en: 'Running it on a server (for the technical team)' },
    steps: [
      { title: { pl: 'Serwer i domena', en: 'Server and domain' }, text: { pl: 'Serwer w UE (2 vCPU, 4 GB RAM), domena z rekordem A na adres serwera albo adres <ip>.sslip.io.', en: 'A server in the EU (2 vCPU, 4 GB RAM), a domain with an A record pointing to it or an <ip>.sslip.io address.' } },
      { title: { pl: 'Instalacja jednym poleceniem', en: 'One-command install' }, text: { pl: 'Instalator zakłada Dockera, sekrety, HTTPS (Caddy) i nocne kopie. Tryb „pokaz” — dane fikcyjne, „pilotaz” — pusta placówka.', en: 'The installer sets up Docker, secrets, HTTPS (Caddy) and nightly backups. “pokaz” mode — fictional data, “pilotaz” — an empty clinic.' }, code: 'tar xzf eternal-serwer-*.tar.gz && cd eternal\nsudo ./deploy/eternal.sh install --domain twoja-domena.pl --mode pilotaz' },
      { title: { pl: 'Dostawcy', en: 'Providers' }, text: { pl: 'Klucze SMS, e-mail, modelu językowego, mowy na tekst i OCR wpisujesz w .env; sprawdzenie: ./deploy/eternal.sh check --live.', en: 'SMS, e-mail, language model, speech-to-text and OCR keys go into .env; check with ./deploy/eternal.sh check --live.' } },
      { title: { pl: 'Dane strony', en: 'Site details' }, text: { pl: 'Dane firmy do regulaminu i polityki prywatności: SITE_COMPANY_NAME, SITE_COMPANY_ADDRESS, SITE_COMPANY_NIP, SITE_CONTACT_EMAIL, SITE_DPO_EMAIL w .env.', en: 'Company details for the terms and privacy policy: SITE_COMPANY_NAME, SITE_COMPANY_ADDRESS, SITE_COMPANY_NIP, SITE_CONTACT_EMAIL, SITE_DPO_EMAIL in .env.' } },
    ],
  },
];

export const CONTACT_TOPICS: { id: string; label: Text }[] = [
  { id: 'pilot', label: { pl: 'Pilotaż w mojej placówce', en: 'A pilot in my clinic' } },
  { id: 'demo', label: { pl: 'Pokaz aplikacji', en: 'App demo' } },
  { id: 'cennik', label: { pl: 'Cennik i oferta', en: 'Pricing and offer' } },
  { id: 'partner', label: { pl: 'Współpraca / integracja (API)', en: 'Partnership / integration (API)' } },
  { id: 'inwestor', label: { pl: 'Inwestycja', en: 'Investment' } },
  { id: 'inne', label: { pl: 'Inne', en: 'Other' } },
];
