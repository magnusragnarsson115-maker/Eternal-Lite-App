# Jak zobaczyć Eternal i pokazać go inwestorom

Wszystkie dane w trybie pokazowym są **fikcyjne** (baner „DANE FIKCYJNE”). Funkcje AI, SMS i wideo działają
w trybie demonstracyjnym — patrz [`BRAKI_I_WDROZENIE.md`](BRAKI_I_WDROZENIE.md).

## 1. Najszybciej — wideo i zrzuty (bez instalowania)

- **Wideo 90 s** z pełnym obiegiem: [`demo/eternal-pilotaz-pokaz.mp4`](demo/eternal-pilotaz-pokaz.mp4)
  (rejestracja → pacjentka pod linkiem → raport faktów → Scribe → karta „Po wizycie” → „kto oglądał”).
- **Zrzuty ekranu**: [`screenshots/`](screenshots/) — spis w [`MODULES.md`](MODULES.md#zrzuty-ekranu-dane-fikcyjne).

## 1a. Podgląd w przeglądarce bez serwera (link, także na telefonie)

Klikalna aplikacja pacjenta i panel placówki na danych fikcyjnych, z kontami pokazowymi (pacjentka Anna, Maria,
lekarze, rejestracja, administrator). Odpowiedzi API są nagrane z instancji pokazowej, więc podgląd działa jako
zwykła strona — **tylko do odczytu**: zapis kończy się komunikatem „zmiany nie są zapisywane”, pliki PDF i CSV
otwierają się w oknie na stronie, wideo nie działa. Przykładową rozmowę Scribe odtwarza synteza mowy przeglądarki (przycisk „Odtwórz rozmowę” albo kliknięcie zdania). Czas w podglądzie płynie od chwili nagrania.

**Cztery osobne podglądy** z tego samego pakietu: Strona projektu, Eternal Pacjent, Eternal Placówka i Eternal Lekarz.
Plik `index.html` każdego z nich ustawia `window.ETERNAL_PREVIEW = { app: 'strona' | 'pacjent' | 'placowka' | 'lekarz', links }`
przed skryptem (`web/src/preview/single.ts`): podgląd startuje od ekranu i konta tej aplikacji, przewodnik pokazuje tylko
jej kroki i moduły, `preview-data.json` zawiera tylko jej konta, a linki „Otwórz” do innej aplikacji otwierają jej osobny
podgląd (`links`). Bez tego ustawienia podgląd pokazuje wszystkie aplikacje naraz.

**Przewodnik** (przycisk w prawym dolnym rogu, otwiera się sam przy pierwszym wejściu) opisuje aplikację i prowadzi
po najważniejszych ekranach: kolejka lekarza, Medical Snapshot z pochodzeniem wyników, oś czasu i „Co się zmieniło”,
Scribe z transkrypcją i notatką w 11 sekcjach, „Moje zdrowie” z avatarem 3D, wywiad czatowy, Eternal ID, integracje
przez API. „Pokaż” przełącza konto pokazowe i otwiera ekran bez logowania. Zakładka **„Wszystkie moduły”** w przewodniku
wymienia każdy moduł aplikacji (moduły z rejestru, profile placówek, administracja) z krótkim opisem i przyciskami „Otwórz”,
„Panel” albo „Pacjent”, które otwierają ekran modułu na właściwym koncie pokazowym. Karty pacjenta, „Moje zdrowie” i
administracja przyjmują `?tab=` (np. `/panel/pacjenci/<id>?tab=timeline`, `/panel/admin?tab=integrations`).

**Runda 6** (podobieństwa do konkurencji i partnerów, bez funkcji wymagających certyfikacji — [`KONKURENCJA_I_PARTNERZY.md`](KONKURENCJA_I_PARTNERZY.md)):
karta Anny Kowalskiej → zakładki **„Program”** (program „Profilaktyka dorosłych” zatwierdzony przez lekarkę, terminy z dat
wyników) i **„Biomarkery”** (wyniki z dwóch fikcyjnych laboratoriów z zakresami z ich dokumentów); menu **„Programy
badań”** (lista zaległości dla rejestracji, projekty programów do zatwierdzenia); u pacjentki **„Moje programy badań”**;
administracja → **„API dla partnerów”** (OAuth 2.0, FHIR R4, webhooki — [`API_PARTNEROW.md`](API_PARTNEROW.md)) i **„Karta
dla nabywcy AI”** ([`NABYWCA_AI.md`](NABYWCA_AI.md)). Medplum jako magazyn danych: `./deploy/eternal.sh install --fhir medplum`.

**Profile placówek** ([`PROFILE_PLACOWEK.md`](PROFILE_PLACOWEK.md)): Centrum Medyczne Eternal działa w profilu POZ, a druga,
fikcyjna placówka — Klinika Medycyny Estetycznej Aurora — w profilu „Medycyna estetyczna”. Konta: lekarka
`joanna.malinowska@eternal.local` (panel), pacjentka `karolina@eternal.local`; hasło i sekret TOTP jak dla pozostałych kont.

Ekran **„Moduły i funkcje”** (link na ekranie logowania i w menu, tylko w trybie demo) pokazuje wszystkie 42 moduły
produktowe rejestru i 648 funkcji: co działa i gdzie to otworzyć, co jest w kolejce, czego sam kod nie zrobi i dlaczego.
Dane pochodzą z [`FUNKCJE_648.md`](FUNKCJE_648.md) — po zmianie klasyfikacji: `npm run feature-map`.

Odtworzenie po zmianach w aplikacji (instancja pokazowa uruchomiona jak w punkcie 2):

```bash
npm run preview:record -- http://localhost:3000   # nagranie → dist/preview-data.json (tylko DEMO_MODE)
npm run build:preview                             # strona → dist/preview (preview.html + assets + nagranie)
```

## 2. Na własnym komputerze (ok. 10 minut)

Wymagania: Node.js 22.13 lub nowszy.

```bash
git clone <adres repozytorium> && cd Eternal-Lite-App/app
npm install
npm run seed:demo        # dane fikcyjne
npm run build && npm start
```

Otwórz **http://localhost:3000** (pacjent) i **http://localhost:3000/panel** (klinika). Na ekranie logowania w trybie
demo są przyciski **„Lekarz (interna)”, „Rejestracja”, „Administrator”, „Pacjentka Anna Kowalska”** — jedno kliknięcie;
na ekranie drugiego składnika przycisk **„Wpisz kod”** (bez aplikacji uwierzytelniającej).

Polecenie `npm run cli -- check` pokazuje, co działa naprawdę, a co w trybie demo.

## 3. Instancja pokazowa w internecie (link dla inwestorów)

Najprościej: mały serwer w UE (2 vCPU, 4 GB RAM) i domena (rekord A na adres serwera) — albo bez domeny
(adres `<ip>.sslip.io`). Pełna instrukcja: [`WDROZENIE_SERWER.md`](WDROZENIE_SERWER.md).

```bash
scp eternal-serwer-*.tar.gz root@ADRES_SERWERA:/opt/        # paczka: npm run package:server
ssh root@ADRES_SERWERA 'cd /opt && tar xzf eternal-serwer-*.tar.gz && cd eternal && ./deploy/eternal.sh install --domain demo.twoja-domena.pl --mode pokaz --yes'
```

- Instalator zakłada Dockera, tworzy `.env` z sekretami, uruchamia aplikację za Caddy (certyfikat HTTPS automatycznie)
  i ustawia codzienną kopię; dane fikcyjne powstają przy pierwszym starcie.
- Reset danych po pokazie: `./deploy/eternal.sh reset-demo` (certyfikaty zostają).
- Link przekazuj tylko zaproszonym osobom i wyłącz instancję po pokazach. Nigdy nie wpisuj tam prawdziwych danych.
- Model językowy i mowę na tekst można podłączyć także w pokazie (klucze w `.env`, potem `./deploy/eternal.sh restart`).

## 4. Aplikacja mobilna na telefonie

| Sposób | Dla kogo | Co działa |
|---|---|---|
| **Android — plik APK z EAS** (`npx eas-cli@latest build --profile preview --platform android`, bezpłatne konto Expo) | pokaz na telefonach z Androidem; link do pobrania albo kod QR | wszystko, w tym biometria i PIN |
| **iPhone — TestFlight** | wymaga konta Apple Developer (99 USD/rok) | wszystko |
| **Expo Go** (`cd mobile && npx expo start`, zeskanuj kod QR) | szybki podgląd w sieci lokalnej | ekrany i dane; push i część zabezpieczeń wymagają buildu |

Adres serwera ustawiasz w `mobile/eas.json` (`EXPO_PUBLIC_API_URL`) albo przy starcie: `EXPO_PUBLIC_API_URL=https://demo.twoja-domena.pl npx expo start`.

Trzy aplikacje z jednego kodu: `APP_VARIANT=clinic npx expo start` (Eternal Placówka), `APP_VARIANT=doctor npx expo start`
(Eternal Lekarz); build: profile `preview-placowka`, `preview-lekarz` w `eas.json`. W przeglądarce: `/` (Pacjent),
`/panel?app=placowka`, `/panel?app=lekarz` albo wejścia z *Administracja → Aplikacje i wejścia*. Strona projektu:
`/strona`. Całość uruchomienia: [`URUCHOMIENIE.md`](URUCHOMIENIE.md).

## 5. Scenariusz pokazu (10 minut)

| Min | Kto | Co pokazać | Co powiedzieć |
|---|---|---|---|
| 0–1 | — | wideo 90 s albo pulpit | Problem: lekarz dostaje materiały w ostatniej chwili, dokumentacja zabiera czas wizyty |
| 1–3 | Rejestracja | *Skrzynka materiałów* → „Zaproś” → kod QR | Komplet materiałów przed wizytą, bez instalowania aplikacji przez pacjenta |
| 3–5 | Pacjentka (telefon) | link → zgoda → PDF wyniku → „Potwierdź wszystkie pewne” → „Gotowe” | Polski parser wyników, każda wartość z wierszem źródłowym; zgoda na czas |
| 5–6 | Lekarz | *Raport faktów* | Wszystko na jednej stronie, ze źródłem; aplikacja niczego nie ocenia (granica wyrobu medycznego) |
| 6–8 | Lekarz | *Scribe i karta* → nagranie → szkic → zatwierdzenie → karta | Przewaga: Scribe w jednym obiegu z materiałami, raportem i kartą dla pacjenta |
| 8–9 | Pacjentka | karta „Po wizycie”, „Kto oglądał moje dane”, numery pomocowe | Zaufanie: pacjent widzi każdy odczyt i wycofuje dostęp jednym ruchem |
| 9–10 | Administrator | *Mierniki pilotażu*, *Gotowość do pracy* | Mierzalny czas dokumentacji przed i po; co dzieli nas od produkcji |

**Uczciwie wobec inwestorów:** dane są fikcyjne; szkic Scribe i transkrypcja w pokazie działają na regułach
i przykładowej rozmowie — prawdziwy model i transkrypcja po podłączeniu dostawców i testach D48/D51.
Aplikacja nie diagnozuje i nie ocenia wyników — nie obiecuj tego na pokazie.

## 6. Liczby z pliku 12.8 do rozmowy

- Koszt Scribe: ok. 0,3–0,5 zł za 15-minutową wizytę (mowa + model, A3/A8).
- Odczyt dokumentu: ok. 0,016 zł za stronę; SMS: ok. 0,17 zł netto.
- Konkurencja w notatkach AI (A5): Noa Notes (ZnanyLekarz), Medfile, Cora AI, PulsNote, Nabla, Tandem, Heidi —
  przewaga Eternal to obieg materiały → raport → Scribe → karta pacjenta, nie sam notatnik.
- Mierniki pilotażu: czas dokumentacji w tygodniu bez i z Eternal, kompletność materiałów, odsetek poprawionych zdań.
