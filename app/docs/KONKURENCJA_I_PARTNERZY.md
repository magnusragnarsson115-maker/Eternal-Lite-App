# Konkurencja i partnerzy — co przejęliśmy w rundzie 6 (bez certyfikacji wyrobu medycznego)

Punkt wyjścia: analiza rynku „Stan na 26 listopada 2026 r.” przekazana przez zespół. **Opisy konkurentów, ceny i liczby
(np. „140+ parametrów”) pochodzą z tej analizy i nie były niezależnie weryfikowane**, chyba że obok jest odnośnik.

Zasada wyboru: bierzemy to, co placówki i pacjenci cenią u konkurencji, **o ile nie wymaga oceny danych o zdrowiu**
(to byłby wyrób medyczny — MDR — i często system AI wysokiego ryzyka). Gdzie konkurent ocenia („wiek biologiczny”,
ryzyko, protokół), Eternal daje legalną alternatywę: dane i terminy dla lekarza, decyzja po stronie lekarza.

## Co dodaliśmy i od kogo to znamy

| U kogo (wg analizy) | Co tam jest | Co jest w Eternal po rundzie 6 | Granica |
|---|---|---|---|
| Jutro Longevity, Diagnostyka Longevity+ ([Forbes](https://www.forbes.pl/jerzy-starak-sobieslaw-zasada-diagnostyka-longevity-to-nie-jest-tylko-biznes/qbg82m0)), KCM Longevity, Klinika MOC | pakiety badań cyklicznych, konsultacje, panel biomarkerów | **Programy monitorowania**: szablony (profilaktyka roczna, longevity rozszerzony, tarczyca, metabolika, kontrola hormonalna mężczyzn, medycyna sportowa) → lekarz zatwierdza (PWZ) → terminy z dat wyników, lista zaległości, przypomnienia | bez „wieku biologicznego”, bez wskaźników ryzyka, bez doboru badań do pacjenta |
| Męska Klinika, Klinika TRT | kontrola hormonalna, badania kontrolne | szablon „Kontrola hormonalna mężczyzn” (testosteron, SHBG, estradiol, hematokryt, PSA, lipidogram, wątroba) i słownik badań hormonalnych | bez kwalifikacji do leczenia i dawek — decyduje lekarz |
| ALAB, Diagnostyka, Jutro (wyniki w aplikacji) | wyniki z jednego laboratorium | **Biomarkery z wielu laboratoriów**: każdy wynik z nazwą laboratorium i zakresem z jego dokumentu, filtr laboratorium, oznaczenie „różne laboratoria” | bez przeliczania jednostek i bez porównywania z normami |
| mojeIKP ([infor.pl](https://www.infor.pl/prawo/nowosci-prawne/5640929,skaner-lekow-historia-leczenia-aplikacja-mojeIKP.html)), Medicover, LUX MED | aplikacja pacjenta z historią i przypomnieniami | „Moje programy badań”, druk listy badań, przypomnienia bez danych o zdrowiu | e-recepta i e-skierowanie tylko przez P1 (certyfikacja CEZ) |
| KAMSOFT (API.MED, FHIR — wg analizy), Medfile, mMedica, drEryk | EDM z interfejsami | **API dla partnerów**: OAuth 2.0 client credentials, FHIR R4 jednej placówki, `Patient/$summary`, webhooki podpisane — Eternal jako warstwa integracji nad istniejącymi systemami | tylko odczyt; zapis do EDM — przez interfejs dostawcy EDM |
| ZnanyLekarz / Docplanner, Medidesk | rezerwacje | integracja Docplanner (od rundy 5) | — |
| Medplum (partner technologiczny) | otwarty serwer FHIR | **Medplum na tym samym serwerze**: `./deploy/eternal.sh install --fhir medplum`, sprawdzone na Medplum 5.2.18 (dane pokazowe, e2e) | — |
| Profile placówek docelowych (analiza: endokrynologia, kliniki metaboliczne, longevity 10/10, medycyna sportowa 9/10) | — | nowe profile: **Endokrynologia i choroby metaboliczne**, **Longevity i profilaktyka**, **Medycyna sportowa** (usługi, dokumenty, projekty programów, braki i zasady) | — |
| Poradnik Nabywcy AI (26.11.2026) | pytania kupującego AI | **Karta dla nabywcy AI** z danych instancji ([`NABYWCA_AI.md`](NABYWCA_AI.md)) | karta nie jest oceną zgodności |

## Czego świadomie nie robimy (i co w zamian)

| Funkcja konkurencji | Dlaczego nie | Legalna alternatywa w Eternal |
|---|---|---|
| „Wiek biologiczny”, wynik zdrowia, wskaźnik ryzyka | ocena danych o zdrowiu przez oprogramowanie = wyrób medyczny (MDR, reguła 11), zwykle także system AI wysokiego ryzyka | biomarkery w czasie z nazwą laboratorium; interpretacja w notatce lekarza |
| Indywidualny protokół / suplementacja dobierana przez aplikację | jak wyżej; dodatkowo odpowiedzialność za zalecenia | program badań i zalecenia ustala lekarz; aplikacja pilnuje terminów |
| Triaż objawów | wyrób medyczny | Infermedica (wyrób medyczny producenta) za bramką oceny zgodności placówki |
| Zamawianie badań w laboratorium jednym kliknięciem | wymaga umów i interfejsów laboratoriów | lista badań do wykonania (druk), wyniki wgrywa pacjent albo wprowadza placówka |
| Płatności i abonamenty | nie zaimplementowano | rozliczenia w systemie placówki |

## Gdzie wygrywamy (z analizy) i czym to pokazać

- **Agregacja biomarkerów z wielu laboratoriów** → karta „Biomarkery” i program badań (pokaz: Anna Kowalska, wyniki
  z „Laboratorium Eternal” i „Laboratorium Medyczne Warta” — dane fikcyjne).
- **Koordynacja niezależnych placówek i interoperacyjny profil pacjenta** → udostępnienia pacjenta, FHIR R4, API partnerów, Medplum.
- **Warstwa integracji nad istniejącymi systemami** → API + webhooki zamiast wymiany EDM.
