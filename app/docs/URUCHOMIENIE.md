# Jak uruchomić Eternal: co zrobić i w jakiej kolejności

Ten dokument zbiera całą drogę od paczki do pierwszej placówki: serwer, strona projektu, trzy aplikacje
(Pacjent, Placówka, Lekarz), sklepy z aplikacjami, dokumenty prawne i pilotaż. Szczegóły techniczne serwera są w
[`WDROZENIE_SERWER.md`](WDROZENIE_SERWER.md), wymagania prawne w [`COMPLIANCE.md`](COMPLIANCE.md).

Oznaczenie **ZAŁOŻENIE** to punkt, którego nie da się rozstrzygnąć w kodzie. Sprawdź go przed startem.

## 0. W skrócie: lista kontrolna

| # | Krok | Kto | Czas | Koszt |
|---|---|---|---|---|
| 1 | Serwer w UE i domena (rekord A) | technik | 30 min | VPS 2 vCPU / 4 GB — cena dostawcy |
| 2 | `./deploy/eternal.sh install` (tryb `pokaz` na prezentację, `pilotaz` na prawdziwe konta) | technik | 15 min | — |
| 3 | Dane firmy na stronie: `SITE_*` w `.env` | właściciel | 10 min | — |
| 4 | E-mail (SMTP): potwierdzenia, reset hasła, kontakt, newsletter | technik | 30 min | od 0 zł przy małym ruchu |
| 5 | Przegląd regulaminu, polityki prywatności i cookies przez prawnika | prawnik | 1–2 tyg. | **ZAŁOŻENIE**: wycena kancelarii |
| 6 | DPIA, rejestr czynności, umowy powierzenia z dostawcami | administrator danych + IOD | 2–4 tyg. | — |
| 7 | Kwalifikacja MDR i AI Act udokumentowana (aplikacja nie ocenia wyników) | regulatory | 1 tydz. | — |
| 8 | Dostawcy płatni: SMS, model językowy, mowa na tekst, OCR — wg potrzeb | technik | 1 dzień | wg zużycia (punkt 6) |
| 9 | Aplikacje w przeglądarce (PWA) — działają od razu, trzy osobne instalacje | — | 0 | 0 zł |
| 10 | Aplikacje w sklepach: konta deweloperskie, 3 wpisy, budowa w EAS | technik | 1–2 tyg. (recenzja) | Apple 99 USD/rok, Google 25 USD jednorazowo |
| 11 | Pilotaż: profil placówki, lekarze, grafik, kody QR wejść, plakat dla pacjentów | administrator placówki | 1 dzień | — |
| 12 | Sprawdzenie: `./deploy/eternal.sh check --live` i przejście ścieżek z punktu 9 | technik | 1 godz. | — |

Kroki 5–7 muszą być zrobione **przed pierwszymi prawdziwymi danymi pacjentów**. Tryb pokazowy służy wyłącznie do
danych fikcyjnych.

## 1. Co uruchamiasz

Jeden serwer, jedna baza i jedno konto użytkownika. Każda grupa ma jednak własną aplikację: osobną nazwę, ikonę, kolor
i menu. Dane są te same i zsynchronizowane na żywo, a dostęp ograniczają role i zgody pacjenta.

| Aplikacja | Dla kogo | Adres w przeglądarce (PWA) | Telefon (sklep) |
|---|---|---|---|
| **Strona projektu** | placówki, inwestorzy, partnerzy | `https://<domena>/strona` | — |
| **Eternal Pacjent** | pacjenci i opiekunowie | `https://<domena>/` | `pl.eternal.app` |
| **Eternal Placówka** | rejestracja, administratorzy, personel | `https://<domena>/panel?app=placowka`; wejście danej placówki: `https://<domena>/placowka/<klucz>` | `pl.eternal.placowka` |
| **Eternal Lekarz** | lekarze, także praktyka jednoosobowa | `https://<domena>/panel?app=lekarz`; wejście danego lekarza: `https://<domena>/lekarz/<imię-nazwisko>` | `pl.eternal.lekarz` |

- **Wejście danej placówki i danego lekarza.** Przy instalacji z takiego adresu aplikacja dostaje nazwę placówki albo
  lekarza (osobny manifest PWA). Linki i kody QR są w panelu: *Administracja → Aplikacje i wejścia*.
- **Logowanie do właściwej aplikacji.** Konto pacjenta nie wejdzie do aplikacji personelu, a konto personelu — do
  aplikacji pacjenta. Rejestracja bez roli lekarza nie wejdzie do Eternal Lekarz. Ekran podpowiada wtedy właściwą
  aplikację. Każda taka próba trafia do dziennika zdarzeń (`login-wrong-app`).
- **Telefon.** Personel loguje się zawsze dwuetapowo (kod TOTP). Drugi składnik włącza się raz, w przeglądarce
  (*Konto → Bezpieczeństwo*). Na telefonie obowiązuje PIN albo biometria, a po minucie w tle aplikacja się blokuje.

## 2. Serwer i domena

```bash
scp eternal-serwer-*.tar.gz root@ADRES_SERWERA:/opt/
ssh root@ADRES_SERWERA
cd /opt && tar xzf eternal-serwer-*.tar.gz && cd eternal
./deploy/eternal.sh install --domain eternal.twoja-firma.pl --mode pokaz --yes          # prezentacja
./deploy/eternal.sh install --domain pilot.twoja-placowka.pl --mode pilotaz \
  --clinic "Przychodnia Przykładowa" --admin-email admin@twoja-placowka.pl --admin-name "Imię Nazwisko" --yes
```

Wymagania, kopie zapasowe, aktualizacje i rozwiązywanie problemów opisuje [`WDROZENIE_SERWER.md`](WDROZENIE_SERWER.md).

## 3. Strona projektu: dane firmy

Uzupełnij w `/opt/eternal/.env`, potem `./deploy/eternal.sh restart`:

| Zmienna | Gdzie się pojawia |
|---|---|
| `SITE_COMPANY_NAME`, `SITE_COMPANY_ADDRESS`, `SITE_COMPANY_NIP`, `SITE_COMPANY_KRS` | stopka, regulamin, polityka prywatności (administrator danych) |
| `SITE_CONTACT_EMAIL`, `SITE_CONTACT_PHONE` | strona „Kontakt”; na `SITE_CONTACT_EMAIL` trafia powiadomienie o nowym zapytaniu (bez treści wiadomości) |
| `SITE_DPO_EMAIL` | polityka prywatności, jeśli inspektor ochrony danych jest wyznaczony |
| `SITE_SHOW_ECONOMICS` | `false` ukrywa „Ekonomię projektu” (model kosztów i kalkulator), np. na stronie dla pacjentów |
| `SITE_NEWSLETTER` | `false` wyłącza zapis na newsletter |
| `SITE_OPERATOR_ORG_ID` | organizacja, której administrator widzi zapytania i listę newslettera (domyślnie organizacja główna) |

Dopóki brakuje nazwy, adresu albo e-maila, strona pokazuje baner „wersja robocza”, a dokumenty — pola
`[uzupełnij …]`. Tak ma być: luka ma być widoczna, a nie ukryta.

Zapytania z formularza i lista newslettera są w panelu: *Administracja → Strona: zapytania i newsletter*. Eksport CSV
obejmuje wyłącznie potwierdzone adresy i link wypisu dla każdego z nich.

## 4. Dokumenty prawne i zgody

Strona zawiera **wzory** regulaminu, polityki prywatności i informacji o cookies (`/strona/regulamin`,
`/strona/prywatnosc`, `/strona/cookies`) oraz zestawienie zgód (`/strona/zgody`). Wzory są punktem wyjścia, a nie
gotowym dokumentem.

| Obowiązek | Podstawa | Stan w aplikacji | Co zrobić |
|---|---|---|---|
| Regulamin usługi elektronicznej | ustawa o świadczeniu usług drogą elektroniczną, art. 8 | wzór z wersją i datą obowiązywania | przegląd prawnika, data wejścia w życie |
| Obowiązek informacyjny | RODO art. 13 | polityka prywatności + krótka klauzula przy formularzu | przegląd prawnika, uzupełnienie odbiorców i okresów |
| Zgoda na newsletter (marketing e-mail) | Prawo komunikacji elektronicznej, art. 398; RODO art. 6 ust. 1 lit. a | osobne pole, niezaznaczone; podwójne potwierdzenie; zapisana treść i wersja zgody; wypis jednym kliknięciem | — |
| Pliki cookie | Prawo komunikacji elektronicznej, art. 399 | tylko niezbędne (ciasteczko sesji z ochroną CSRF; język i czytelność w pamięci przeglądarki), więc bez banera zgody | **dodanie analityki albo reklam wymaga banera zgody** przed ich włączeniem |
| Zgody w aplikacji pacjenta | RODO art. 7 i 9 | osobne, wersjonowane, wycofywane w aplikacji | treść zatwierdza administrator danych placówki |
| DPIA, rejestr czynności, umowy powierzenia | RODO art. 35, 30, 28 | — | przez `/dokument` (patrz [`COMPLIANCE.md`](COMPLIANCE.md)) |
| Kwalifikacja MDR / AI Act | MDR, AI Act | aplikacja nie ocenia wyników ani pomiarów | dokument kwalifikacji przez `/dokument` |

**ZAŁOŻENIE:** przyjęto, że administratorem danych ze strony (kontakt, newsletter) jest operator projektu, a danych
pacjentów — placówka, z operatorem jako podmiotem przetwarzającym. Inny układ ról wymaga zmiany wzorów.

## 5. E-mail i dostawcy

Bez SMTP e-maile trafiają tylko do kolejki wysyłek w panelu. Nie zadziała wtedy potwierdzenie newslettera,
powiadomienie o zapytaniu ani reset hasła. Minimum to `SMTP_URL` i `MAIL_FROM`. Pozostali dostawcy (SMS, model
językowy, mowa na tekst, OCR, wideo) są opisani w [`WDROZENIE_SERWER.md` §4](WDROZENIE_SERWER.md#4-podłączanie-dostawców).
Klucze trzymaj wyłącznie w `.env` na serwerze, z prawami 600.

## 6. Koszty działania

Liczby pochodzą z modelu kosztów na stronie (*Ekonomia projektu*, analiza W4). Obejmują wyłącznie koszty zewnętrzne,
bez zespołu.

| Etap | Placówki | Koszt zewnętrzny / mies. |
|---|---|---|
| DEMO | 1 (pokaz) | ok. 113 zł |
| MVP 2027 | 5 | ok. 4 003 zł |
| MLP 2028 | 30 | ok. 21 750 zł |
| FINAL | 150 | ok. 141 979 zł |

Do tego dochodzą sklepy z aplikacjami: Apple Developer Program 99 USD rocznie (jedno konto na trzy aplikacje) i Google
Play 25 USD jednorazowo. **ZAŁOŻENIE:** ceny z cenników producentów; sprawdź je przy zakładaniu kont. Kalkulator na
stronie pokazuje, od ilu placówek abonament pokrywa koszty zewnętrzne.

## 7. Aplikacje na telefon

### 7.1 Od razu: instalacja z przeglądarki (PWA)

Każdą z trzech aplikacji instaluje się osobno, z własną ikoną:

- Android, Chrome, Edge: przycisk „Zainstaluj aplikację” albo menu przeglądarki → „Zainstaluj”.
- iPhone i iPad (Safari): „Udostępnij” → „Do ekranu początkowego”.

### 7.2 Sklepy: trzy wpisy z jednego kodu

Aplikacja mobilna (`mobile/`) buduje się w trzech wariantach przez `APP_VARIANT` (`app.config.ts`). Każdy wariant ma
własną nazwę, identyfikator, schemat linków i menu. Eternal Lekarz pokazuje własną kolejkę dnia, wizyty i wiadomości.
Eternal Placówka pokazuje wizyty całej placówki, programy badań i wiadomości.

1. Konta: Apple Developer Program i Google Play Console (na firmę, z numerem D-U-N-S dla Apple).
2. `cd mobile && npx eas-cli@latest init` zapisuje identyfikator projektu w `app.json` (`extra.eas.projectId`).
3. W `mobile/eas.json` ustaw `EXPO_PUBLIC_API_URL` na `https://<domena>` w profilach `production*`.
4. Budowa i wysyłka:

   ```bash
   npx eas-cli build --profile production --platform all            # Eternal Pacjent
   npx eas-cli build --profile production-placowka --platform all   # Eternal Placówka
   npx eas-cli build --profile production-lekarz --platform all     # Eternal Lekarz
   npx eas-cli submit --profile production --platform all           # i analogicznie -placowka, -lekarz
   ```

5. Wpis w sklepie: adres polityki prywatności `https://<domena>/strona/prywatnosc`, formularz „Data safety” (Google)
   i „App Privacy” (Apple). Recenzent dostaje konto testowe na serwerze w trybie `pokaz`.
6. Adresy opublikowanych aplikacji wpisz w `.env`: `MOBILE_IOS_STORE_URL`, `MOBILE_ANDROID_STORE_URL` (Pacjent) oraz
   `MOBILE_*_STORE_URL_PLACOWKA` i `MOBILE_*_STORE_URL_LEKARZ`. Przyciski sklepów pojawią się wtedy na stronie i w
   panelu.

Aplikacje personelu nie muszą być publiczne. Możesz je udostępnić jako aplikację niepubliczną (Apple: Unlisted App
albo Custom App w Apple Business Manager; Google: prywatna aplikacja w Managed Google Play).

**ZAŁOŻENIE:** moduły natywne (HealthKit, Health Connect, aparat) są w każdym wariancie, bo pochodzą z jednego kodu.
Warianty personelu nie deklarują na Androidzie uprawnień do kroków i snu. Jeśli recenzja Apple zakwestionuje HealthKit
w aplikacji personelu, wyłącz ten moduł w wariancie i zbuduj go ponownie. Nie sprawdzono tego na recenzji.

## 8. Pilotaż w placówce

1. Serwer w trybie `pilotaz` (punkt 2). Administrator loguje się hasłem z instalatora i włącza drugi składnik.
2. *Administracja → Profil placówki*: nazwa, adres, telefon, profil (POZ, specjalistyka, estetyka…).
3. *Administracja → Użytkownicy*: lekarze z rolą `practitioner` i numerem PWZ, rejestracja z rolą `reception`.
4. Usługi i grafik lekarzy, wymagane dokumenty przed wizytą, programy badań (zatwierdza lekarz).
5. *Administracja → Aplikacje i wejścia*: wydrukuj kod QR **Eternal Pacjent** na plakat do poczekalni, zainstaluj
   **Eternal Placówka** z adresu placówki na komputerach rejestracji, wyślij każdemu lekarzowi jego link **Eternal
   Lekarz**.
6. Pierwsze zaproszenia SMS do pacjentów z rejestracji, pierwsza wizyta z kompletem materiałów.
7. Zatwierdzenie treści przez lekarza: objaśnienia badań (`approve-explanations`) i programy profilaktyczne
   (`approve-preventive`).

## 9. Sprawdzenie przed otwarciem

```bash
./deploy/eternal.sh check --live
```

Potem przejdź ręcznie te ścieżki:

- `/strona`: formularz kontaktowy dociera na `SITE_CONTACT_EMAIL`, a zapytanie jest widoczne w panelu.
- Zapis na newsletter: przychodzi e-mail z linkiem, po potwierdzeniu adres jest na liście, wypis działa.
- Trzy aplikacje zainstalowane z przeglądarki mają trzy osobne ikony i nazwy (także z adresu placówki i lekarza).
- Konto pacjenta w Eternal Placówka i konto rejestracji w Eternal Lekarz: komunikat „użyj innej aplikacji”.
- Zmiana w aplikacji lekarza (np. odpowiedź na wiadomość) jest od razu widoczna w panelu placówki i u pacjenta.
- *Administracja → Dziennik zdarzeń*: odczyty danych pacjenta z każdej aplikacji są zapisane.

Status gotowości pokazuje też panel: *Organizacja kliniki → Gotowość do pracy*.
