import { aiMode } from '../ai/gateway.js';
import { ocrConfigured } from '../ai/ocr.js';
import { sttMode } from '../ai/stt.js';
import { config } from '../config.js';
import { getDb } from '../db.js';
import { regulatoryAck } from '../integrations/infermedica.js';
import { nowIso } from '../lib/util.js';
import { listModules } from '../modules.js';
import { aiCards, type AiCard } from './systemStatus.js';

/**
 * Karta dla nabywcy AI — odpowiedzi Eternal na obszary „Poradnika Nabywcy AI w ochronie zdrowia” (premiera
 * 26.11.2026), z danymi z bieżącej konfiguracji instancji (dostawcy, regiony, rejestr wywołań, moduły).
 *
 * Zastrzeżenie: obszary przyjęto według publicznych omówień poradnika; pełnej treści PDF nie zweryfikowano.
 * Karta nie jest oceną zgodności ani deklaracją — to zestawienie faktów do rozmowy z działem zakupów placówki.
 */

export const AI_BUYER_CARD_VERSION = 'nabywca-ai/2026-11-1';

export type AreaStatus = 'spelnione' | 'do-uzgodnienia' | 'brak';

export interface BuyerArea {
  id: string;
  title: string;
  question: string;
  status: AreaStatus;
  answer: string[];
  evidence: { label: string; value: string }[];
  /** Co placówka musi zrobić albo uzgodnić sama. */
  clinicTodo: string[];
  supplementary?: boolean;
}

export interface BuyerCard {
  version: string;
  generatedAt: string;
  source: { title: string; authors: string; premiere: string; note: string; links: string[] };
  components: AiCard[];
  areas: BuyerArea[];
}

const EU_REGIONS = /^(eu-|europe|westeurope|northeurope|francecentral|germanywestcentral|swedencentral|polandcentral)/i;

function providerRows(): { label: string; value: string; eu: boolean }[] {
  const out: { label: string; value: string; eu: boolean }[] = [];
  const mode = aiMode();
  if (mode === 'model') {
    const bedrock = config.ai.provider === 'bedrock';
    out.push({
      label: 'Model językowy (szkic notatki, karta „Po wizycie”, porządkowanie dokumentów)',
      value: `${bedrock ? `Claude przez Amazon Bedrock, region ${config.ai.awsRegion}` : 'Claude — API Anthropic'}; model ${config.ai.modelNote}, szybki ${config.ai.modelFast}`,
      eu: bedrock ? EU_REGIONS.test(config.ai.awsRegion) : false,
    });
    if (config.ai.secondary) out.push({ label: 'Zapasowy model językowy', value: `${config.ai.secondary} (${config.ai.mistralModel})`, eu: true });
  } else out.push({ label: 'Model językowy', value: mode === 'demo' ? 'tryb pokazowy — reguły bez modelu, nic nie wychodzi poza serwer' : 'wyłączony', eu: true });
  const stt = sttMode();
  if (stt === 'service') {
    const p = config.stt.provider;
    const v =
      p === 'elevenlabs'
        ? `ElevenLabs ${config.stt.elevenlabs.model} (${new URL(config.stt.elevenlabs.baseUrl).host}${config.stt.elevenlabs.zeroRetention ? ', zerowa retencja' : ''})`
        : p === 'azure'
          ? `Azure Speech, region ${config.stt.azure.region}`
          : `OpenAI ${config.stt.openai.model} (${new URL(config.stt.openai.baseUrl).host})`;
    const eu = p === 'elevenlabs' ? /\.eu\./.test(config.stt.elevenlabs.baseUrl) : p === 'azure' ? EU_REGIONS.test(config.stt.azure.region) : /\/\/eu\./.test(config.stt.openai.baseUrl);
    out.push({ label: 'Mowa na tekst (Scribe)', value: v, eu });
  } else out.push({ label: 'Mowa na tekst (Scribe)', value: stt === 'demo' ? 'tryb pokazowy — przykładowa rozmowa' : 'wyłączona', eu: true });
  if (ocrConfigured()) {
    const p = config.ocr.provider;
    out.push({
      label: 'Odczyt skanów i zdjęć dokumentów',
      value: p === 'textract' ? `Amazon Textract, region ${config.ocr.textract.region}` : p === 'google' ? `Google Document AI, lokalizacja ${config.ocr.google.location}` : `Mistral OCR (${config.ocr.mistralModel})`,
      eu: p === 'textract' ? EU_REGIONS.test(config.ocr.textract.region) : p === 'google' ? config.ocr.google.location === 'eu' : true,
    });
  } else out.push({ label: 'Odczyt skanów i zdjęć dokumentów', value: 'warstwa tekstowa PDF na serwerze (bez zewnętrznego OCR)', eu: true });
  return out;
}

function callStats(orgId: string | undefined): { total: number; failed: number; models: string[]; prompts: string[] } {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const rows = getDb()
    .prepare(`SELECT outcome, model, prompt_version FROM ai_call WHERE ts >= ? ${orgId ? 'AND (org_id = ? OR org_id IS NULL)' : ''}`)
    .all(...(orgId ? [since, orgId] : [since])) as { outcome: string; model: string | null; prompt_version: string | null }[];
  return {
    total: rows.length,
    failed: rows.filter((r) => r.outcome !== 'ok' && r.outcome !== 'success').length,
    models: [...new Set(rows.map((r) => r.model).filter((x): x is string => !!x))],
    prompts: [...new Set(rows.map((r) => r.prompt_version).filter((x): x is string => !!x))],
  };
}

export function buildBuyerCard(orgId?: string): BuyerCard {
  const components = aiCards();
  const providers = providerRows();
  const allEu = providers.every((p) => p.eu);
  const stats = callStats(orgId);
  const mods = listModules(orgId);
  const on = (id: string) => mods.find((m) => m.id === id)?.active ?? false;
  const ack = regulatoryAck();
  const versions = components.filter((c) => c.promptVersion).map((c) => `${c.name}: ${c.promptVersion}`);

  const areas: BuyerArea[] = [
    {
      id: 'potrzeba',
      title: 'Potrzeba i cel zastosowania AI',
      question: 'Jaki problem placówki rozwiązuje AI i jak zmierzymy efekt?',
      status: on('metrics') ? 'spelnione' : 'do-uzgodnienia',
      answer: [
        'AI skraca dokumentację: szkic notatki z nagrania wizyty (Scribe), karta „Po wizycie” prostym językiem, odczyt wyników z dokumentów pacjenta.',
        'Pozostałe funkcje (raporty, programy badań, przypomnienia, API) działają bez AI — to reguły i zestawienia danych.',
        'Efekt mierzą „Mierniki pilotażu”: czas dokumentacji tygodniowo bez i z Eternal, kompletność materiałów przed wizytą, odsetek poprawionych zdań w szkicach.',
      ],
      evidence: [
        { label: 'Moduł „Mierniki pilotażu”', value: on('metrics') ? 'włączony' : 'wyłączony' },
        { label: 'Wywołania AI w ostatnich 30 dniach', value: String(stats.total) },
      ],
      clinicTodo: ['Ustalić punkt wyjścia (czas dokumentacji przed wdrożeniem) i próg sukcesu pilotażu.'],
    },
    {
      id: 'zgodnosc',
      title: 'Zgodność regulacyjna (MDR, oznakowanie CE, AI Act)',
      question: 'Czy rozwiązanie jest wyrobem medycznym albo systemem AI wysokiego ryzyka?',
      status: 'do-uzgodnienia',
      answer: [
        'Granica wyrobu medycznego (COMPLIANCE §1): aplikacja nie diagnozuje, nie ocenia wyników, nie wylicza ryzyka, nie dobiera badań ani dawek. Programy badań liczą wyłącznie terminy z dat.',
        'Szkic notatki i karta pacjenta są propozycją tekstu do zatwierdzenia przez lekarza — nie są decyzją kliniczną. Wstępna kwalifikacja: poza MDR i poza systemami wysokiego ryzyka AI Act (załącznik I/III); obowiązki przejrzystości z art. 50 realizują karty AI i oznaczenia szkicu.',
        `Silnik wywiadu objawowego (Infermedica, wyrób medyczny producenta) jest zablokowany do czasu oceny zgodności przez placówkę${ack ? ` — ocena potwierdzona: ${ack.reference}` : ' — brak potwierdzenia, funkcja wyłączona'}.`,
        'Eternal nie ma oznakowania CE i nie jest wyrobem medycznym — nie należy go używać do celów diagnostycznych.',
      ],
      evidence: [
        { label: 'Ocena zgodności dla wywiadu objawowego (Infermedica)', value: ack ? `potwierdzona (${ack.reference})` : 'brak — funkcja zablokowana' },
        { label: 'Oznakowanie CE', value: 'brak (nie jest wyrobem medycznym)' },
      ],
      clinicTodo: ['Formalna kwalifikacja MDR i AI Act w dokumentacji placówki (dokument przez /dokument: „Kwalifikacja MDR”).'],
    },
    {
      id: 'skutecznosc',
      title: 'Skuteczność i dowody (walidacja)',
      question: 'Jak sprawdzono jakość działania na danych podobnych do danych placówki?',
      status: 'brak',
      answer: [
        'Testy automatyczne obejmują reguły (granice, uprawnienia, brak oceny w tekstach), nie jakość modeli.',
        'Wybór dostawcy mowy na tekst (D48: 20 nagrań polskich wizyt) i odczytu dokumentów (D51: zestaw skanów polskich laboratoriów) wymaga testu na danych placówki — wyników jeszcze nie ma.',
        'Jakość szkiców mierzy odsetek zdań poprawionych przez lekarzy (miernik pilotażu) — raport miesięczny.',
      ],
      evidence: [
        { label: 'Test D48 (mowa na tekst)', value: 'do wykonania' },
        { label: 'Test D51 (odczyt dokumentów)', value: 'do wykonania' },
      ],
      clinicTodo: ['Udostępnić zanonimizowany zestaw testowy (za zgodą) albo przeprowadzić test w pilotażu z oceną lekarzy.'],
    },
    {
      id: 'praktyka',
      title: 'Wpasowanie w praktykę i integracja',
      question: 'Jak AI wchodzi w codzienną pracę i w istniejące systemy?',
      status: 'spelnione',
      answer: [
        'Jeden obieg: materiały od pacjenta → raport faktów → Scribe → zatwierdzona notatka → karta „Po wizycie”.',
        'Notatka kopiowana do systemu EDM placówki (sekcje) albo odczyt przez FHIR R4; API dla partnerów (OAuth 2.0, webhooki) i podsumowanie pacjenta Patient/$summary.',
        'Przy awarii dostawcy AI aplikacja przechodzi w tryb ograniczony (opisany zastępczy sposób pracy), dane nie giną.',
      ],
      evidence: [
        { label: 'Fasada FHIR R4', value: `${config.publicUrl}/fhir/R4` },
        { label: 'API dla partnerów', value: on('partner-api') ? 'włączone' : 'wyłączone' },
        { label: 'Scribe', value: on('scribe') ? 'włączony' : 'wyłączony' },
      ],
      clinicTodo: ['Wskazać system EDM i sposób przenoszenia notatki (kopiowanie sekcji, FHIR, interfejs dostawcy EDM).'],
    },
    {
      id: 'kompetencje',
      title: 'Przygotowanie personelu (kompetencje w zakresie AI)',
      question: 'Czy personel wie, co AI robi, czego nie robi i jak to nadzorować (AI Act art. 4)?',
      status: 'do-uzgodnienia',
      answer: [
        'Karty AI w aplikacji (dla pacjentów i personelu) opisują cel, ograniczenia, nadzór, dane i dostawcę każdego komponentu.',
        'Szkic jest zawsze oznaczony jako szkic; zatwierdzenie wymaga działania lekarza; poprawki są widoczne.',
      ],
      evidence: [{ label: 'Karty AI', value: `${components.length} komponentów, wersja kart w aplikacji („Jak działa AI”)` }],
      clinicTodo: ['Przeszkolić personel (min. 30 min) i odnotować szkolenie — obowiązek kompetencji w zakresie AI (AI Act art. 4) dotyczy placówki jako podmiotu stosującego.'],
    },
    {
      id: 'etyka',
      title: 'Etyka i ryzyko dyskryminacji',
      question: 'Czy AI może działać gorzej dla części pacjentów?',
      status: 'do-uzgodnienia',
      answer: [
        'AI nie ocenia pacjentów, nie nadaje pilności, nie kwalifikuje do leczenia — nie ma wyniku, który mógłby dyskryminować.',
        'Ryzyko praktyczne: gorsza transkrypcja mowy niewyraźnej, gwary, akcentu, osób starszych. Ograniczenie: lekarz widzi transkrypcję i nagranie obok szkicu i zatwierdza każdą notatkę.',
      ],
      evidence: [{ label: 'Nadzór człowieka', value: 'zatwierdzenie każdej notatki i karty przez lekarza' }],
      clinicTodo: ['W pilotażu porównać odsetek poprawek dla różnych grup pacjentów (np. wiek), bez danych wrażliwych ponad potrzebę.'],
    },
    {
      id: 'rodo',
      title: 'Ochrona danych osobowych (RODO)',
      question: 'Gdzie trafiają dane, kto je przetwarza i jak długo?',
      status: allEu ? 'spelnione' : 'do-uzgodnienia',
      answer: [
        'Nagranie wizyty tylko za zgodą pacjenta; nagrania usuwane po przetworzeniu zgodnie z ustawieniem placówki.',
        'Do modelu trafia transkrypcja bez danych identyfikujących w poleceniu; każde wywołanie jest w rejestrze (zadanie, dostawca, model, wersja polecenia, wynik — bez treści).',
        allEu ? 'Wszyscy skonfigurowani dostawcy przetwarzają dane w UE.' : 'Część dostawców nie ma potwierdzonego przetwarzania w UE — sprawdź listę poniżej przed wdrożeniem.',
        'Każdy odczyt danych pacjenta (także przez API partnerów) trafia do dziennika zdarzeń; pacjent widzi „Kto oglądał moje dane”.',
      ],
      evidence: providers.map((p) => ({ label: p.label, value: `${p.value}${p.eu ? ' · UE' : ' · poza UE lub niepotwierdzone'}` })),
      clinicTodo: ['DPIA i umowy powierzenia z dostawcami (dokument przez /dokument: „DPIA”).', 'Ustalić okres przechowywania nagrań.'],
    },
    {
      id: 'utrzymanie',
      title: 'Utrzymanie po wdrożeniu (SLA, aktualizacje modeli)',
      question: 'Kto odpowiada za działanie, aktualizacje i zmiany modeli?',
      status: 'do-uzgodnienia',
      answer: [
        'Wersje modeli i poleceń są jawne i zapisywane w rejestrze wywołań; zmiana modelu lub polecenia to nowa wersja widoczna w karcie AI.',
        `Przy odmowie lub błędzie modelu: ponowienie na modelu zapasowym (${config.ai.refusalFallback ? 'włączone' : 'wyłączone'})${config.ai.secondary ? ` i drugi dostawca (${config.ai.secondary})` : ''}; dzienny limit wywołań na placówkę: ${config.ai.dailyCallLimitPerOrg}.`,
        'Tryb ograniczony przy awarii (status składników na stronie statusu).',
      ],
      evidence: [
        { label: 'Wersje poleceń', value: versions.join('; ') || '—' },
        { label: 'Modele użyte w 30 dniach', value: stats.models.join(', ') || '—' },
        { label: 'Wywołania nieudane w 30 dniach', value: `${stats.failed} z ${stats.total}` },
      ],
      clinicTodo: ['Uzgodnić w umowie SLA (dostępność, czas reakcji), okno serwisowe i zasady zapowiadania zmian modeli.'],
    },
    {
      id: 'umowa',
      title: 'Zamówienie i umowa (własność danych, wyjście)',
      question: 'Czy dane i dokumentacja zostaną w placówce po zakończeniu umowy?',
      status: 'spelnione',
      answer: [
        'Dane w standardzie FHIR R4 (własny magazyn albo Medplum); eksport FHIR i CSV; kopia zapasowa na serwerze placówki.',
        'Brak uzależnienia od jednego dostawcy AI: modele i usługi mowy oraz odczytu są wymienne w konfiguracji.',
        'Koszt AI liczony na wizytę (ok. 0,3–0,5 zł za 15 minut według pliku 12.8) — do potwierdzenia cennikiem dostawców w umowie.',
      ],
      evidence: [{ label: 'Magazyn danych FHIR', value: config.fhir.backend }],
      clinicTodo: ['W umowie: własność danych, eksport przy wyjściu, lista podprzetwarzających, prawo audytu.'],
    },
    {
      id: 'bezpieczenstwo',
      title: 'Bezpieczeństwo informacji (uzupełnienie Eternal)',
      question: 'Jak chronione są dane i dostęp?',
      status: 'spelnione',
      supplementary: true,
      answer: [
        'Logowanie dwuetapowe personelu, role, dziennik zdarzeń z łańcuchem skrótów, szyfrowane połączenia (HTTPS), kopie zapasowe.',
        'Klucze dostawców AI tylko w zmiennych środowiska serwera; tokeny API partnerów przechowywane jako skróty, webhooki podpisane, adresy prywatne zablokowane.',
      ],
      evidence: [{ label: 'Tryb instancji', value: config.demoMode ? 'pokazowa (dane fikcyjne)' : 'produkcyjna' }],
      clinicTodo: ['Uwzględnić Eternal w polityce bezpieczeństwa i w rejestrze systemów placówki (KSC/NIS2, jeśli dotyczy).'],
    },
  ];

  return {
    version: AI_BUYER_CARD_VERSION,
    generatedAt: nowIso(),
    source: {
      title: 'Poradnik Nabywcy AI w ochronie zdrowia',
      authors: 'Koalicja AI w Zdrowiu i Polska Federacja Szpitali, z udziałem m.in. przedstawicieli Ministerstwa Zdrowia, Rzecznika Praw Pacjenta, Centrum e-Zdrowia i Agencji Badań Medycznych (według omówień); wzorowany na NHS AI Buying Guide, uzupełniony o AI Act',
      premiere: '2026-11-26',
      note: 'Obszary przyjęto według publicznych omówień poradnika; pełnej treści PDF nie zweryfikowano — przed użyciem w postępowaniu zakupowym porównaj z wersją oficjalną. Obszar „Bezpieczeństwo informacji” to uzupełnienie Eternal.',
      links: [
        'https://alertmedyczny.pl/jak-bezpiecznie-kupowac-sztuczna-inteligencje-do-szpitala-26-listopada-premiera-poradnika-nabywcy-ai/',
        'https://blog.osoz.pl/poradnik-nabywcy-ai-jak-nie-przejechac-sie-na-wdrozeniu-ai',
        'https://aiwzdrowiu.pl/en/ruszaja-konsultacje-pierwszego-w-polsce-poradnika-nabywcy-ai-dla-ochrony-zdrowia/',
        'https://pracodawcydlazdrowia.pl/powstaje-poradnik-nabywcy-ai-w-ochronie-zdrowia/',
      ],
    },
    components,
    areas,
  };
}
