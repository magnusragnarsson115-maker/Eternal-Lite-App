# Karta dla nabywcy AI (Poradnik Nabywcy AI w ochronie zdrowia)

**Poradnik Nabywcy AI w ochronie zdrowia** — premiera 26.11.2026 (jesienna konferencja Polskiej Federacji Szpitali,
Otwock). Według omówień przygotowały go Koalicja AI w Zdrowiu i Polska Federacja Szpitali, z udziałem m.in.
przedstawicieli Ministerstwa Zdrowia, Rzecznika Praw Pacjenta, Centrum e-Zdrowia i Agencji Badań Medycznych; jest
wzorowany na NHS AI Buying Guide i uzupełniony o wymogi AI Act (rozporządzenie UE 2024/1689). Prowadzi przez
10 obszarów oceny, z rekomendacjami i pytaniami do dostawcy. To poradnik dla kupujących, nie akt prawny.

> **Zastrzeżenie.** Pełnej treści PDF nie udało się pobrać ani zweryfikować (serwery wydawcy niedostępne z naszego
> środowiska). Obszary przyjęto z publicznych omówień (lista poniżej). Przed użyciem karty w postępowaniu zakupowym
> porównaj ją z wersją oficjalną. Obszar „Bezpieczeństwo informacji” to uzupełnienie Eternal.

Omówienia: [alertmedyczny.pl](https://alertmedyczny.pl/jak-bezpiecznie-kupowac-sztuczna-inteligencje-do-szpitala-26-listopada-premiera-poradnika-nabywcy-ai/),
[blog OSOZ](https://blog.osoz.pl/poradnik-nabywcy-ai-jak-nie-przejechac-sie-na-wdrozeniu-ai),
[aiwzdrowiu.pl — konsultacje (lipiec 2026)](https://aiwzdrowiu.pl/en/ruszaja-konsultacje-pierwszego-w-polsce-poradnika-nabywcy-ai-dla-ochrony-zdrowia/),
[Pracodawcy dla Zdrowia](https://pracodawcydlazdrowia.pl/powstaje-poradnik-nabywcy-ai-w-ochronie-zdrowia/),
[dlaszpitali.pl](https://dlaszpitali.pl/nowosci-z-branzy/jak-bezpiecznie-kupowac-sztuczna-inteligencje-do-szpitala-26-listopada-premiera-poradnika-nabywcy-ai/).

## Gdzie jest karta

**Administracja → Karta dla nabywcy AI** (`GET /api/admin/ai-buyer-card`, administrator i lekarz). Karta składa się
z danych **tej instancji**, nie z deklaracji marketingowych: dostawcy i regiony z konfiguracji, wersje modeli i poleceń,
liczba wywołań i błędów z rejestru wywołań AI (30 dni), włączone moduły, stan bramki zgodności wywiadu objawowego.
Do wydruku (PDF z przeglądarki) i do pobrania w JSON — do dołączenia do odpowiedzi na zapytanie ofertowe.

## Obszary i odpowiedzi Eternal

| # | Obszar | Stan | Najważniejsze |
|---|---|---|---|
| 1 | Potrzeba i cel AI | gotowe (z miernikami) | AI tylko do dokumentacji i odczytu dokumentów; efekt mierzą „Mierniki pilotażu” |
| 2 | Zgodność: MDR, CE, AI Act | do uzgodnienia | poza MDR (bez diagnozy i oceny); brak CE; wstępnie poza wysokim ryzykiem AI Act, obowiązki przejrzystości (art. 50) — formalna kwalifikacja przez placówkę |
| 3 | Skuteczność i dowody | **do wykonania** | testy D48 (mowa) i D51 (odczyt) na danych placówki — wyników jeszcze nie ma |
| 4 | Praktyka i integracja | gotowe | jeden obieg materiały → raport → Scribe → karta; FHIR R4, API partnerów, `Patient/$summary` |
| 5 | Kompetencje personelu (AI Act art. 4) | do uzgodnienia | karty AI w aplikacji; szkolenie i jego odnotowanie — po stronie placówki |
| 6 | Etyka i dyskryminacja | do uzgodnienia | AI nie ocenia pacjentów; ryzyko gorszej transkrypcji — lekarz zatwierdza każdą notatkę |
| 7 | RODO | gotowe, gdy dostawcy w UE | lista dostawców i regionów z konfiguracji; zgoda na nagranie; rejestr wywołań bez treści; DPIA — po stronie placówki |
| 8 | Utrzymanie (SLA, modele) | do uzgodnienia | jawne wersje modeli i poleceń, model zapasowy, tryb ograniczony; SLA — w umowie |
| 9 | Zamówienie i umowa | gotowe | dane w FHIR (własny magazyn albo Medplum), eksport, wymienni dostawcy AI |
| 10 | Bezpieczeństwo informacji (uzupełnienie) | gotowe | 2FA personelu, dziennik z łańcuchem skrótów, tokeny API jako skróty, webhooki podpisane |

Czego karta **nie** robi: nie jest oceną zgodności, deklaracją CE ani DPIA. Formalne dokumenty (DPIA, kwalifikacja MDR
i AI Act) przygotowuje się przez `/dokument` i podpisuje po stronie placówki.

## Pytania, które warto zadać każdemu dostawcy AI (również nam)

- Do czego dokładnie służy AI i co się dzieje, gdy jest niedostępne?
- Czy produkt jest wyrobem medycznym? Jeśli tak — klasa, jednostka notyfikowana, deklaracja zgodności. Jeśli nie — gdzie jest opisana granica?
- Na jakich danych i z jakim wynikiem testowano jakość? Czy można powtórzyć test na danych placówki?
- Kto i jak zatwierdza wynik AI? Czy poprawki są mierzone?
- Gdzie są przetwarzane dane (kraj, region), kto jest podprzetwarzającym, czy dostawca modelu przechowuje treść?
- Jak zapowiadane są zmiany modelu? Czy wersja modelu jest zapisywana przy każdym wyniku?
- Co dostaje placówka przy wyjściu: format danych, termin, koszt?
