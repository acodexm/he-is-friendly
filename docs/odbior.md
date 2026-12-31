# Odbiór gry „On nic nie zrobi!”

Wydanie 0.2.0 z 31 grudnia 2026, kod gry `5109cc9`, protokół 4. [Zagraj](https://on-nic-nie-zrobi.brawnyfort.chatgpt.site) · [Sterowanie i serwer](../README.md) · [Balans](balans.md) · [Wyniki 0.1](odbior-v3.md)

W jednym pokoju gra od 2 do 10 psów, łącznie z botami. W teście wersji publicznej dziesięć osobnych sesji weszło do gry, a jedenasta otrzymała odmowę. Każdy uczestnik postawił zraszacz, oznaczył teren i latarnię oraz zrobił psikusa innemu właścicielowi. Po odejściu gospodarza jego miejsce zajął drugi gracz. Po wyjściu wszystkich jako pierwszy wrócił szósty gracz. Wybrał wznowienie i został gospodarzem. Do tego samego meczu wróciło dziesięć osób.

[Publiczne Sites](artifacts/v4/sites-10-ui.json) · [Lokalny Colyseus](artifacts/v4/local-10-ui.json) · [Widok z góry](artifacts/v4/sites-10-ui-mapa.png) · [Sterowanie dotykiem](artifacts/v4/sites-10-ui-telefon.png) · [Wizyta w ogrodzie](artifacts/v4/sites-10-ui-wizyta.png)

[Lokalna mapa](artifacts/v4/local-10-ui-mapa.png) · [Lokalne sterowanie](artifacts/v4/local-10-ui-telefon.png) · [Lokalna wizyta](artifacts/v4/local-10-ui-wizyta.png)

## Drużyny i boty

W grze lokalnej i w pokoju online można wybrać dwa zespoły po 2, 3, 4 lub 5 psów, trzy po 2 lub 3 psy oraz cztery lub pięć po 2 psy. Podgląd pokazuje psy, które dołączą przy starcie, zależnie od liczby ludzi w każdej drużynie. Gracz, który dołączy przed startem, zajmuje jedno z tych miejsc. Zegar otwiera listę składów i wspólną punktację.

| Próba | Co obserwowano |
| --- | --- |
| 2 × 2 × 2, trzy profile pod tym samym linkiem | Gość nie mógł dołączyć do pełnej pary. Gospodarz zamienił graczy miejscami i rozdzielił ich między trzy strony. Każda strona zaczęła ze 200 punktami i jednym botem. |
| 3 × 3, dwie osoby razem | Jedna osoba oznaczyła park, druga otworzyła furtkę. Pierwsza weszła do ogrodu i wykopała dół. Po zmianie gospodarza i wznowieniu rywale nadal mieli 294 punkty, na liście zostały cztery boty. |
| 3 × 3 × 3, jeden gracz | Po przejściu do Fioletowych gracz dostał dwóch sprzymierzeńców. Dla psikusa miał do wyboru sześciu rywali. Po wyniku i rewanżu mógł zmienić skład na 4 × 4. |
| 4 × 4, jeden gracz pod linkiem | Po opuszczeniu pokoju z siedmioma botami i samodzielnym wznowieniu gra zachowała zajęty punkt w parku oraz wszystkie osiem psów. |
| 3 × 3 × 3 pod linkiem, później 5 × 5 | Nowy profil miał zablokowane przejęcie cudzego zapisu. Po wybraniu nowej gry limit wrócił z 9 do 10 miejsc. Po dołączeniu poprzedniego uczestnika każda z dwóch drużyn miała miejsce na cztery boty. |
| Każdy na każdego | Sprawdzono grę z 1–9 botami. Przy dziewięciu rywalach wyświetlono dziesięć wyników indywidualnych. |

[Scenariusze przeglądarkowe](../tests/browser/teams.spec.ts) · [Logika drużyn](../tests/teams.test.ts) · [Składy](artifacts/v4/sklady.png) · [Wynik po upływie 12 minut](artifacts/v4/wynik-druzyn.png)

## Weryfikacja kodu

Przeszły kontrola TypeScript, 106 testów logiki i sieci oraz kompilacje dla Node.js i Sites. Dla każdego środowiska uruchomiono 15 scenariuszy przeglądarkowych w dwóch silnikach. Łącznie są to 30 sprawdzeń lokalnie i 30 na wdrożeniu. Kompilacje Workera z obu repozytoriów są identyczne bajt po bajcie. Porównano również wszystkie 19 publicznych plików statycznych z paczką Sites. W HTML usługa dodaje swój skrypt przed końcem strony. Środowisko testowe to Node.js 24.21.0 i pnpm 10.11.0, macOS na Apple M4, 10 rdzeni logicznych i 24 GB RAM.

- [Testy logiki](../tests) obejmują identyczność powtórek, przejścia przez furtki, odbijanie latarni, rozliczenie jednego psikusa, anulowanie akcji, pobór wody, ruch i spowolnienie po wdepnięciu we własną pułapkę. Sprawdzono zasięgi swobodnego budowania, koszt, sprzedaż, 9 zdolności, 20 premii, wydarzenia i zachowanie Bonifacego. Przy aktualnych zasadach zakup zraszacza zmienia saldo z 200 na 120. Z własną latarnią i jednym drzewem pierwsza wypłata podnosi saldo do 140.
- [Długi mecz](../tests/endurance.test.ts) porównuje wynik serwera z miejscową symulacją po 14 400 krokach. W przebiegu kontrolnym wykonano 432 komendy. Po każdym z pięciu rewanżów pozostawały dwa połączenia, te same zegary i taka sama liczba słuchaczy. Szóstą partię wczytano z SQLite.
- [Pokoje i zapisy](../tests/persistence.test.ts) obejmują wyścig o ostatnie miejsce, uprawnienia gospodarza, spóźnione polecenia, równoczesne wyjścia, przerwy w sieci, wznowienie i nową partię. Obcy profil nie przejmuje cudzego psa. Migracja zapisów w wersji 3 zachowuje m.in. stan właścicieli, czas i miejsca w pokoju. Usuwa rekrutów, zmienia nieaktualne premie i zwraca środki za obrony, których nie da się zachować.
- [Playwright](../tests/browser) sprawdza widoki 360 × 640, 390 × 844, 844 × 390 i 1366 × 768, obrót, nakładanie się przycisków i przewijanie. Testy obejmują także sterowanie klawiaturą i dotykiem, joystick, gesty kamery, przeprogramowanie czterech skrótów, zdolności, pauzę, rewanż i grę lokalną bez serwera pokojów. Gesty z dwoma osobnymi punktami dotyku sprawdzono w Chromium. [Kontrolny obraz w skali szarości](artifacts/v4/oznaczenia.png) pozwala porównać symbole drużyn.
- [1080 przyspieszonych gier](balans.md) służy do sprawdzania trudności. W 90 próbach bezczynny pies nie dostał żadnego trafienia w HP. Właściciel tracił pierwsze punkty najwcześniej po 85,55 s. W 180 pojedynkach botów z zamianą stron mediana czasu wyniosła 603,1 s. W 112 zaczęła się dogrywka. Wyniki ras to 71 wygranych labradora, 60 chihuahua i 49 husky, przy braku remisów.

## Pojedynek dwóch przeglądarek

[Skrypt](../scripts/duel.ts) używa dotyku w dwóch oddzielnych profilach Chrome 159 i WebKit 27.2 na komputerze. Nie przyspiesza czasu. Jedna osoba gra ofensywnie, a druga na 10,2 s traci dostęp do sieci. Po powrocie sprawdzono salda i oba zegary. Przed rewanżem porównano całe tabele wyników i przyczynę końca. Na starcie kolejnej partii w obu profilach pozostał pierwotny adres zaproszenia i każdy dostał 200 smaczków.

| Transport | Zegary po powrocie | Długość gry | Cierpliwość | Psikusy | Rewanż |
| --- | --- | --- | --- | ---: | --- |
| [Lokalny WebSocket](artifacts/v4/duel-local.json) | 0:11 i 0:11 | 4:17 | 100 do 0 | 8 | Tak |
| [Publiczne HTTPS](artifacts/v4/duel-sites.json) | 0:12 i 0:11 | 4:22 | 100 do 0 | 8 | Tak |

<p align="center">
  <img src="artifacts/v4/sites-park.png" width="31%" alt="Pies zmierza do parku">
  <img src="artifacts/v4/sites-wybor.png" width="31%" alt="Wybór psikusa">
  <img src="artifacts/v4/sites-wynik.png" width="31%" alt="Wynik pojedynku">
</p>

| Miejsce | Początek | Park | Wybór | Psikus | Obrona rywala | Wynik |
| --- | --- | --- | --- | --- | --- | --- |
| Publicznie | [Ogród](artifacts/v4/sites-ogrod.png) | [Znak](artifacts/v4/sites-park.png) | [Menu](artifacts/v4/sites-wybor.png) | [Atak](artifacts/v4/sites-psikus.png) | [Obrona](artifacts/v4/sites-obrona.png) | [Wynik](artifacts/v4/sites-wynik.png) |
| Lokalnie | [Ogród](artifacts/v4/local-ogrod.png) | [Znak](artifacts/v4/local-park.png) | [Menu](artifacts/v4/local-wybor.png) | [Atak](artifacts/v4/local-psikus.png) | [Obrona](artifacts/v4/local-obrona.png) | [Wynik](artifacts/v4/local-wynik.png) |

## Mecz Androida z Safari

Użyto osobnych środowisk testowych na Macu. Android 15 z profilem Pixela 6 uruchamiał Chromium WebView 124.0.6367.219 w emulatorze. Safari działało w symulatorze iPhone’a 14 z iOS 27.0. W obu próbach Android stworzył pokój i wybrał skład. Safari otworzyło bezpośrednio zaproszenie, wybrało chihuahua i potwierdziło gotowość. Po rozpoczęciu przesunięto joystick na Androidzie, zostawiono kupę i wyznaczono cel. Następnie na iOS otwarto ustawienia systemowe i wrócono do Safari po ponad dziesięciu sekundach. Czas meczu płynął na obu urządzeniach bez przyspieszania.

| Serwer | Drużyny | Boty | Safari w tle | Czas gry | Cierpliwość drużyn | Rewanż |
| --- | --- | ---: | ---: | --- | --- | --- |
| [Publiczne Sites](artifacts/v4/sites-mobile.json) | 3 × 3 | 4 | 10,28 s | 7:07 | 182 do 0 | Tak |
| [Lokalny Colyseus](artifacts/v4/local-mobile.json) | 4 × 4 | 6 | 10,29 s | 7:25 | 214 do 0 | Tak |

W publicznej próbie skrypt na Androidzie przestał sterować psem, gdy w trakcie wyboru psikusa zamknęła się furtka. Wznowiono działanie skryptu w tym samym, nadal działającym meczu. Oznaczenie `reattachedTest` opisuje to zdarzenie. Liczba prób wyboru psikusa nie jest liczbą udanych wizyt. Na obu ekranach zwyciężyły Łapki, a po głosowaniu rozpoczęła się następna partia. Próba lokalna korzystała z pętli zwrotnej Maca i przekierowania portu emulatora.

| Etap | Android, Sites | iOS, Sites | Android, lokalnie | iOS, lokalnie |
| --- | --- | --- | --- | --- |
| Przed startem i początek | [3 × 3](artifacts/v4/sites-android-emu-sklad.png) | [Start](artifacts/v4/sites-ios-sim-park.png) | [4 × 4](artifacts/v4/local-android-emu-sklad.png) | [Start](artifacts/v4/local-ios-sim-park.png) |
| Przerwa | [Park](artifacts/v4/sites-android-emu-park.png) | [Powrót](artifacts/v4/sites-ios-sim-powrot.png) | [Park](artifacts/v4/local-android-emu-park.png) | [Powrót](artifacts/v4/local-ios-sim-powrot.png) |
| Rozgrywka | [Wizyta](artifacts/v4/sites-android-emu-wizyta.png) | [Wizyta](artifacts/v4/sites-ios-sim-wizyta.png) | [Wizyta](artifacts/v4/local-android-emu-wizyta.png) | [Wizyta](artifacts/v4/local-ios-sim-wizyta.png) |
| Wynik | [Android](artifacts/v4/sites-android-emu-wynik.png) | [Safari](artifacts/v4/sites-ios-sim-wynik.png) | [Android](artifacts/v4/local-android-emu-wynik.png) | [Safari](artifacts/v4/local-ios-sim-wynik.png) |
| Rewanż | [Android](artifacts/v4/sites-android-emu-rewanz.png) | [Safari](artifacts/v4/sites-ios-sim-rewanz.png) | [Android](artifacts/v4/local-android-emu-rewanz.png) | [Safari](artifacts/v4/local-ios-sim-rewanz.png) |

## Ilu graczy obsłuży serwer

Na publicznej stronie zweryfikowano jednoczesną grę **20 klientów sieciowych w dwóch pełnych pokojach**. Na osobnym lokalnym serwerze WebSocket sprawdzono 1000 połączeń w 100 pokojach. Są to potwierdzone obciążenia w określonych warunkach. Maksymalna liczba osób w całej usłudze pozostaje otwarta.

### Publiczny Worker i D1

[Próba sieciowa](../scripts/verify-site.ts) odtwarzała polecenia przez HTTPS, bez renderowania w przeglądarce. Klienci próbowali odczytywać stan co 100 ms. Każda 34-sekundowa próba obejmowała limit graczy, ruch, 10 zraszaczy, 20 oznaczeń i 10 udanych psikusów. P95 to czas, w którym mieściło się 95% mierzonych odpowiedzi.

| Pokoje | Polecenia | Średnia aktualizacji na sekundę | P95 odczytu | P95 z poleceniem |
| --- | ---: | ---: | ---: | ---: |
| [Jeden, 10 klientów](artifacts/v4/sites-10.json) | 143 | 8,04 | 214 ms | 229 ms |
| [Dwa jednocześnie, pierwszy](artifacts/v4/sites-20.json) | 124 | 4,95 | 423 ms | 333 ms |
| [Dwa jednocześnie, drugi](artifacts/v4/sites-20.json) | 132 | 5,12 | 403 ms | 289 ms |

Pierwsza próba współbieżnego sterowania ujawniła odpowiedź 503 przy wielu zapisach. Po przegranym wyścigu o wersję zapisu serwer może teraz dodać potwierdzenie obecności, ruch lub wyjście do uporządkowanej kolejki. Powyższe przebiegi po poprawce zakończyły się poprawnie. Odległość od serwera, obciążenie i limity usługi mogą wydłużyć reakcję na kolejne komendy.

### Node.js i Colyseus na komputerze

[Skrypt obciążeniowy](../scripts/load.ts) uruchamia jeden proces serwera z zapisem SQLite oraz oddzielne procesy klientów SDK na tym samym komputerze, z połączeniami przez interfejs lokalny. Każdy klient wysyła pięć poleceń joysticka na sekundę, zmienia kierunek co cztery sekundy i zostawia ostatnią sekundę na potwierdzenia. W pokojach po dziesięciu ludzi każdy pies zaczyna z dwoma zraszaczami i jedną kupą. Nie wliczono renderowania ani opóźnień internetu.

| Pokoje | Klienci | Czas | Potwierdzone polecenia | Aktualizacje na sekundę | P95 potwierdzenia | CPU serwera | Pamięć RSS |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | [100](artifacts/v4/load-100.json) | 30 s | 14 500 | 9,99 | 100 ms | 10% | 152 MiB |
| 30 | [300](artifacts/v4/load-300.json) | 60 s | 88 500 | 10,00 | 101 ms | 19% | 266 MiB |
| 100 | [1000](artifacts/v4/load-1000.json) | 60 s | 295 000 | 10,00 | 100 ms | 35% | 295 MiB |

W tych trzech próbach nie było zerwanych połączeń, odrzuconych komend ani poleceń bez potwierdzenia. Dla każdej serii pokazano najgorszy P95 spośród grup klientów. CPU odpowiada udziałowi czasu procesora serwera względem jednego rdzenia. W próbie z 1000 klientami we wszystkich grupach 99% odstępów między aktualizacjami zmieściło się w 110 ms.

### Sto pokojów z botami

Osobne uruchomienie `pnpm test:load 100 150 3x3x3` objęło **100 klientów sieciowych i 800 botów**. W każdej grze był jeden człowiek z dwoma pomocnikami i dwa zespoły po trzy boty. Serwer wykonywał zwykłe decyzje psów, w tym przejęcia znaków, picie i wejścia przez furtki. Próbę prowadzono przez 150 s, więc objęła również czas po pierwszych wizytach w ogrodach.

W [pierwszym przebiegu](artifacts/v4/load-3x3x3-initial.json) do końca pomiaru zabrakło 24 potwierdzeń z 74 500 wysłanych poleceń, bez zgłoszonych zerwań czy odrzuceń. Wcześniejszy skrypt przesuwał termin kolejnej paczki wraz z opóźnieniami systemowego zegara. W nowej próbie terminy wyznaczono od wspólnego początku pomiaru i dodano licznik oczekujących odpowiedzi. Ostatnie polecenia wysłano po 149,002 s.

W [powtórzonej próbie](artifacts/v4/load-3x3x3.json) potwierdzono wszystkie 74 500 poleceń. Nie było zerwań ani odrzuceń. Klienci otrzymywali średnio 9,98 aktualizacji na sekundę. P95 potwierdzeń wyniósł 100 ms. Proces serwera zużył średnio 9% czasu jednego rdzenia i na końcu zajmował 219 MiB pamięci RSS.

## Płynność renderowania

[Scena kontrolna](../tests/fixtures/stress.ts) odpowiada obecnemu limitowi liczby psów i obron. Jednocześnie porusza się 10 psów, na planszy jest 30 budowli, a na początku również 10 kup. Co cztery sekundy psy zmieniają kierunek. Kamera obejmuje całe osiedle. Po rozgrzewce trwającej 2,4 s mierzymy odstępy między kolejnymi klatkami przez 60 s. Próg w specyfikacji to średnio 30 kl./s.

| Środowisko testowe | Rozmiar w CSS | Średnia kl./s | P95 | P99 | Najdłuższa klatka |
| --- | --- | ---: | ---: | ---: | ---: |
| [Chrome 159.0.8154.113 na Macu](artifacts/v4/performance-chrome.json) | 390 × 844 | 59,89 | 17,9 ms | 18,4 ms | 145,9 ms |
| [WebKit 27.2 na Macu](artifacts/v4/performance-webkit.json) | 390 × 844 | 56,93 | 32 ms | 33 ms | 71 ms |
| [WebView 124 w emulatorze Androida](artifacts/v4/perf-android-emu.json) | 412 × 770 | 59,68 | 18,1 ms | 21 ms | 51,3 ms |
| [Safari w symulatorze iOS](artifacts/v4/perf-ios-sim.png) | 390 × 699 | 51,77 | 31 ms | 32 ms | 42 ms |

Wszystkie cztery próby korzystają z grafiki komputera. Próby na symulatorach uruchomiono kolejno przez [stronę pomiarową](../apps/web/pomiar.html) przy działającym Vite. Wyniki na komputerze uzyskano przez `pnpm test:perf 60 chrome webkit`. Rozdzielczość renderowania może zmienić się automatycznie w trakcie pomiaru. Raporty zapisują początkowy i końcowy współczynnik skali, liczbę aktywnych psów i liczbę budowli.

Podczas [pierwszej próby na iOS](artifacts/v4/perf-ios-sim-zrzut.png) uzyskano 52,15 kl./s, P95 równe 31 ms i jeden odstęp wynoszący 344 ms. W trakcie tej próby pobrano [zrzut sceny pod obciążeniem](artifacts/v4/perf-ios-scena.png). Tabela zawiera drugi pomiar, wykonany bez zapisywania obrazu w trakcie gry. Najdłuższy odstęp wyniósł wtedy 42 ms. Dostępny jest również [ekran wyników Androida](artifacts/v4/perf-android-emu.png).

## Otwarte punkty

- Para fizycznych telefonów z Androidem w Chrome i iOS w Safari pozostaje do sprawdzenia dla tego wydania. Próby na symulatorach nie rozstrzygają zachowania urządzeń przy rzeczywistym przełączaniu Wi-Fi i LTE, nagrzewaniu oraz oszczędzaniu energii. Wcześniejszy wynik Galaxy S21 w Brave dotyczy [poprzednich zasad](odbior-v3.md).
- Wydajność publicznej usługi powyżej 20 jednoczesnych klientów oraz jej długotrwałe działanie pod takim obciążeniem nie były mierzone. Nie można przeliczyć wyników lokalnego WebSocketu bezpośrednio na publiczny serwer HTTPS.
- Skrypty pozwalają odtworzyć typowe akcje i zmierzyć ich skutki. Trudność przy różnych poziomach doświadczenia, współpracę ludzi i skuteczność wspólnego ataku na jeden ogród warto ocenić w kolejnych meczach z graczami.
