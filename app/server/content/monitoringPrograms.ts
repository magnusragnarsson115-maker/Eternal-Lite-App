import { createHash } from 'node:crypto';

/**
 * Programy monitorowania (cykliczne badania i wizyty kontrolne) dla placówek, których pacjenci regularnie powtarzają
 * badania: endokrynologia, choroby metaboliczne, longevity i profilaktyka, medycyna sportowa.
 *
 * Granica (COMPLIANCE §1): program to plan administracyjny — JAKIE badania i CO ILE miesięcy ustalił lekarz placówki.
 * Aplikacja liczy terminy z dat wyników (z dowolnego laboratorium, po kodzie LOINC) i przypomina. Nie ocenia wartości,
 * nie dobiera badań do pacjenta, nie proponuje leczenia. Szablony poniżej są PROJEKTAMI: placówka kopiuje szablon,
 * lekarz poprawia listę i odstępy, a potem zatwierdza program imieniem, nazwiskiem i numerem PWZ (zatwierdzenie
 * jest związane ze skrótem treści — zmiana listy wymaga ponownego zatwierdzenia).
 */

export interface ProgramTest {
  key: string;
  name: string;
  /** Kody LOINC, z których każdy „zalicza” badanie (np. lipidogram — dowolna z frakcji). */
  loinc: string[];
  intervalMonths: number;
}

export interface ProgramTemplate {
  id: string;
  version: string;
  name: string;
  forWhom: string;
  /** Wizyta kontrolna co N miesięcy (puste — bez kontroli w programie). */
  consultMonths?: number;
  tests: ProgramTest[];
  note: string;
}

// grupy kodów ze słownika badań (server/labs/dictionary.ts)
const L = {
  morfologia: ['6690-2', '718-7', '777-3'],
  glukoza: ['2345-7'],
  hba1c: ['4548-4'],
  insulina: ['20448-7'],
  lipidogram: ['2093-3', '2085-9', '13457-7', '2571-8', '43396-1'],
  apob: ['1884-6'],
  lpa: ['10835-7'],
  nerki: ['2160-0', '98979-8'],
  watroba: ['1742-6', '1920-8', '2324-2'],
  kwasMoczowy: ['3084-1'],
  tsh: ['3016-3'],
  ft4: ['3024-7'],
  ft3: ['3051-0'],
  atpo: ['8099-4'],
  witD: ['62292-8'],
  b12: ['2132-9'],
  ferrytyna: ['2276-4'],
  zelazo: ['2498-4'],
  ck: ['2157-6'],
  magnez: ['19123-9'],
  hscrp: ['30522-7', '1988-5'],
  homocysteina: ['13965-9'],
  testosteron: ['2986-8'],
  shbg: ['13967-5'],
  estradiol: ['2243-4'],
  hematokryt: ['4544-3', '718-7'],
  psa: ['2857-1'],
  dheas: ['2191-5'],
  kortyzol: ['2143-6'],
};

const t = (key: keyof typeof L, name: string, intervalMonths: number): ProgramTest => ({ key, name, loinc: L[key], intervalMonths });

export const PROGRAM_TEMPLATES: ProgramTemplate[] = [
  {
    id: 'profilaktyka-roczna',
    version: 'program-profilaktyka/2026-11-1',
    name: 'Profilaktyka dorosłych — panel roczny',
    forWhom: 'Placówki profilaktyki i longevity, pakiety abonamentowe, medycyna pracy na życzenie pacjenta.',
    consultMonths: 12,
    tests: [
      t('morfologia', 'Morfologia krwi', 12),
      t('glukoza', 'Glukoza', 12),
      t('lipidogram', 'Lipidogram', 12),
      t('nerki', 'Kreatynina / eGFR', 12),
      t('watroba', 'Próby wątrobowe (ALT, AST, GGTP)', 12),
      t('tsh', 'TSH', 12),
      t('witD', 'Witamina D (25-OH)', 12),
    ],
    note: 'Projekt listy — lekarz placówki dostosowuje badania i odstępy przed zatwierdzeniem.',
  },
  {
    id: 'tarczyca',
    version: 'program-tarczyca/2026-11-1',
    name: 'Monitorowanie tarczycy',
    forWhom: 'Poradnie endokrynologiczne: pacjenci w obserwacji lub leczeniu chorób tarczycy.',
    consultMonths: 6,
    tests: [t('tsh', 'TSH', 6), t('ft4', 'FT4', 6), t('ft3', 'FT3', 12), t('atpo', 'Przeciwciała anty-TPO', 24)],
    note: 'Projekt listy — odstępy ustala lekarz prowadzący; aplikacja nie dobiera badań do pacjenta.',
  },
  {
    id: 'metabolika',
    version: 'program-metabolika/2026-11-1',
    name: 'Monitorowanie metaboliczne',
    forWhom: 'Kliniki metaboliczne i diabetologiczne, leczenie otyłości, dietetyka kliniczna.',
    consultMonths: 3,
    tests: [
      t('glukoza', 'Glukoza', 3),
      t('hba1c', 'HbA1c', 3),
      t('insulina', 'Insulina', 6),
      t('lipidogram', 'Lipidogram', 6),
      t('nerki', 'Kreatynina / eGFR', 12),
      t('watroba', 'Próby wątrobowe (ALT, AST, GGTP)', 6),
      t('kwasMoczowy', 'Kwas moczowy', 12),
    ],
    note: 'Projekt listy — lekarz placówki dostosowuje badania i odstępy przed zatwierdzeniem.',
  },
  {
    id: 'hormony-mezczyzny',
    version: 'program-hormony-m/2026-11-1',
    name: 'Kontrola hormonalna mężczyzn',
    forWhom: 'Poradnie andrologiczne i endokrynologiczne prowadzące diagnostykę i leczenie zaburzeń hormonalnych u mężczyzn.',
    consultMonths: 3,
    tests: [
      t('testosteron', 'Testosteron całkowity', 3),
      t('shbg', 'SHBG', 6),
      t('estradiol', 'Estradiol', 6),
      t('hematokryt', 'Hematokryt / hemoglobina', 3),
      t('psa', 'PSA całkowity', 12),
      t('lipidogram', 'Lipidogram', 6),
      t('watroba', 'Próby wątrobowe (ALT, AST, GGTP)', 6),
    ],
    note: 'Projekt listy badań kontrolnych — kwalifikację do leczenia i jego prowadzenie ustala wyłącznie lekarz; aplikacja nie dobiera leczenia ani dawek.',
  },
  {
    id: 'sport',
    version: 'program-sport/2026-11-1',
    name: 'Medycyna sportowa — panel okresowy',
    forWhom: 'Kliniki medycyny sportowej, kluby i trenerzy medyczni (za zgodą zawodnika).',
    consultMonths: 6,
    tests: [
      t('morfologia', 'Morfologia krwi', 6),
      t('ferrytyna', 'Ferrytyna', 6),
      t('zelazo', 'Żelazo', 6),
      t('witD', 'Witamina D (25-OH)', 6),
      t('ck', 'Kinaza kreatynowa (CK)', 6),
      t('magnez', 'Magnez', 6),
      t('tsh', 'TSH', 12),
    ],
    note: 'Projekt listy — lekarz placówki dostosowuje badania i odstępy przed zatwierdzeniem.',
  },
  {
    id: 'longevity-rozszerzony',
    version: 'program-longevity/2026-11-1',
    name: 'Longevity — panel rozszerzony',
    forWhom: 'Kliniki longevity i programy profilaktyczne z cyklicznymi badaniami i konsultacjami.',
    consultMonths: 6,
    tests: [
      t('morfologia', 'Morfologia krwi', 6),
      t('glukoza', 'Glukoza', 6),
      t('hba1c', 'HbA1c', 12),
      t('insulina', 'Insulina', 12),
      t('lipidogram', 'Lipidogram', 6),
      t('apob', 'Apolipoproteina B', 12),
      t('lpa', 'Lipoproteina (a)', 60),
      t('hscrp', 'hs-CRP', 12),
      t('homocysteina', 'Homocysteina', 12),
      t('nerki', 'Kreatynina / eGFR', 12),
      t('watroba', 'Próby wątrobowe (ALT, AST, GGTP)', 12),
      t('kwasMoczowy', 'Kwas moczowy', 12),
      t('tsh', 'TSH', 12),
      t('ft4', 'FT4', 12),
      t('witD', 'Witamina D (25-OH)', 6),
      t('b12', 'Witamina B12', 12),
      t('ferrytyna', 'Ferrytyna', 12),
      t('dheas', 'DHEA-S', 12),
    ],
    note: 'Projekt listy — lekarz placówki dostosowuje badania i odstępy przed zatwierdzeniem. Aplikacja nie wylicza „wieku biologicznego” ani ryzyka.',
  },
];

export function programTemplate(id: string): ProgramTemplate | undefined {
  return PROGRAM_TEMPLATES.find((p) => p.id === id);
}

/** Skrót treści programu (lista badań, odstępy, kontrola) — zatwierdzenie lekarza dotyczy dokładnie tej treści. */
export function programHash(p: { name: string; consultMonths?: number | null; tests: ProgramTest[] }): string {
  const body = JSON.stringify({ n: p.name.trim(), c: p.consultMonths ?? null, t: p.tests.map((x) => [x.name.trim(), [...x.loinc].sort(), x.intervalMonths]) });
  return createHash('sha256').update(body).digest('hex').slice(0, 16);
}
