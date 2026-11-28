# API dla partnerów (moduł D15)

Systemy partnerów placówki — EDM, laboratorium, CRM, aplikacja partnera, hurtownia danych placówki — czytają dane
**jednej placówki** przez HL7 FHIR R4 z tokenem OAuth 2.0 i dostają webhooki o zmianach. Klienta API tworzy
administrator placówki w **Administracja → API dla partnerów**.

| Co | Jak |
|---|---|
| Uwierzytelnienie | OAuth 2.0 *client credentials* (RFC 6749 §4.4), `client_secret_basic` albo `client_secret_post`; token ważny 60 min |
| Zakresy | w stylu SMART Backend Services: `system/<Typ>.read` — **tylko odczyt**, tylko wskazane typy |
| Dane | wyłącznie zasoby placówki klienta; **bez sejfu pacjenta** (dokumenty i wyniki, które pacjent trzyma u siebie) |
| Dziennik | każdy odczyt w dzienniku zdarzeń jako „API: nazwa klienta”; pacjent widzi go w „Kto oglądał moje dane” |
| Webhooki | tylko rodzaj zdarzenia i odnośniki (bez danych o zdrowiu), podpis HMAC-SHA256, tylko HTTPS, adresy prywatne zablokowane |
| Odkrywanie | `GET /.well-known/smart-configuration`, `GET /fhir/R4/metadata` (CapabilityStatement z adresem tokenu) |

Uczciwie: SMART Backend Services zaleca uwierzytelnienie kluczem asymetrycznym (`private_key_jwt`). Eternal obsługuje
dziś sekret klienta (`client-confidential-symmetric`); `private_key_jwt` i zapis przez API są w kolejce.

## Zanim utworzysz klienta

1. **Podstawa prawna.** Umowa powierzenia przetwarzania (RODO art. 28), gdy partner przetwarza dane w imieniu placówki,
   albo inna podstawa przekazania danych. Formularz wymaga potwierdzenia i celu przetwarzania — trafiają do dziennika.
2. **Najwęższy zakres.** System rezerwacji nie potrzebuje wyników badań; laboratorium — wizyt.
3. **Sekret przekaż bezpiecznie** (pokazywany raz; w bazie tylko skrót SHA-256). Nowy sekret unieważnia stary i tokeny.

## Token

```bash
curl -s -u "$CLIENT_ID:$CLIENT_SECRET" -d grant_type=client_credentials https://twoja-placowka.pl/oauth2/token
# {"access_token":"etp_…","token_type":"Bearer","expires_in":3600,"scope":"system/Patient.read system/Appointment.read"}
```

Węższy zakres w pojedynczym tokenie: `-d scope="system/Patient.read"`. Błędy według RFC 6749: `invalid_client` (401),
`invalid_scope`, `unsupported_grant_type` (400); limit prób na adres IP.

## Odczyt FHIR R4

```bash
curl -s -H "Authorization: Bearer $TOKEN" "https://twoja-placowka.pl/fhir/R4/Appointment?date=ge2026-12-01"
curl -s -H "Authorization: Bearer $TOKEN" "https://twoja-placowka.pl/fhir/R4/Patient/<id>"
curl -s -H "Authorization: Bearer $TOKEN" "https://twoja-placowka.pl/fhir/R4/DiagnosticReport?subject=Patient/<id>"
```

Zakresy do wyboru: `Patient`, `Appointment`, `Slot`, `Schedule`, `DiagnosticReport`, `Observation`, `DocumentReference`,
`Condition`, `MedicationStatement`, `AllergyIntolerance`, `Immunization`, `Practitioner`, `PractitionerRole`,
`HealthcareService`, `Location`, `Organization` (każdy jako `system/<Typ>.read`). Typ spoza zakresu → 403; zasób innej
placówki → 404. Token partnera działa tylko na `/fhir/` — nie otwiera API aplikacji.

### Podsumowanie pacjenta — `Patient/{id}/$summary`

Dokument FHIR (`Bundle.type = document`) z `Composition` w układzie sekcji IPS: problemy (11450-4), leki (10160-0),
alergie (48765-2), szczepienia (11369-6), wyniki badań (30954-2; 10 ostatnich raportów z obserwacjami). Sekcja zawiera
tylko typy z zakresu klienta; pusta sekcja ma `emptyReason`. To zestawienie danych placówki **bez deklaracji zgodności
z profilem IPS** (bez walidacji profilu) — do przeniesienia informacji, nie do oceny stanu pacjenta.

## Webhooki

Administrator dodaje adres HTTPS i zdarzenia: `appointment.changed`, `report.changed`, `document.changed`,
`observation.changed`, `patient.changed`, `consent.changed`. Partner dostaje zdarzenie tylko o zasobach, które może
odczytać (zakres klienta).

```http
POST /eternal/webhook HTTP/1.1
Content-Type: application/json
X-Eternal-Event: appointment.changed
X-Eternal-Delivery: 9f1c…
X-Eternal-Timestamp: 1795905759
X-Eternal-Signature: sha256=5d2a…

{"id":"9f1c…","event":"appointment.changed","occurredAt":"2026-11-28T22:40:01.000Z",
 "resource":{"reference":"Appointment/abc123"},"patient":{"reference":"Patient/def456"}}
```

Weryfikacja podpisu (Node.js):

```js
import { createHmac, timingSafeEqual } from 'node:crypto';
const expected = 'sha256=' + createHmac('sha256', secret).update(`${req.headers['x-eternal-timestamp']}.${rawBody}`).digest('hex');
const ok = timingSafeEqual(Buffer.from(expected), Buffer.from(req.headers['x-eternal-signature']));
// odrzuć też zdarzenia ze znacznikiem czasu starszym niż 5 minut (ochrona przed powtórzeniem)
```

Doręczenie: odpowiedź 2xx w ciągu 10 s; przekierowania nie są wykonywane. Ponowienia po 1, 5, 30, 120 i 720 minutach,
potem status „nie doręczono” (widoczny w panelu). Przycisk **Test** wysyła zdarzenie `ping`. Poza produkcją dozwolone są
adresy `http://localhost` (testy); w produkcji wyłącznie HTTPS na adresy publiczne (blokada adresów prywatnych,
link-local i metadanych chmury).

## Bezpieczeństwo i odpowiedzialność

- Cofnięcie klienta działa od razu: tokeny przestają działać, webhooki są wyłączane. Zmiana zakresu unieważnia tokeny.
- API nie zawiera funkcji oceniających (granica wyrobu medycznego, [`COMPLIANCE.md`](COMPLIANCE.md) §1).
- Sekret klienta nie trafia do dziennika ani do logów (nagłówek `Authorization` jest maskowany).

## Integracje gotowe po stronie Eternal (bez certyfikacji wyrobu medycznego)

| Partner | Kierunek | Status |
|---|---|---|
| Medplum (FHIR R4, Apache-2.0) | magazyn danych klinicznych, własny serwer | gotowe: `./deploy/eternal.sh install --fhir medplum`, sprawdzone na 5.2.18 |
| Docplanner / ZnanyLekarz | terminy i rezerwacje | gotowe po kluczach partnera |
| Validic Inform, Withings, Apple Health, Health Connect | urządzenia pacjenta | gotowe po kluczach / w aplikacji mobilnej |
| ElevenLabs, AWS Textract, Mistral | mowa na tekst, odczyt dokumentów (UE) | gotowe po kluczach |
| Infermedica | wywiad objawowy (wyrób medyczny producenta) | zablokowane do oceny zgodności przez placówkę |
| Dowolny system z FHIR R4 / OAuth 2.0 | odczyt danych placówki, webhooki | to API |

Wymagają umów lub certyfikacji (poza samym kodem): zamawianie badań w laboratoriach (ALAB, Diagnostyka — interfejsy
na umowę), P1 / IKP (e-recepta, e-skierowanie — certyfikacja CEZ i oprogramowanie z dostępem do P1), interfejsy
dostawców EDM (np. KAMSOFT — dostępność publicznego API niesprawdzona).
