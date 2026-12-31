# Archiwum odbioru z rekrutacją, protokół 3

[Aktualny raport gry 0.2.0](odbior.md)

Próby wykonano 31 grudnia 2026 na kompilacji gry z rewizji `838b5e5`. [Wejdź do publicznej gry](https://on-nic-nie-zrobi.brawnyfort.chatgpt.site) lub zobacz [instrukcję uruchomienia](../README.md).

**Dziesięć niezależnych sesji Chromium rozegrało fragment meczu w jednym publicznym pokoju.** Jedenaste wejście zostało odrzucone. Wszyscy gracze zbudowali zraszacz i kupili psa, wskazując innego rywala. Po wyjściu gospodarza jego rolę przejął drugi uczestnik. Po opróżnieniu pokoju jako pierwszy wrócił szósty gracz, wybrał wznowienie i został gospodarzem. Wszystkie dziesięć sesji wróciło do tego samego meczu.

[Zapis próby na Sites](artifacts/sites-10-ui.json) · [Zapis próby lokalnej](artifacts/local-10-ui.json) · [Widok z telefonu w emulacji](artifacts/sites-10-ui-telefon.png)

![Dziesięć posesji, wspólny park i najazd na publicznym serwerze](artifacts/sites-10-ui-najazd.png)

## Co sprawdzono

Przeszło 88 testów logiki i sieci, 16 testów przeglądarkowych lokalnie oraz 4 dodatkowe przebiegi testów pokojów na Sites. Kontrola typów i obie kompilacje zakończyły się powodzeniem. Wersja Workera zbudowana po końcowym porządkowaniu zależności jest identyczna bajt po bajcie z opublikowaną.

- Świeże zależności z blokady pnpm, TypeScript, kompilację Node/Vite i paczkę dla Workera. Node.js 24.21.0, pnpm 10.11.0, macOS na Apple M4 z 10 rdzeniami logicznymi i 24 GB pamięci.
- [Testy symulacji i sieci](../tests) obejmują identyczny wynik przy tym samym ziarnie i poleceniach, ścieżki we wszystkich orientacjach działek, odcięcie pojedynczego psa, niedozwolone budowy oraz rachunek 200 → 120 → 100 → 129. Sprawdzono duplikaty i błędne komendy, kolejność wypłat, przerwanie oznaczania, działanie każdej wieży i rekruta, 9 zdolności, 20 premii, wydarzenia, Bonifacego, dogrywkę, remis i walkower.
- [Próba długiego meczu](../tests/endurance.test.ts) odtwarza 14 400 kroków do 12:00. W przebiegu kontrolnym 330 komend dało ten sam stan w symulacji i na serwerze. Po pięciu rewanżach liczba zegarów, połączeń i nasłuchów wróciła do wartości z pierwszego meczu. Po wyjściu zasoby aktywnego pokoju zostały zwolnione.
- [Testy obecności i trwałości](../tests/persistence.test.ts) obejmują ponowne otwarcie SQLite po symulowanych 10 dniach, ponowne wybranie gospodarza, wyścig do ostatniego miejsca, zachowanie psa, portfela, pozycji, aktywnych jednostek i ofert premii. Sprawdzono też rozpoczęcie od zera oraz odmowę przejęcia psa przez inną przeglądarkę. Czas przyspieszano wyłącznie w testach.
- [Sterowanie w Playwright](../tests/browser) obejmuje pion, poziom i zmianę rozmiaru w trakcie meczu na 360 × 640, 390 × 844, 844 × 390 i 1366 × 768. W sprawdzanych widokach testy analizują obszary dotyku, nakładanie się przycisków i przewijanie strony. Sprawdzono zakup, ulepszanie, sprzedaż, atak, rozwój, Q/W/R, powrót, rewanż, pauzę solo, skróty i grę przy niedostępnej usłudze pokojów. Chromium dostaje zdarzenia dwóch palców przez CDP. WebKit sprawdza przeciąganie wskaźnikiem i zoom rolką. Dotknięcia pojedynczych przycisków są testowane w obu silnikach.
- W Chromium w trybie achromatopsji da się odróżnić łapę w kole od kości w rombie na drzewach, latarniach i hydrantach. Pozostałe użycia pułapki oznacza liczba. [Kontrolna scena w skali szarości](artifacts/oznaczenia.png) powstaje przez `pnpm test:contrast`.
- [480 pojedynków botów](balans-v3.md) dało medianę 9 min 11,7 s. 194 rozgrywki weszły w dogrywkę, 5 skończyło się remisem. Wygrane według rasy to 168 labradora, 155 chihuahua i 152 husky. [Podsumowanie serii](artifacts/balans.json) zawiera też próby skrajnych strategii. Ta próba dotyczy 1 na 1.

## Wyniki online

Cztery testy zaproszeń i powrotu na opublikowanej wersji przeszły w Google Chrome 159 oraz WebKit 27.2 na komputerze. Każdy klient miał oddzielny profil bez logowania. Testy obejmują kod i link, wyświetlenie QR, edycję nicku, limit 2, limit 10, identyczne cechy, uprawnienia gospodarza, powrót do zapisu oraz rozpoczęcie od zera pod tym samym linkiem.

### Dwa silniki przeglądarek na Macu

[Skrypt meczu](../scripts/duel.ts) używa dotyku i nie przyspiesza zegara. Prowadzi jedną stronę agresywnie, a przeciwnik wysyła tylko jednego yorka. Krótkie mecze w tej próbie służą sprawdzeniu całego przebiegu. Średni czas gry ludzi pozostaje nieznany.

| Transport | Widoki w CSS | Zegary po 10,2 s symulowanej utraty sieci | Czas gry | Cierpliwość na obu ekranach | Rewanż |
| --- | --- | --- | --- | --- | --- |
| [Lokalny Colyseus](artifacts/duel-local.json) | 390 × 844 oraz 360 × 640 | 0:12 i 0:12 | 2:04 | 72 do 0 | Tak |
| [Publiczne Sites](artifacts/duel-sites.json) | 390 × 844 oraz 360 × 640 | 0:13 i 0:13 | 2:05 | 72 do 0 | Tak |

Połączenie odcięto w jednym kontekście przeglądarki. Po powrocie sprawdzono zegary i salda. Potem na obu ekranach porównano całe tabele wyników i przyczynę końca. Na starcie rewanżu obie strony miały 200 smaczków i ten sam adres zaproszenia.

<p align="center">
  <img src="artifacts/sites-przygotowanie.png" alt="Budowa w ogrodzie" width="31%">
  <img src="artifacts/sites-park.png" alt="Wejście do parku" width="31%">
  <img src="artifacts/sites-wynik.png" alt="Wynik na Sites" width="31%">
</p>

### Fizyczny Samsung Galaxy S21 i WebKit na Macu

W [meczu na publicznym serwerze](artifacts/sites-galaxy-s21.json) komputer z WebKit 27.2 założył pokój dla dwóch graczy. Galaxy S21 z Androidem 15 otworzył zaproszenie w Brave 1.101.68. Telefon pobrał grę i stan meczu bezpośrednio z publicznej domeny Sites. Skrypt przez USB wysyłał zdarzenia dotyku do karty z grą. Używał rzeczywistego zegara serwera.

Na telefonie wybrano husky, zbudowano zraszacz za 80 smaczków i przesunięto psa do bramy. Skrypt nacisnął przycisk wysłania szczeniaka 30 razy i wybrał premię. Przyciski dostępne na głównym ekranie meczu i w panelu ataku miały co najmniej 48 × 48 pikseli CSS. Przy rozmiarze widoku 360 × 654 wszystkie mieściły się na ekranie, a środki przycisków były dostępne dla dotyku.

Na 10,26 s wyłączono sieć w przeglądarce przeciwnika na komputerze. Telefon pokazał utratę połączenia z rywalem. Po powrocie oba zegary wskazały 0:16. **Mecz zakończył się po 2:05 wynikiem 89 do 0.** Tabele wyników i przyczyna zakończenia były identyczne. [Rewanż pod tym samym linkiem](artifacts/sites-galaxy-s21-rewanz.png) rozpoczął się z saldem 200 smaczków po obu stronach.

<p align="center">
  <img src="artifacts/sites-galaxy-s21-budowa.png" alt="Galaxy S21 po zbudowaniu zraszacza, 120 smaczków" width="31%">
  <img src="artifacts/sites-galaxy-s21-ulewa.png" alt="Husky przy bramie podczas ulewy na Galaxy S21" width="31%">
  <img src="artifacts/sites-galaxy-s21-wynik.png" alt="Wynik meczu na Galaxy S21, 89 do 0" width="31%">
</p>

### Symulator iOS i emulator Androida

Mecz po obu stronach miał prawdziwy zegar serwera. Narzędzia testowe sterowały Safari w symulatorze iPhone’a 14 z iOS 27.0 oraz Chromium WebView 124.0.6367.219 w emulatorze Pixela 6 z Androidem 15. Android uruchamiał pokój i wybierał limit dwóch osób. Safari otwierało dokładnie ten sam link. Po wyborze ras i zraszacza przełączono Safari w tło na około 10 s i wrócono. System pozwolił utrzymać sesję. Jest to odrębna próba od odcięcia sieci opisanego powyżej.

| Środowisko | Safari w tle | Czas gry | Cierpliwość na obu ekranach | Rewanż |
| --- | ---: | ---: | --- | --- |
| [Lokalna sieć symulatorów i Colyseus](artifacts/local-mobile.json) | 10,065 s | 2:04 | 77 do 0 | [Nowa runda](artifacts/local-ios-sim-rewanz.png) |
| [Publiczne Sites](artifacts/sites-mobile.json) | 10,185 s | 2:03 | 77 do 0 | [Nowa runda](artifacts/sites-android-emu-rewanz.png) |

Wersja lokalna korzystała z tego samego komputera i przekazania portu emulatora przez ADB. Nie sprawdzała fizycznej sieci Wi-Fi między telefonami. W teście publicznym oba systemy pobrały grę z publicznej domeny Sites. W pierwszej próbie skrypt sprawdzał saldo, gdy ekran wyniku już zastąpił grę. Po uwzględnieniu tego przejścia powtórzono oba mecze od początku do rewanżu. Tabela zawiera kompletne przebiegi.

**Jeden moment lokalnego meczu widziany z obu stron**

<p align="center">
  <img src="artifacts/local-ios-sim-grill.png" alt="Symulator iPhone’a, 1:37, grill" width="34%">
  <img src="artifacts/local-android-emu-grill.png" alt="Emulator Androida, 1:37, grill" width="33%">
</p>

**Wynik tego samego publicznego meczu i kolejna runda**

<p align="center">
  <img src="artifacts/sites-ios-sim-wynik.png" alt="Safari w symulatorze po zakończeniu pojedynku" width="31%">
  <img src="artifacts/sites-android-emu-wynik.png" alt="Ten sam wynik w emulatorze Androida" width="30%">
  <img src="artifacts/sites-ios-sim-rewanz.png" alt="Wznowienie gry z wyzerowanym stanem po rewanżu" width="31%">
</p>

[Pełny ekran po powrocie do Safari](artifacts/sites-ios-sim-powrot.png) · [Android podczas najazdu](artifacts/sites-android-emu-najazd.png) · [Wynik lokalny na iOS](artifacts/local-ios-sim-wynik.png) · [Wynik lokalny na Androidzie](artifacts/local-android-emu-wynik.png)

## Ile osób grało jednocześnie

**Na Sites** [dziesięć klientów protokołu](artifacts/sites-10.json) wysłało 40 poleceń w jednej rozgrywce, w tym równoczesne zakupy. Jedenasty klient nie dostał miejsca. W kontrolnym odczycie po budowie wszystkie migawki wskazały ten sam krok gry i kwotę 120 smaczków. Po ataku każda zawierała 10 rekrutów i saldo 100 u każdego gracza. W przedziale aktywnej gry próbowano odświeżać stan co 100 ms. Na tej trasie sieciowej dało to średnio 8,15 odpowiedzi/s na klienta, u najwolniejszego 7,89. Mediana czasu odpowiedzi bez zakupu wyniosła 102 ms, p95 wyniósł 217 ms. Dla 40 poleceń p95 wyniósł 263 ms. To czasy zapytań HTTP mierzone z jednego komputera. Symulacja działa w stałym kroku 20 Hz.

**Na Sites w dwóch pokojach jednocześnie** [20 niezależnych sesji](artifacts/sites-20.json) wykonało łącznie 80 poleceń. Uruchomiono dwa procesy `scripts/verify-site.ts` równolegle. Każdy założył własny pokój, przyjął 10 sesji i odmówił jedenastej. Aktywna faza obu prób pokrywała się przez co najmniej 27 s. Średnie częstotliwości aktualizacji wyniosły 8,07 i 7,85 Hz, p95 poleceń odpowiednio 172 i 184 ms. W jednym pomiarze po budowie migawki zgadzały się co do kroku, w drugim różniły się o maksymalnie cztery kroki (200 ms). Oba pokoje prawidłowo rozliczyły budowy, saldo, rekrutów i dochód.

**Lokalnie** [test obciążenia](../scripts/load.ts) uruchomił prawdziwy serwer Colyseus, SQLite i klientów SDK w osobnych procesach na tym samym Macu. Każdy pokój zawierał 10 klientów, przygotowane obrony i aktywny mecz. Przez 59 z 60 sekund każdy klient wysyłał jedno polecenie na sekundę. Co szóste było zakupem, pozostałe zleceniami ruchu. Ostatnia sekunda pozwalała odebrać odpowiedzi. Limity tworzenia pokojów z jednego adresu zostały podniesione wyłącznie w teście. Klienci nie renderowali grafiki.

| Pokoje | Sesje | Odebrano / wysłano | Stan na klienta | p95 potwierdzenia | Rozłączenia | Pamięć serwera |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [30](artifacts/load-30.json) | 300 | 17 700 / 17 700 | 10 Hz | 102 ms | 0 | 205 MB |
| [60](artifacts/load-60.json) | 600 | 35 400 / 35 400 | 9,99 Hz | 101 ms | 0 | 245 MB |
| [100](artifacts/load-100.json) | 1000 | 59 000 / 59 000 | 10 Hz | 104 ms | 0 | 260 MB |
| [200](artifacts/load-200.json) | 2 000 | 118 000 / 118 000 | 10 Hz | 106 ms | 0 | 365 MB |
| [400](artifacts/load-400.json) | 4 000 | 236 000 / 236 000 | 10 Hz | 114 ms | 0 | 426 MB |
| [600](artifacts/load-600.json) | 6 000 | 354 000 / 354 000 | 10 Hz | 128 ms | 0 | 569 MB |

W największym przebiegu, przy 600 pokojach po 10 osób, proces serwera korzystał średnio z 67% czasu jednego rdzenia, a 99. percentyl opóźnienia pętli zdarzeń doszedł do 63 ms. Średnia częstotliwość wysyłki stanu wyniosła 10 Hz. Ten wynik opisuje minutową próbę, bez gwarancji stałej przepustowości przy intensywniejszych atakach, dłuższych meczach lub większej liczbie rekrutów.

P95 oznacza czas, w którym zmieściło się 95% mierzonych odpowiedzi. W teście lokalnym tabela podaje najwyższy p95 spośród czterech procesów klienckich. Żaden z tych pomiarów nie wyznacza limitu równoczesnych pokojów w usłudze Sites. Ma ona osobną bazę i transport HTTPS.

## Płynność sceny

[Scena obciążeniowa](../tests/fixtures/stress.ts) utrzymuje przez minutę co najmniej 60 aktywnych rekrutów, 12 neutralnych psów i 24 budowle. Uzupełnia zużyte pułapki i brakujące jednostki. Po rozgrzewce mierzy odstępy między rysowanymi klatkami. Ograniczenie ruchu jest wyłączone, współczynnik rozdzielczości renderera wynosi 1,8. Ta próba izoluje scenę Three.js i symulację, bez nakładki React i usługi pokojów.

**Fizyczny Galaxy S21 osiągnął średnio 59,92 kl./s przez 60 sekund.** Pomiar objął 3595 odstępów między klatkami. Jeden trwał dłużej niż 33,6 ms. Gra utrzymała współczynnik renderowania 1,8 od początku do końca próby. Podczas testu karta była widoczna, a telefon pozostał w pionie.

Samsung Galaxy S21 (SM-G991B) z Androidem 15 i ekranem 1080 × 2400 uruchomił stronę deweloperską `/pomiar.html` przez USB. Użyto Brave 1.101.68 z silnikiem Chromium 159.0.8154.113. Przeglądarka zwróciła „Brave” w polu identyfikatora GPU. [Dane z urządzenia](artifacts/perf-galaxy-s21.json) zawierają tę wartość bez zmian.

| Środowisko testowe | Rozmiar CSS | Średnio kl./s | p95 klatki | p99 klatki | Najdłuższa |
| --- | --- | ---: | ---: | ---: | ---: |
| [Brave, fizyczny Galaxy S21](artifacts/perf-galaxy-s21.json) | 360 × 654 | 59,92 | 17,8 ms | 18,9 ms | 35,1 ms |
| [Google Chrome 159, macOS](artifacts/performance-chrome.json) | 390 × 844 | 60,00 | 18,0 ms | 18,4 ms | 18,8 ms |
| [WebKit 27.2, macOS](artifacts/performance-webkit.json) | 390 × 844 | 56,90 | 32,0 ms | 33,0 ms | 34,0 ms |
| [Safari, symulator iPhone’a 14](artifacts/perf-ios-sim.png) | 390 × 699 | 52,77 | 29,0 ms | 32,0 ms | 63,0 ms |
| [WebView, emulator Pixela 6](artifacts/perf-android-emu.json) | 412 × 770 | 59,97 | 17,7 ms | 20,4 ms | 41,5 ms |

Cztery próby na Macu, w tym symulator iOS i emulator Androida, korzystały z grafiki Apple M4. [Wynik z emulatora Androida](artifacts/perf-android-emu.png) i [wynik z symulatora iOS](artifacts/perf-ios-sim.png) pochodzą z tej samej strony pomiarowej.

## Otwarte punkty

1. **Dwa fizyczne telefony.** Pozostaje rozegrać spotkanie w Chrome na Androidzie i Safari na iOS. Sprawdzić zaproszenie z QR, powrót po przełączeniu aplikacji, wynik i rewanż zarówno w sieci lokalnej, jak i na publicznym wdrożeniu.
2. **Płynność na innych urządzeniach.** Galaxy S21 w Brave przekroczył cel 30 kl./s średnio przez minutę. Pozostają próby w Chrome na Androidzie i Safari na fizycznym iPhonie oraz ponowienie pomiaru po długiej grze, gdy urządzenia się nagrzeją.
3. **Skala usługi publicznej.** Zweryfikowano dwa równoczesne pełne pokoje, jeden pokój w dziesięciu przeglądarkach i pojedynki. Nie wyznaczono globalnej przepustowości hostingu, wpływu wielu regionów, wielodniowego obciążenia ani przyrostu rozmiaru bazy przy dużej liczbie trwałych linków.
4. **Balans w praktyce.** Gry kontrolne botów nie zastępują obserwacji ludzi. W większej grupie kilku graczy może skupić atak na jednej posesji. Symetria odległości nie rozstrzyga, jak często taka strategia wygrywa.
