# he-is-friendly

**[Zagraj w „On nic nie zrobi!”](https://on-nic-nie-zrobi.brawnyfort.chatgpt.site)** · [Raport z testów](docs/odbior.md) · [Balans botów](docs/balans.md) · [Specyfikacja](SPEC.md)

Prowadzisz psa po trójwymiarowym osiedlu. Oznacz drzewo, otwórz furtkę i porwij kiełbaskę z grilla. Który właściciel najdłużej zachowa cierpliwość? Gra działa bez konta, na telefonie i komputerze z WebGL 2.

<p align="center">
  <img src="docs/artifacts/v4/druzyny.png" alt="Wybór składu 3 na 3 na 3 z dwoma botami po swojej stronie" width="31%">
  <img src="docs/artifacts/v4/sites-park.png" alt="Spacer po parku i znakowanie drzew" width="31%">
  <img src="docs/artifacts/v4/sites-wybor.png" alt="Trzy psikusy w ogrodzie rywala" width="31%">
</p>

## Jak zagrać

1. **Graj z botami** otwiera lokalną grę z jednym rywalem. W **Tryb i drużyny** wybierz od 1 do 9 przeciwników lub przejdź do **Drużyny**. Wolne miejsca wypełnią boty. Po załadowaniu klienta gra lokalna działa również bez serwera pokojów.
2. **Utwórz pokój** otwiera grę z linku. Wybierz limit od 2 do 10 psów łącznie z botami. Domyślne 10 miejsc daje dostęp do wszystkich składów. **Zaproś** udostępnia adres, kod QR i sześć znaków do wpisania przez **Dołącz**. Przykładowy format adresu to `https://on-nic-nie-zrobi.brawnyfort.chatgpt.site/?pokoj=ABC234`.
3. Przed startem gospodarz wybiera **Tryb i drużyny**. W trybie indywidualnym może zostawić pokój dla samych ludzi lub ustawić, do ilu graczy uzupełnić skład. W drużynach każdy może dołączyć do zespołu z wolnym miejscem, a gospodarz może przesunąć lub zamienić graczy. Boty pokazane w podglądzie zajmują pozostałe miejsca dopiero przy rozpoczęciu meczu.
4. Wybierz labradora, chihuahua lub husky, jedną z trzech wylosowanych cech i naciśnij **Gotowe**. Przy pełnym pokoju bez botów w trybie domyślnym ruszy odliczanie. W innych pokojach po zgłoszeniu gotowości przez ludzi gospodarz naciska **Rozpocznij**. Po starcie wracają tylko uczestnicy meczu.

### Drużyny

**Pierwszy mecz z dwoma pomocnikami** możesz zacząć przez **Graj z botami → Tryb i drużyny → Drużyny → 3 × 3 → Wróć do wyboru psa → Gotowe**. Zagracie przeciw trzem botom. Jeśli chcesz połączyć siły ze znajomym i jednym botem, utwórz pokój, wybierz ten sam format i zaproś znajomego do swojej drużyny przed startem.

| Skład | Psów w meczu | Boty w twojej drużynie, gdy grasz samodzielnie |
| --- | ---: | ---: |
| 2 × 2 | 4 | 1 |
| 2 × 2 × 2 | 6 | 1 |
| 2 × 2 × 2 × 2 | 8 | 1 |
| 2 × 2 × 2 × 2 × 2 | 10 | 1 |
| 3 × 3 | 6 | 2 |
| 3 × 3 × 3 | 9 | 2 |
| 4 × 4 | 8 | 3 |
| 5 × 5 | 10 | 4 |

Rozpoznasz swoich po chustach i znacznikach. Dotknij zegara, aby sprawdzić sumę cierpliwości, obejrzeć ogród kolegi lub wybrać rywala. Każdy zachowuje własnego psa, ogród, pieniądze, rozwój i właściciela. Drużyna wspólnie korzysta ze znaków w parku i otwartych furtek. Możesz odbić latarnię kolegi. Ugryzienia, zdolności bojowe i obrona omijają sprzymierzeńców. Kupa spowalnia każdego.

![Trzy drużyny po trzy psy na ekranie wyników](docs/artifacts/v4/sklady.png)

## Pierwszy spacer

- **Oznacz** drzewo, hydrant lub pomnik w parku. Podbiegniesz do celu automatycznie. Każdy ukończony znak kosztuje 20 kropli. **Woda** prowadzi do najbliższego źródła. Za własne znaki dostajesz smaczki co 10 sekund.
- **Latarnia** przy ogrodzie rywala otworzy furtkę po oznaczeniu. Wystarczy jeden znak twojej drużyny w parku. Podczas wizyty rywala możesz odzyskać swoją latarnię przez **Odbij**.
- **Psikus** wymaga dotarcia do celu. Wykopanie dołu odbiera 6 punktów cierpliwości, porwanie kiełbaski 10, a obszczekanie właściciela 14. Po psikusie właściciel wyprasza intruzów i chroni furtkę przez 28 sekund.
- **Kupa** zostaje pod łapami na dowolnej trasie. Kto w nią wejdzie, porusza się o połowę wolniej przez 3 sekundy. Także twój pies po zawróceniu. **Budowa** pozwala stawiać do trzech obron na własnym trawniku i przy znakach drużyny w parku. Wskaż dokładne miejsce na trawie. Dotknij obrony, aby ją ulepszyć lub sprzedać.
- Awans daje wybór premii i skraca działania. Zdolność R odblokowuje się na poziomie 6. W parku czekają wydarzenia i kot Bonifacy. Od 10:00 żarty działają podwójnie. Wygrywa ostatni gracz lub ostatnia drużyna na spacerze. O 12:00 decyduje suma cierpliwości pozostałych właścicieli, przy równej najwyższej sumie jest remis.
- **Rewanż** po zgodzie pozostałych graczy otwiera ponowny wybór psa pod tym samym linkiem. Zachowuje format i strony. Nowy mecz zaczyna się z czystym stanem i innym ziarnem.

![Dziesięć ogrodów na publicznym serwerze](docs/artifacts/v4/sites-10-ui-mapa.png)

## Wyjście i powrót

Po odejściu gospodarza zastępuje go najdłużej obecny połączony gracz. Powrót poprzedniego gospodarza nie odbiera tej roli następcy. Jeśli ktoś traci połączenie w meczu i inni są online, zegar biegnie, a gra rezerwuje miejsce przez 30 sekund. Potem przyznaje walkower w pojedynku albo eliminuje nieobecnego w większym składzie.

Jeśli wszyscy wyjdą przed rozstrzygnięciem, pokój zachowuje stan, w tym pozycje, saldo, budowle i niewybrane premie. Otwórz ponownie link albo wybierz **Wróć** w menu. Pierwszy powracający zostaje gospodarzem i wybiera jedną z opcji.

- **Wznów mecz** przywraca poprzednią rozgrywkę. W pokoju bez botów zegar czeka na powrót co najmniej dwóch nadal grających osób. Pokój z botami rusza po wyborze wznowienia przez pierwszą osobę. Pozostali mają potem 30 sekund na powrót. Bot nie zostaje gospodarzem.
- **Nowy mecz** zastępuje zapis i wraca do wyboru psa. Kod i limit miejsc zostają. Jeżeli wszyscy wyszli przed rozpoczęciem meczu, od razu otwiera się poczekalnia.

Do odzyskania swojego psa użyj tego samego profilu przeglądarki na tym samym urządzeniu. Prywatny klucz zostaje w danych witryny. Samo zaproszenie pozwala wejść do pokoju, a po jego opróżnieniu także zacząć nową grę. Nie daje dostępu do cudzego psa. Wyczyszczenie danych witryny i zakończenie sesji prywatnej mogą uniemożliwić wznowienie. Udostępniaj link osobom, z którymi chcesz grać.

## Sterowanie

| Czynność | Dotyk | Mysz i klawiatura |
| --- | --- | --- |
| Ruch | Joystick lub dotknięcie ziemi | WASD, strzałki lub kliknięcie |
| Oznacz, pij, wejdź do ogrodu, zrób psikusa | Żółty przycisk wskazujący kolejny cel | F |
| Akcje i ustawianie przycisków | Akcje → Ustaw przyciski | X, skróty 1–4 |
| Woda, kupa, budowa | Skróty lub Akcje | V, C, B |
| Ugryzienie | Dotknij rywala w pobliżu | Kliknij rywala |
| Zdolności | Wskaż przycisk i cel albo przeciągnij skrót | Q, E, R i kliknięcie |
| Kamera | Przeciągnij, zbliż dwoma palcami | Przeciągnij, użyj rolki |
| Wróć kamerą do psa | Dotknij portretu | Spacja |
| Anulowanie | Zamknij panel lub ponownie wskaż zdolność | Esc |

Cztery własne skróty zapisują się w tej przeglądarce. **Do budy** wymaga początkowo 1,5 sekundy, a na miejscu pies odzyskuje zdrowie. Menu i ukrycie karty zatrzymują grę lokalną. Po odpadnięciu możesz przewinąć lokalny mecz do rozstrzygnięcia. Online gra trwa również przy otwartym menu. W ustawieniach są wyciszenie i ograniczenie ruchu.

## Rozwój lokalny

Użyj Node.js 24 LTS (minimum 22.13 z wbudowanym `node:sqlite`) oraz pnpm 10.11.0. Z głównego katalogu repozytorium wykonaj

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Otwórz [localhost:5173](http://localhost:5173). Jedno polecenie uruchamia Vite i Colyseus. Vite przekazuje ruch z `/rooms` do portu 2567. Nie trzeba zakładać bazy ani konta. Gra i zasoby są częścią projektu.

**Na telefonie w tej samej sieci Wi-Fi** otwórz sieciowy adres Vite, np. `http://192.168.1.25:5173`, z adresem IP swojego komputera. Utwórz pokój już pod tym adresem, aby kod QR nie wskazywał na `localhost`. Druga osoba skanuje QR albo wpisuje ten sam adres i kod. Sieć musi zezwalać urządzeniom na wzajemne połączenia. Na zwykłym HTTP przeglądarka może ograniczyć systemowe udostępnianie lub kopiowanie. Do gry przez internet użyj publicznej wersji HTTPS.

## Budowanie, testy i pomiary

```sh
pnpm typecheck
pnpm test
pnpm exec playwright install chromium webkit
pnpm test:e2e
pnpm build
pnpm start
```

Po kompilacji serwer podaje klienta i obsługuje pokoje pod [localhost:2567](http://localhost:2567). Testy przeglądarkowe uruchamiają własną wersję produkcyjną na porcie 2581. Uruchom je przed kolejną kompilacją klienta. `GAME_CHROME=1` wybiera zainstalowanego Google Chrome zamiast Chromium dostarczanego przez Playwright.

| Polecenie | Co sprawdza |
| --- | --- |
| `pnpm test:balance 30 --probes --teams` | 1080 symulacji pojedynków i meczów wieloosobowych, w tym 180 z zamianą stron |
| `pnpm test:load 30 60` | 30 pokoi po 10 osób przez 60 s, tylko na lokalnym serwerze testowym |
| `pnpm test:load 100 150 3x3x3` | 100 lokalnych pokoi, każdy z jednym klientem i ośmioma botami w trzech drużynach |
| `pnpm test:perf 60 chrome webkit` | Czasy klatek i obciążenie sceny w dwóch przeglądarkach na komputerze |
| `pnpm test:contrast` | Widoczność znaczników w Chromium z emulacją achromatopsji |
| `pnpm test:crowd http://127.0.0.1:5173` | 10 niezależnych kontekstów Chromium, oznaczenie terenu, osobiste wizyty i wznowienie przez całą grupę |
| `pnpm test:duel http://127.0.0.1:5173` | Mecz dwóch przeglądarek w czasie rzeczywistym przy działającym `pnpm dev` |
| `pnpm test:site https://ADRES-WŁASNEJ-GRY` | Dziesięć sesji, jedenaste wejście oraz zgodność ruchu, zakupów, znaków i psikusów na Sites |

Scena pomiarowa na fizyczny telefon jest dostępna przy `pnpm dev` pod `/pomiar.html`. Zostaw kartę na pierwszym planie na całą minutę. Wynik pokazuje liczbę klatek, czasy i faktyczne obciążenie. Scena nie trafia do kompilacji publicznej. Raporty i zrzuty powstają w [docs/artifacts/v4](docs/artifacts/v4). Zastąp przykładowy adres własnym adresem gry. Skrypty testujące prawdziwe wdrożenie tworzą własne pokoje, dlatego uruchamiaj je tylko na kontrolowanym serwerze.

## Uruchomienie produkcyjne

### Serwer Node.js i Colyseus

Skopiuj [.env.example](.env.example) do `.env` i zmień wartości. W produkcji ustaw `NODE_ENV=production`, `ALLOWED_ORIGINS=https://gra.example.org` i bezwzględną ścieżkę `ROOM_DB_PATH` na trwałym dysku. Możesz podać kilka pełnych źródeł oddzielonych przecinkiem, bez końcowego ukośnika. `PORT` ma pierwszeństwo przed `GAME_PORT`. W systemach z powłoką POSIX uruchom

```sh
pnpm install --frozen-lockfile
set -a
. ./.env
set +a
pnpm build
pnpm start
```

Skieruj HTTPS i WSS na ten sam port serwera. Reverse proxy musi przekazywać `Origin` oraz połączenia WebSocket z nagłówkami `Upgrade` i `Connection`. Włącz `TRUST_PROXY=1` wyłącznie za zaufanym proxy, które ustala adres klienta. `GET /health` zwraca `OK`. Przy osobnej domenie klienta ustaw **przed kompilacją** `VITE_GAME_SERVER_URL=wss://serwer.example.org` i dodaj domenę klienta do `ALLOWED_ORIGINS`. Zmienne `VITE_*` są publiczne.

Jeden proces Node prowadzi mecze w pamięci, zapisuje migawki do SQLite co około 5–6 s i przy wychodzeniu. Po ponownym uruchomieniu serwer korzysta z ostatniego zapisu. Utrata procesu może cofnąć ostatnich kilka sekund. Nie uruchamiaj kilku niezależnych procesów z tym samym zestawem kodów bez wspólnego przydziału pokojów. Domyślny plik przy `pnpm start` to `apps/server/.data/rooms.sqlite`.

### ChatGPT Sites

Publiczne wdrożenie obejmuje klienta i serwer w jednym Workerze. `pnpm build:sites` tworzy `dist/server/index.js` z zasobami gry. Skonfiguruj projekt Sites z bazą D1 powiązaną jako `DB`, migracją [drizzle/0000_rooms.sql](drizzle/0000_rooms.sql), poleceniem budowy `node scripts/build-site.mjs` i wejściem Workera `dist/server/index.js`. Opublikuj wersję z dostępem publicznym. Po wdrożeniu sprawdź `/health` oraz utworzenie i dołączenie z dwóch niezależnych, niezalogowanych przeglądarek.

Wersja Sites bez `VITE_GAME_SERVER_URL` używa żądań HTTPS do `/api/rooms` we własnej domenie. Baza zapisuje stan, kolejność poleceń i skróty kluczy powrotu. Worker odtwarza kroki według zegara serwera i zwraca różnice lub pełny stan. Zmiany składu używają kontroli wersji rekordu. Puste pokoje nie wymagają działających pętli. Zapisy nie mają automatycznego terminu wygaśnięcia, więc trzeba monitorować wielkość bazy i zachować zgodność formatu przy aktualizacjach. Oba warianty serwera mają odrębne bazy i przestrzenie kodów.

## Kod i zasoby

[Menu na telefonie](docs/artifacts/v4/menu.png) · [Drużyny](docs/artifacts/v4/druzyny.png) · [Wybór psa](docs/artifacts/v4/wybor-psa.png) · [Widok z góry na dziesięć ogrodów](docs/artifacts/v4/sites-10-ui-mapa.png)

- [packages/sim](packages/sim/src) zawiera deterministyczną symulację 20 Hz, mapę, trasy, bota i [wersjonowany balans](packages/sim/src/config.ts).
- [packages/protocol](packages/protocol/src) określa schematy Zod poleceń, stanu, zmian i błędów. Serwer wiąże sesję z graczem, sprawdza zasoby, fazę, numer rundy i kolejność komend.
- [apps/web](apps/web/src) łączy Vite, React i Three.js. Modele powstają z geometrii Three.js w kodzie. Zobacz [psy i animacje](apps/web/src/scene/dog.ts), [osiedle](apps/web/src/scene/terrain.ts), [budowle](apps/web/src/scene/props.ts) i [efekty](apps/web/src/scene/tricks.ts). Ikony pochodzą z Lucide, kroje z Fontsource, a krótkie efekty dźwiękowe z Sound i Web Audio. Gra ładuje zasoby lokalnie.
- [apps/server](apps/server/src) zawiera serwer Colyseus, adapter HTTP dla Sites, reguły obecności i zapisów. Serwer WebSocket wysyła podczas gry aktualizacje 10 razy na sekundę. Na Sites odstęp między odpowiedziami zależy od sieci.

Pomiary dla gry 0.2.0 są w [raporcie](docs/odbior.md). [Starszy raport](docs/odbior-v3.md) dotyczy wersji z rekrutacją, w tym wcześniejszego pomiaru na Galaxy S21. Obecna wersja wymaga nowej próby na fizycznych telefonach.
