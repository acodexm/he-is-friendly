# he-is-friendly

**[Zagraj w „On nic nie zrobi!”](https://on-nic-nie-zrobi.brawnyfort.chatgpt.site)** · [Raport z testów](docs/odbior.md) · [Balans botów](docs/balans.md) · [Specyfikacja](SPEC.md)

Trójwymiarowa gra przeglądarkowa po polsku. Broń grilla, przejmuj hydranty i wysyłaj psy na cudze podwórka. Wygrywa właściciel, który najdłużej zachowa cierpliwość. Gra działa bez konta, na telefonie i komputerze z WebGL 2.

<p align="center">
  <img src="docs/artifacts/sites-przygotowanie.png" alt="Własny ogród i pierwsza budowla" width="31%">
  <img src="docs/artifacts/sites-park.png" alt="Pies na alejkach wspólnego parku" width="31%">
  <img src="docs/artifacts/sites-wynik.png" alt="Wynik meczu i przycisk rewanżu" width="31%">
</p>

## Jak zagrać

- **Graj z botem** uruchamia lokalny pojedynek. Po wczytaniu strony można grać nawet przy awarii usługi pokojów. Pierwszy mecz ma trzy wskazówki. Można je pominąć.
- **Utwórz pokój** pozwala wybrać limit od 2 do 10 osób. Domyślnie jest 10 miejsc. Wybierz **Zaproś** i udostępnij link, kod QR albo sześcioznakowy kod pokoju. Adres ma postać `https://on-nic-nie-zrobi.brawnyfort.chatgpt.site/?pokoj=ABC234` (przykładowy kod). Znajomi mogą też wybrać **Dołącz** i wpisać sześć znaków.
- Ustaw nick na ekranie startowym albo w panelu **Gracze**. Wybierz labradora, chihuahua lub husky i jedną ze wspólnych trzech ofert cech. Każdy naciska **Gotowe**. Przy pełnym składzie rusza odliczanie. W mniejszym składzie od dwóch osób gospodarz wybiera **Rozpocznij**. Po starcie wracają tylko uczestnicy tego meczu.
- W pojedynku każdy widzi swój ogród na dole. Przy 3–10 osobach posesje otaczają wspólny park. Każdy gra na własny rachunek. W panelu **Atak** wybierz rywala. Po utracie cierpliwości odpadasz, pozostali grają dalej.
- O 0:30 otwierają się bramy. O 0:40 przychodzi pierwsza wypłata. Wysyłanie psów i oznaczanie obiektów zwiększają dochód. W parku czekają wydarzenia i kot Bonifacy. Od 10:00 żarty kosztują podwójnie. Najpóźniej o 12:00 decyduje pozostała cierpliwość. Przy równym najlepszym wyniku jest remis.
- **Rewanż** po zgodzie pozostałych graczy otwiera ponowny wybór psa pod tym samym linkiem. Nowy mecz zaczyna się z czystym stanem i innym ziarnem.

![Publiczny mecz dziesięciu graczy na Osiedlu Słonecznym](docs/artifacts/sites-10-ui-najazd.png)

## Wyjście i powrót

Po odejściu gospodarza zastępuje go najdłużej obecny połączony gracz. Powrót poprzedniego gospodarza nie odbiera tej roli następcy. Jeśli ktoś traci połączenie w meczu i inni są online, zegar biegnie, a gra rezerwuje miejsce przez 30 sekund. Potem przyznaje walkower w pojedynku albo eliminuje nieobecnego w większym składzie.

Jeśli wszyscy wyjdą przed rozstrzygnięciem, pokój zachowuje stan, w tym pozycje, saldo, budowle i niewybrane premie. Otwórz ponownie link albo wybierz **Wróć** w menu. Pierwszy powracający zostaje gospodarzem i wybiera jedną z opcji.

- **Wznów mecz** przywraca poprzednią rozgrywkę. Czas pozostaje zatrzymany do powrotu co najmniej dwóch nadal grających osób. Inni uczestnicy mają potem 30 sekund na powrót.
- **Nowy mecz** zastępuje zapis i wraca do wyboru psa. Kod i limit miejsc zostają. Jeżeli wszyscy wyszli przed rozpoczęciem meczu, od razu otwiera się poczekalnia.

Do odzyskania swojego psa użyj tego samego profilu przeglądarki na tym samym urządzeniu. Prywatny klucz zostaje w danych witryny. Samo zaproszenie pozwala wejść do pokoju, a po jego opróżnieniu także zacząć nową grę. Nie daje dostępu do cudzego psa. Wyczyszczenie danych witryny i zakończenie sesji prywatnej mogą uniemożliwić wznowienie. Udostępniaj link osobom, z którymi chcesz grać.

## Sterowanie

| Czynność | Dotyk | Mysz i klawiatura |
| --- | --- | --- |
| Ruch, pościg, oznaczanie lub picie | Dotknij ziemi albo celu | Kliknij |
| Kamera | Przeciągnij, zbliż dwoma palcami | Przeciągnij, użyj rolki |
| Wróć kamerą do psa | Dotknij portretu | Spacja |
| Budowa, atak | Dolne przyciski | B, A |
| Zdolności | Dotknij przycisku i celu lub przeciągnij do celu | Q, W, R i kliknięcie |
| Anulowanie | Zamknij panel lub stuknij ponownie zdolność | Escape |

Dotknij budowli, żeby ją ulepszyć lub sprzedać, a licznika smaczków, żeby sprawdzić kolejną wypłatę. **Do budy** wymaga trzech sekund bez ruchu i obrażeń. Umiejętność R odblokowuje się na poziomie 6. Menu wstrzymuje mecz z botem. Online gra trwa również przy otwartym menu. W ustawieniach są wyciszenie i ograniczenie ruchu.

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
| `pnpm test:balance 240 --probes` | 480 przyspieszonych gier z zamianą stron i dodatkowe próby strategii |
| `pnpm test:load 30 60` | 30 pokoi po 10 osób przez 60 s, tylko na lokalnym serwerze testowym |
| `pnpm test:perf 60 chrome webkit` | Czasy klatek i obciążenie sceny w dwóch przeglądarkach na komputerze |
| `pnpm test:contrast` | Widoczność znaczników w Chromium z emulacją achromatopsji |
| `pnpm test:crowd http://127.0.0.1:5173` | 10 niezależnych kontekstów Chromium, ataki na wybrane cele i wznowienie przez całą grupę |
| `pnpm test:duel http://127.0.0.1:5173` | Mecz dwóch przeglądarek w czasie rzeczywistym przy działającym `pnpm dev` |
| `pnpm test:site https://ADRES-WŁASNEJ-GRY` | Dziesięć sesji, jedenaste wejście oraz zgodność zakupów i pozycji na Sites |

Scena pomiarowa na fizyczny telefon jest dostępna przy `pnpm dev` pod `/pomiar.html`. Zostaw kartę na pierwszym planie na całą minutę. Wynik pokazuje liczbę klatek, czasy i faktyczne obciążenie. Scena nie trafia do kompilacji publicznej. Raporty i zrzuty powstają w [docs/artifacts](docs/artifacts). Zastąp przykładowy adres własnym adresem gry. Skrypty testujące prawdziwe wdrożenie tworzą własne pokoje, dlatego uruchamiaj je tylko na kontrolowanym serwerze.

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

Jeden proces Node prowadzi mecze w pamięci, zapisuje migawki do SQLite co około 5–6 s i przy wychodzeniu. Wznowienie korzysta z ostatniego zapisu. Utrata procesu może cofnąć ostatnich kilka sekund. Nie uruchamiaj kilku niezależnych procesów z tym samym zestawem kodów bez wspólnego przydziału pokojów. Domyślny plik przy `pnpm start` to `apps/server/.data/rooms.sqlite`.

### ChatGPT Sites

Publiczne wdrożenie obejmuje klienta i serwer w jednym Workerze. `pnpm build:sites` tworzy `dist/server/index.js` z zasobami gry. Skonfiguruj projekt Sites z bazą D1 powiązaną jako `DB`, migracją [drizzle/0000_rooms.sql](drizzle/0000_rooms.sql), poleceniem budowy `node scripts/build-site.mjs` i wejściem Workera `dist/server/index.js`. Opublikuj wersję z dostępem publicznym. Po wdrożeniu sprawdź `/health` oraz utworzenie i dołączenie z dwóch niezależnych, niezalogowanych przeglądarek.

Wersja Sites bez `VITE_GAME_SERVER_URL` używa żądań HTTPS do `/api/rooms` we własnej domenie. Baza zapisuje stan, kolejność poleceń i skróty kluczy powrotu. Worker odtwarza kroki według zegara serwera i zwraca różnice lub pełny stan. Zmiany składu używają kontroli wersji rekordu. Puste pokoje nie wymagają działających pętli. Zapisy nie mają automatycznego terminu wygaśnięcia, więc trzeba monitorować wielkość bazy i zachować zgodność formatu przy aktualizacjach. Oba warianty serwera mają odrębne bazy i przestrzenie kodów.

## Kod i zasoby

[Menu na komputerze](docs/artifacts/menu.png) · [Menu na telefonie](docs/artifacts/menu-telefon.png) · [Wybór psa](docs/artifacts/wybor-psa.png) · [Widok z góry na dziesięć ogrodów](docs/artifacts/mapa-10.png)

- [packages/sim](packages/sim/src) zawiera deterministyczną symulację 20 Hz, mapę, trasy, bota i [wersjonowany balans](packages/sim/src/config.ts).
- [packages/protocol](packages/protocol/src) określa schematy Zod poleceń, stanu, zmian i błędów. Serwer wiąże sesję z graczem, sprawdza zasoby, fazę, numer rundy i kolejność komend.
- [apps/web](apps/web/src) łączy Vite, React i Three.js. Modele powstają z geometrii Three.js w kodzie. Zobacz [psy i animacje](apps/web/src/scene/dog.ts), [osiedle](apps/web/src/scene/terrain.ts), [budowle](apps/web/src/scene/props.ts) i [efekty](apps/web/src/scene/tricks.ts). Ikony pochodzą z Lucide, kroje z Fontsource, a krótkie efekty dźwiękowe z Sound i Web Audio. Gra ładuje zasoby lokalnie.
- [apps/server](apps/server/src) zawiera serwer Colyseus, adapter HTTP dla Sites, reguły obecności i zapisów. Serwer WebSocket wysyła podczas gry aktualizacje 10 razy na sekundę. Na Sites odstęp między odpowiedziami zależy od sieci.

Na fizycznym **Samsungu Galaxy S21** w Brave scena z 72 psami i 24 budowlami osiągnęła [średnio 59,92 kl./s przez minutę](docs/artifacts/perf-galaxy-s21.json). W osobnej próbie telefon rozegrał [publiczny mecz i rozpoczął rewanż](docs/odbior.md#fizyczny-samsung-galaxy-s21-i-webkit-na-macu). Pozostałe wyniki, ograniczenia pomiarów i otwarte punkty opisuje [raport](docs/odbior.md).
