# On nic nie zrobi! 🐾

*Spokojnie, on się chce tylko bawić.*

Specyfikacja dla Codex • MVP 0.1 • roboczy tytuł angielski „He's Friendly!”

## Aktualizacja 0.2.0 z 31 grudnia 2026

Poniższa zmiana zasad ma pierwszeństwo przed pierwotnym opisem MVP. Sekcje 1–13 zachowano jako materiał źródłowy.

- Każdy gracz prowadzi jednego psa. Usunięto rekrutację, armie i automatyczne gryzienie rywali. Gracz oznacza punkt w parku, przejmuje latarnię i osobiście robi psikusa w ogrodzie. Odbicie latarni wyrzuca intruzów. Przy rozliczaniu w tym samym kroku pierwszeństwo ma obrona.
- Po odliczaniu park jest otwarty. Bot nie ściga gracza i przed pierwszą wizytą daje czas na naukę. Budowa jest opcjonalna. Obrony można rozstawić swobodnie w ogrodzie lub w zasięgu znaku drużyny w parku. Kupa zostaje pod łapami w dowolnym miejscu i działa także na właściciela oraz jego drużynę.
- Joystick, WASD i strzałki pozwalają biec w dowolnym kierunku. Dotyk i kliknięcie prowadzą do celu. Kamera podąża za psem. Cztery przypisania akcji zapisują się w przeglądarce. Poziomy skracają akcje.
- W meczu bierze udział od 2 do 10 psów. Można grać przeciw 1–9 botom lub w równych drużynach. Obsługiwane są dwie drużyny po 2–5 psów, trzy po 2 lub 3 psy oraz cztery lub pięć po 2 psy. Boty uzupełniają wolne miejsca dopiero przy starcie. Jeden człowiek może grać z nimi także w pokoju online.
- Sojusznicy dzielą dostęp do terenu i furtek. Gospodarz wybiera skład. Gracze zmieniają drużynę przed startem. Wygrywa ostatni zespół na spacerze lub zespół z największą sumą pozostałej cierpliwości po 12 minutach.
- Publiczny link pokoju zachowuje limit i stan meczu. Po wyjściu gospodarza zastępuje go obecny człowiek z najdłuższym stażem. Wyjście wszystkich ludzi usypia pokój. Pierwszy wracający wybiera wznowienie lub nową grę. Do odzyskania własnego psa trzeba zachować klucz przeglądarki.

[Instrukcja gry](README.md) · [Parametry i próby balansu](docs/balans.md) · [Weryfikacja](docs/odbior.md)

## 1. Zadanie dla Codex

Zbuduj grywalną grę przeglądarkową 3D po polsku. Dwie osoby otwierają link na swoich telefonach, wybierają psy i grają przeciw sobie. Jedna osoba może od razu zagrać z botem. Każdy mecz zaczyna się od zera. Wygrywa gracz, którego właściciel dłużej wytrzyma zamieszanie na osiedlu.

Najpierw sprawdź repozytorium i jego instrukcje. Zachowaj istniejący kod i konwencje, jeśli pasują do zadania. W pustym repozytorium załóż projekt zgodnie z sekcją 10. Przejdź kolejno przez etapy z sekcji 11. Po każdym uruchom testy i zachowaj działającą wersję. Kontynuuj do spełnienia kryteriów odbioru. Makieta menu i animacja przykładowego meczu nie wystarczą.

**Najważniejsza decyzja gracza** brzmi „Czy zostać w domu i obronić grilla, czy pobiec po hydrant, zanim zajmie go sąsiad?”. Druga decyzja dotyczy pieniędzy. Atak zwiększa przyszły dochód, a obrona pozwala dotrwać do kolejnej wypłaty.

**Scena, którą gra ma umożliwić.** Rywal wysyła szybką watahę. Twoja wyrzutnia rzuca piłkę w bok, psy skręcają prosto pod zraszacz. Następnym razem rywal wysyła najpierw husky, który wyłącza wyrzutnię. Musisz wrócić z parku albo poświęcić cierpliwość właściciela.

Wiążące są zakres MVP, zasady uczciwej rywalizacji, pełna obsługa dotykiem i wspólna symulacja. Wszystkie liczby, wybór pierwszych ras i szczegóły niewynikające z koncepcji są propozycją do testów. Trzymaj je w jednej wersjonowanej konfiguracji. Zapisuj powód każdej zmiany balansu.

## 2. Zakres i przebieg sesji

1. Ekran startowy pokazuje żywą scenę osiedla, tytuł, wyciszenie i trzy główne akcje „Graj z botem”, „Utwórz pokój”, „Dołącz”. Bez obowiązkowego konta w grze. Zaproponuj edytowalny nick.
2. Pokój mieści dwie osoby. Udostępnij link, kod i QR. Link prowadzi wprost do właściwego pokoju. Pokaż czytelny błąd dla kodu błędnego, wygasłego lub pełnego pokoju.
3. Każdy wybiera rasę i jedną z trzech wylosowanych cech. Obie strony otrzymują te same propozycje cech. Można wybrać tę samą rasę. Po zatwierdzeniu przez obu graczy następuje wspólne odliczanie 3 s. Bot jest gotowy od razu.
4. Od 0:00 do 0:30 trwa przygotowanie. Pozwól budować, przesuwać kamerę i poruszać się po własnej posesji. Otwórz bramy i włącz dochód, przejmowanie oraz ataki o 0:30. Pierwsza wypłata o 0:40.
5. Docelowy mecz trwa od 8 do 12 minut. Jeden zegar symulacji steruje falami, zdarzeniami i wynikiem. W pojedynku online otwarcie menu lub wybór ulepszenia nie zatrzymuje czasu.
6. Przy 0 punktów cierpliwości właściciel zabiera psa i kończy mecz. Dla obu stron rozlicz wszystkie skutki tego samego kroku przed ustaleniem wyniku. Jednoczesne osiągnięcie zera daje remis.
7. O 10:00 przyjeżdża weterynarz. Od tej chwili jednostki odbierają podwójną cierpliwość. O 12:00 wygrywa wyższa pozostała cierpliwość. Równa wartość oznacza remis.
8. Wynik pokazuje przyczynę zakończenia, cierpliwość obu stron, liczbę skutecznych wtargnięć, zdobyte smaczki i poziomy. Dostępne są „Rewanż” i „Wyjdź”. Po obustronnej zgodzie wróć do wyboru psa w tym samym pokoju. Nowy mecz losuje nowe ziarno i czyści cały dotychczasowy stan rozgrywki.

## 3. Mapa „Osiedle Słoneczne”

Zbuduj symetryczną planszę, której dłuższa oś biegnie w pionie. Każdy gracz widzi swoją posesję na dole dzięki obrotowi kamery, a serwer używa jednego układu współrzędnych. Zachowaj identyczne odległości do spornych punktów. Przykładowy układ ma 13 × 29 pól. Jedno pole to jednostka odległości.

* Na obu końcach stoją dom, buda, miska z wodą, leżak właściciela i grill. Przed nimi znajduje się ogród z wejściem od strony parku. Wydziel po 12 pól pod obronę na co najmniej trzech rzędach. Pozostaw miejsce na co najmniej dwie różne trasy.
* Pośrodku znajduje się park z alejkami, fontanną do picia, czterema drzewami, dwiema latarniami, dwoma hydrantami i jednym spornym pomnikiem. Bonifacy pojawia się obok pomnika.
* Bohater może wejść do parku i do swojego ogrodu. Wrogi ogród atakują wyłącznie wysłane jednostki. Ograniczenie eliminuje blokowanie punktu odrodzenia i utrzymuje rolę obrony.
* Wyślij rekrutów alejką z własnej bramy przez park do bramy przeciwnika, potem do leżaka. Na otwartej przestrzeni można ich przechwycić. Nie blokują drogi innym psom. Zaznacz przewidywany przebieg trasy w trybie budowy.
* Przed każdą budową przelicz trasę od wejścia do leżaka. Odrzuć ruch bez pobrania opłaty, jeśli zamyka drogę, pole jest zajęte albo stoi na nim pies. Po zatwierdzeniu zaktualizuj trasy także dla psów już w ogrodzie. Żaden pies nie może zostać uwięziony. Przy remisie tras stosuj stałą kolejność względem osi posesji.

## 4. Ekonomia, terytorium i walka

**Start** obejmuje 200 smaczków, 100 cierpliwości, pełne zdrowie, 100 energii, 100 jednostek pęcherza, poziom 1 i brak budowli. Wybór cechy jest bezpłatny.

**Wypłata co 10 s** wynosi 25 smaczków plus bonus za rekrutację plus dochód z aktualnie oznaczonych obiektów. Drzewo daje 2, latarnia 3, hydrant 5, pomnik 10. Pokaż na żądanie rozbicie następnej wypłaty. Dochód z rekrutacji rośnie do 60 na wypłatę i zeruje się przy rewanżu. Nie przyznawaj go za jednostki neutralne. Brak ujemnych sald.

**Oznaczanie.** Dotknięcie obiektu wysyła psa na odległość 1 pola. Po 2 s nieprzerwanej akcji pobierz 25 jednostek pęcherza i zmień właściciela obiektu. Ruch lub otrzymanie obrażeń przerywa akcję bez kosztu. Oznaczenie własnego obiektu nic nie daje. Jednoczesna próba dwóch psów w zasięgu wstrzymuje postęp obu do rozstrzygnięcia sporu. Pęcherz odnawia się o 1 na sekundę. Picie z miski lub fontanny przez 3 s uzupełnia go do pełna.

**Walka.** Bohater sam atakuje najbliższy wrogi cel w zasięgu 1,5 pola raz na sekundę. Dotknięcie przeciwnika zleca pościg i nadaje mu priorytet. Ruch na ziemię przerywa pościg. Zwykłe jednostki biegną do celu, nie atakują bohatera. Wieże celują w psa, któremu zostało najmniej drogi do leżaka. Energia wraca o 5 na sekundę, przy budzie dwa razy szybciej. Tam też wraca 10% maksymalnego zdrowia na sekundę.

**Powrót.** Przycisk „Do budy” uruchamia powrót po 3 s skupienia. Ruch lub obrażenia przerywają go. Pokonany bohater odpoczywa 8 s, po czym wraca przy budzie z pełnym zdrowiem i energią. Poziom zachowuje. W tym czasie można budować i rekrutować. Pokonane psy odpoczywają lub uciekają, bez krwi i śmierci na ekranie.

**Wtargnięcie.** Jednostka przy leżaku wykonuje jeden żart, np. porywa kiełbasę, przewraca grill lub kopie dół. Tylko raz odejmuje cierpliwość i znika z symulacji. Reakcja właściciela zmienia się po przekroczeniu progów 75, 50, 25 i 10. Przykładowe kwestie to „Czyj to pies?!” i „Dzwonię po straż miejską!”. Animacja nie opóźnia naliczenia wyniku.

## 5. Atak i obrona

W poniższych tabelach HP oznacza zdrowie, a szybkość podano w polach na sekundę. Każda udana rekrutacja kosztuje smaczki, trwale podnosi dochód na czas meczu i wysyła jednego psa. Maksymalnie 30 aktywnych rekrutów na stronę. Po osiągnięciu limitu wyłącz zakup z wyjaśnieniem. Bez automatycznych zakupów.

| Rekrut | Koszt | Dochód | HP | Szybkość | Utrata cierpliwości | Zachowanie |
| - | - | - | - | - | - | - |
| Szczeniak | 20 | +2 | 32 | 1,6 | 3 | Tani zwiad |
| York | 40 | +4 | 45 | 2,8 | 5 | Szybko mija obronę |
| Labrador | 90 | +7 | 130 | 1,4 | 9 | Usuwa pierwszą napotkaną kupę bez spowolnienia |
| Husky | 120 | +8 | 100 | 1,6 | 10 | Raz przy podejściu na 3 pola wyłącza najbliższą aktywną wieżę na 4 s |
| Buldog | 150 | +10 | 260 | 1,0 | 15 | Osłania szybsze psy wysokim HP |

Od 1:00 co 30 s przy obu bramach ogrodów pojawia się symetryczna fala neutralna. Początkowo to dwa szczeniaki. Co pełne 2 minuty od początku meczu dodaj jednego yorka, maksymalnie cztery. Neutralni zagrażają tylko przypisanej posesji. Wyświetl ostrzeżenie 5 s wcześniej.

| Obrona | Koszt | Reguła podstawowa | Ulepszenie |
| - | - | - | - |
| Kupa | 20 | Pułapka na trasie, spowalnia o 50% na 3 s, znika po aktywacji | Dwa użycia |
| Wyrzutnia piłek | 70 | Co 7 s odciąga do 3 psów w promieniu 3 pól na 2 s do dostępnego pola obok trasy | Do 5 psów |
| Zraszacz | 80 | Co 1 s zadaje 10 obrażeń wszystkim w promieniu 2 pól | 16 obrażeń |
| Kot na płocie | 100 | Co 6 s zatrzymuje do 2 psów w promieniu 3 pól na 2 s | Do 3 psów |
| Babcia na balkonie | 150 | Co 1 s rzuca kapciem za 25 obrażeń w promieniu 4 pól | 40 obrażeń |

Tylko kupa leży na przechodnim polu. Pozostałe konstrukcje blokują swoje pole. Jedno ulepszenie kosztuje tyle, ile postawienie obiektu. Sprzedaż za połowę wydanej kwoty, zaokrągloną w dół, dotyczy istniejących konstrukcji. Po odciągnięciu lub zatrzymaniu pies uzyskuje 3 s odporności na oba efekty. Nie pozwól na nieskończone zapętlenie ruchu.

## 6. Bohaterowie i rozwój

Sterowanie obejmuje dwie aktywne zdolności i jedną specjalną od poziomu 6. Pierwsza kosztuje 20 energii i odnawia się 6 s, druga 30 i 10 s, specjalna 50 i 45 s. Nie pobieraj energii bez prawidłowego celu. Efekty obszarowe dotyczą wrogów. „Wrogowie” obejmują wrogiego bohatera, atakujące psy i aktywnego bossa. Skróty odnoszą się do klawiatury.

### Labrador • 260 HP • atak 20 • szybkość 2,7

* Pasywnie odzyskuje 10 HP po pokonaniu jednostki.
* Q „Oddaj to!” zadaje 40 obrażeń wskazanemu celowi w promieniu 2 pól i leczy za 20.
* W „Tarzanko” przetacza psa do 3 pól w wybranym kierunku, zatrzymuje się przed przeszkodą i odrzuca napotkanych wrogów o 1 pole.
* R „Ktoś otworzył lodówkę” daje przez 8 s o 40% większą szybkość i obrażenia podstawowe oraz regenerację 10 HP na sekundę.

### Chihuahua • 150 HP • atak 28 • szybkość 3,5

* „Kompleks Napoleona” dodaje 20% obrażeń podstawowych przeciw celom z większym maksymalnym HP.
* Q „Atak na kostki” doskakuje do wskazanego celu w promieniu 3 pól i zadaje 50 obrażeń.
* W „Darcie mordy” ogłusza na 1 s w promieniu 2 pól.
* R „Uwolnienie demona” powiększa wizualnie psa na 6 s, podwaja szybkość ataku i zapewnia tymczasową osłonę 60 HP.

### Husky • 195 HP • atak 22 • szybkość 3,1

* „Selektywny słuch” skraca czas kontroli o połowę.
* Q „Ałuuu” wysyła stożek o kącie 60° i długości 4 pól, zadaje 35 obrażeń i spowalnia o 30% na 2 s.
* W „Nie idę” daje 2 s niewrażliwości w bezruchu. W tym czasie pies nie atakuje i nie oznacza terenu.
* R „Koncert osiedlowy” zatrzymuje wszystkie wrogie jednostki na 3 s, wrogiego bohatera na 1 s. Wycie widać także bez dźwięku.

### Cechy i doświadczenie

Pula startowa cech obejmuje Łakomczucha (+25% leczenia), Agresora (+15% ataku podstawowego i o 10% mniej HP), Tchórza (+35% szybkości poniżej 30% HP), Śpiocha (powrót po pokonaniu w 6 s), Maminsynka (+25% ataku podstawowego we własnym ogrodzie) i Kleptomana (+2 smaczki za skuteczne wtargnięcie).

Przyznaj graczowi 10 XP za obronę przed jednostką, również przez wieżę, 15 XP za wtargnięcie, 20 XP za przejęcie obiektu, 50 XP za pokonanie bohatera i 80 XP za bossa. Za ten sam obiekt można dostać XP raz na 30 s. Jeden skutek nalicza nagrodę raz. Na każdy awans potrzeba 100 XP. Zachowaj nadwyżkę. Maksymalny poziom to 15. Każdy awans zwiększa maksymalne i bieżące zdrowie o 8 oraz atak o 2.

Na każdym awansie daj wybór jednego z trzech różnych, jeszcze niewybranych ulepszeń. Wylosowane propozycje pozostają dostępne do decyzji. Jeśli wpadnie kolejny awans, ustaw go w kolejce. Pasek „Wybierz bonus” można zwinąć. Losowanie wykonuje symulacja. Premie procentowe tego samego rodzaju sumują się względem wartości bazowej.

### Pierwszych 20 ulepszeń

1. **Zoomies** daje 12% więcej szybkości ruchu.
2. **Pojemny bak** podnosi limit pęcherza o 50 i uzupełnia go o 50.
3. **Zapas energii** podnosi limit energii o 30 i uzupełnia ją o 30.
4. **Twarda skóra** daje 40 maksymalnego i bieżącego HP.
5. **Ostre zęby** dodają 15% do ataku podstawowego.
6. **Aport** wydłuża zasięg ataku o 0,5 pola.
7. **Dobra kondycja** dodaje 2 energii na sekundę.
8. **Krótka drzemka** skraca powrót po pokonaniu o 2 s, minimum 4 s.
9. **Szybkie znakowanie** skraca oznaczanie do 1 s.
10. **Podwójna porcja** dodaje 5 smaczków do każdej wypłaty.
11. **Zielony rewir** daje 1 dodatkowy smaczek za każde posiadane drzewo na wypłatę.
12. **Hydraulik** daje 3 dodatkowe smaczki za każdy posiadany hydrant na wypłatę.
13. **Złota rączka** obniża koszt budowy o 15%, zaokrąglając cenę w górę.
14. **Wyprzedaż** zwiększa zwrot ze sprzedaży do 75% faktycznie wydanej kwoty.
15. **Celny kapeć** dodaje 1 pole zasięgu babci.
16. **Mokra robota** zwiększa obrażenia zraszaczy o 30%.
17. **Nowa piłka** skraca przerwę między strzałami wyrzutni o 2 s.
18. **Wataha** zwiększa HP nowo wysyłanych szczeniaków o 50%.
19. **Wyścigi** przyspieszają nowo wysyłane yorki o 20%.
20. **Ostatni kęs** przy pierwszym spadku cierpliwości do wartości od 1 do 20 przywraca 10 punktów, raz na mecz.

## 7. Park, boss i wydarzenia

**Kot Bonifacy** pojawia się raz o 4:00. Ma 450 HP. Odpowiada atakującym bohaterom za 15 obrażeń co sekundę w promieniu 3 pól. Wraca do pomnika po utracie celu. Przy 0 HP wskakuje na drzewo. Ostatni trafiający gracz otrzymuje XP oraz pomoc kota. Bonifacy przez 30 s działa przy własnej bramie zwycięzcy jak podstawowy kot na płocie, bez zajmowania pola. Przy jednoczesnym ostatnim trafieniu rozstrzyga większy łączny wkład, przy równym wkładzie obaj otrzymują po 40 XP bez pomocy kota.

Od 1:30 co 90 s do rozpoczęcia dogrywki uruchamiaj zdarzenie. Zapowiedz je obu graczom 5 s wcześniej. Tasuj po trzy bez powtórki na styku cykli. Stosuj symetryczne pozycje i identyczny czas dla obu stron.

* **Ulewa** neutralizuje oznaczenia wszystkich drzew, a przez 15 s zwiększa regenerację pęcherza dwukrotnie.
* **Grill** rozkłada w parku cztery kiełbaski na 20 s. Wejście w zasięg 0,6 pola daje 15 smaczków i 20 HP. Jedna sztuka znika po jednym odbiorze. Przy równoczesnym odbiorze podziel nagrodę po połowie, zaokrąglając w dół.
* **Wiewiórka** przebiega przez środek parku. Rekruci obu graczy w odległości do 3 pól od niej ruszają w pościg na 3 s, potem wracają na trasę. Każdy pies reaguje tylko raz na dane zdarzenie.

## 8. Telefon, komputer i czytelność

Projektuj najpierw dla pionowego telefonu od 360 × 640 pikseli CSS. Obsłuż także poziom, zmianę orientacji w meczu i komputer. Bez wymuszania obrotu urządzenia. Weź pod uwagę wcięcia, dolny pasek systemowy i dynamiczną wysokość przeglądarki. Użyj całego ekranu gry. Nie dodawaj strony marketingowej.

* Na górze umieść cierpliwość obu właścicieli, zegar, smaczki i kwotę następnej wypłaty. Przy psie pokaż HP, energię i pęcherz. Na dole zapewnij dostęp kciukiem do portretu z poziomem, Q, W, R, budowy, ataku i powrotu. Dopuszczalne dwa rzędy. Pola dotyku mają minimum 48 × 48 pikseli CSS.
* Dotknięcie ziemi wyznacza ruch, a dotknięcie celu oznacza atak lub interakcję. Przeciągnięcie przesuwa kamerę, gest dwoma palcami zmienia zoom. Dotknięcie portretu centruje kamerę. Wskaźnik najazdu poza kadrem przenosi widok na własną bramę.
* Zdolności kierunkowe i celowane obsłuż przez wybór zdolności i tapnięcie celu lub przeciągnięcie z przycisku. Pokaż zasięg i anulowanie. Zdolności bez celu uruchamiaj jednym dotknięciem. Nigdy nie wykonuj akcji świata pod panelem. Po przeciągnięciu lub geście dwóch palców nie wydawaj komendy ruchu.
* Budowa pozwala wskazać pole i wybrać obiekt w dolnym panelu. Widoczne są zasięg, koszt, podgląd trasy oraz powód odmowy. Dotknięcie budowli otwiera ulepszenie i sprzedaż. „Atak” pokazuje jednostki, ceny, wzrost dochodu i automatyczny cel w 1v1. Zakup od razu wysyła psa.
* W przeglądarce na komputerze wspieraj mysz, rolkę, Q/W/R, B do budowy, A do ataku, spację do centrowania i Escape do anulowania. Żadna funkcja nie wymaga najechania kursorem ani klawiatury.
* Odróżniaj strony jednocześnie kolorem, symbolem i obrysem, np. koło z łapą i romb z kością. Własność latarni, stan pułapki, gotowość zdolności i nieprawidłowe pole dają się rozpoznać w skali szarości. Dodaj czytelne liczby i ikony. Nie polegaj wyłącznie na czerwieni i zieleni.
* Pierwszy mecz z botem uczy przez trzy krótkie wskazówki znikające po wykonaniu czynności „Postaw zraszacz”, „Oznacz drzewo”, „Wyślij szczeniaka”. Wskazówki można pominąć. Nie zasłaniaj pola gry.

## 9. Oprawa i wydajność

Zbuduj w Three.js oryginalną ruchomą makietę polskiego osiedla. Kamera ortograficzna patrzy pod kątem około 45°. Widać bloki z praniem na balkonach, trzepak, chodniki z płyt, krzywe płoty, miski i grille. Czytelność trasy i sylwetek ma pierwszeństwo przed dekoracją. Przesłaniające obiekty wygaszaj.

Psy mają duże głowy, małe łapy, pracujące podczas biegu uszy i ogony. Labrador ma szeroki pysk i opadające uszy, chihuahua sterczące uszy i drobny tułów, husky wyraźną maskę. Pokaż chód, atak, znakowanie, picie i odpoczynek. Nie zostawiaj gołych brył zastępujących postacie w wersji odbiorowej. Zapewnij krótkie efekty dźwiękowe po interakcji użytkownika, wyciszenie i ograniczenie ruchu. Każdy ważny komunikat ma odpowiednik wizualny.

Cel na Pixelu 6 i iPhonie 14 lub porównywalnym sprzęcie to przynajmniej 30 klatek/s przez 60 s sceny z 60 rekrutami, neutralną falą i 24 budowlami. Zmierz czasy klatek i opisz sprzęt. Ogranicz rozdzielczość renderowania, cienie i cząstki na wolniejszych urządzeniach. Współdziel geometrię i materiały. Po pięciu rewanżach liczba aktywnych pętli, połączeń i nasłuchów ma wracać do poziomu z pierwszego meczu.

## 10. Architektura i sieć

W nowym projekcie użyj TypeScript i pnpm workspaces. Poniższe katalogi opisują odpowiedzialności. Przy istniejącym projekcie dopasuj układ do repozytorium.

* `packages/sim` zawiera czystą symulację, zegar, konfigurację balansu, mapę, wyszukiwanie ścieżek, generator z ziarnem i bota. Bez Reacta, Three.js, DOM, sieci, czasu systemowego i losowań poza generatorem. Stały krok 20 razy na sekundę. Ten sam ciąg komend i ziarno muszą odtworzyć wynik. Logikę ruchu oddziel od animacji.
* `packages/protocol` zawiera wersjonowane typy i walidację komend, stanu i błędów. Komendy obejmują ruch, wybór celu, interakcję, zdolność, budowę, ulepszenie, sprzedaż, rekrutację, wybór bonusu, powrót i rewanż.
* `apps/web` to Vite, React, Three.js i opcjonalnie Zustand do interfejsu. Renderuj scenę poza cyklem aktualizacji Reacta. W trybie solo uruchamiaj lokalnie tę samą symulację, bez zależności od usługi multiplayer. Po załadowaniu klienta awaria serwera pokojów nie blokuje gry z botem.
* `apps/server` to domyślnie Node.js i Colyseus. Jeden pokój prowadzi jeden autorytatywny mecz. Przechowuj stan w pamięci na czas sesji. MVP nie wymaga Supabase ani trwałych kont. Dane protokołu i symulacji mają pozwolić wymienić transport bez przepisywania gry.

### Zasady multiplayera

1. Klient wysyła intencję i kolejny numer komendy. Serwer wiąże połączenie z graczem, sprawdza fazę, współrzędne, własność, zasoby, limity, zasięgi i czasy odnowienia. Odrzuca duplikaty oraz błędne komendy z przyczyną. Klient nie ustala wyniku, kosztów ani stanu innego gracza.
2. Przesyłaj stan lub zmiany początkowo 10 razy na sekundę. Interpoluj ruch między aktualizacjami. Natychmiast pokazuj lokalne potwierdzenie dotknięcia. Po odrzuceniu usuń podgląd. Zegar i wynik obu klientów wynikają z danych serwera.
3. Po utracie sieci pokaż status i automatycznie ponawiaj połączenie. Rezerwuj miejsce na 30 s dla tej samej sesji. Meczu nie zatrzymuj. Po powrocie prześlij pełny aktualny stan, w tym niewybrane bonusy. Po przekroczeniu limitu przyznaj walkower obecnemu graczowi. Przy braku obu graczy zamknij opuszczony pokój po wygaśnięciu obu rezerwacji.
4. Kod pokoju służy wyłącznie do dołączenia. Nie ujawniaj w linku ani logach prywatnego tokenu powrotu. Ogranicz częstość wiadomości i tworzenia pokojów. Wyświetlaj nick jako tekst, limit 20 znaków. Usuń pusty pokój i jego timery.
5. Bot korzysta z tych samych komend, zasobów, widocznych informacji, zasięgów i limitów. Co około sekundę ocenia zagrożenie bramy, inwestuje w obronę, przejmuje punkty, pije, wybiera ulepszenia i wysyła psy. Bez darmowych zasobów. Ma zagrać pełny mecz bez interwencji człowieka.

### Docelowe uruchomienie na ChatGPT Sites

Na początku projektu sprawdź minimalnym testem możliwość otwarcia pokoju i wymiany komend przez dwóch klientów w docelowym środowisku. Zweryfikuj dostępność transportu, zasady połączeń zewnętrznych oraz dostęp zaproszonego gracza. Nie zakładaj obsługi długotrwałego procesu Node.js ani WebSocket na podstawie samego uruchomienia strony.

Preferuj klienta na Sites. Jeśli środowisko wymaga osobnego serwera rozgrywki, skonfiguruj jego publiczny adres przez `VITE_GAME_SERVER_URL` i użyj WSS w produkcji. Nie umieszczaj sekretów w kliencie. Dostarcz instrukcję uruchomienia serwera, konfigurację dozwolonych źródeł i przykładowy plik środowiska. Jeśli bezpieczny transport z Sites okaże się niedostępny, zachowaj działający wariant solo na Sites i pełne 1v1 lokalnie, udokumentuj konkretną przeszkodę oraz wykonalną alternatywę hostingu. Nie uznawaj wówczas odbioru online na Sites za zakończony. Nie zastępuj drugiego gracza botem bez jego wiedzy.

## 11. Kolejność prac

1. **Uruchomienie i ryzyko sieciowe.** Zapewnij jedno polecenie startowe klienta oraz serwera. Połącz dwie niezależne sesje, sprawdź wspólny zegar, jedną komendę ruchu i powrót po rozłączeniu. Sprawdź drogę wdrożenia na Sites przed dopracowaniem grafiki.
2. **Pierwszy pełny mecz.** Zaimplementuj mapę, ruch, jednego bohatera, oznaczanie, dochód, rekrutację, jedną wieżę, bota, cierpliwość, wynik i rewanż. Rozegraj mecz na widoku telefonu od menu do wyniku.
3. **Pełne 1v1.** Podłącz symulację do pokoi. Zweryfikuj brak podwójnych zakupów, wspólny wynik, wznowienie i rewanż. Obsłuż błędy z obu stron.
4. **Pełna zawartość.** Dodaj pozostałe rasy, obronę, rekrutów, cechy, ulepszenia, Bonifacego i trzy wydarzenia. Dopracuj modele, animacje, efekty, sterowanie i wydajność.
5. **Odbiór.** Przeprowadź poniższe testy. Dołącz README po polsku, opis konfiguracji, uruchomienia z telefonu, testów, wdrożenia i znanych ograniczeń. Podaj adres działającego wdrożenia, jeśli powstało. W raporcie rozróżnij wynik zmierzony, emulację i rzeczywiste urządzenie.

## 12. Kryteria odbioru

W świeżym repozytorium udostępnij polecenia `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` i `pnpm build`. W istniejącym repozytorium opisz odpowiedniki. Testy czasu wykonuj przez kontrolowane przyspieszenie symulacji, bez udostępniania graczom komend testowych.

### Testy automatyczne

* [ ] To samo ziarno i zapis komend dają identyczny stan końcowy lokalnie i na serwerze. Odbicie stron nie daje przewagi w długości tras.
* [ ] Przykład ekonomii przy braku innych działań i bonusów. Z 200 po postawieniu zraszacza zostaje 120. Zakup szczeniaka o 0:31 zostawia 100. Wypłata o 0:40 przy jednym zajętym drzewie wynosi 29. Saldo wynosi 129. Powtórzenie tej samej komendy zakupu nie zmienia wyniku.
* [ ] Przerwane oznaczanie nie pobiera zasobu. Odbicie hydrantu przed wypłatą daje dochód tylko nowemu właścicielowi. Nie można oznaczać bez zasobu.
* [ ] Niedozwolona budowa nie pobiera waluty. Po legalnej zmianie trasy każdy aktywny pies dociera do celu lub zostaje powstrzymany. Sprawdź także przypadek odcięcia pojedynczego psa.
* [ ] Piłka odciąga, husky wyłącza wieżę, labrador usuwa pułapkę. Po kontroli pies wraca na trasę. Wtargnięcie rozlicza się raz.
* [ ] Wszystkie 20 ulepszeń ma test efektu. Na poziomie 6 odblokowuje się R. Kolejka działa przy kilku awansach. Nie ma poziomu 16 ani powtórzonych bonusów.
* [ ] Każde wydarzenie rozpoczyna się i kończy według zegara. Boss rozdaje nagrodę raz. Sprawdź zakończenie przed czasem, dogrywkę, remis, walkower i czysty rewanż.
* [ ] Dwie niezależne sesje rozgrywają mecz z identycznym wynikiem. Trzeci gracz nie zajmuje miejsca. Po 10 s przerwy klient odzyskuje właściwego psa, saldo i pozycję. Błędne dane nie zmieniają stanu.
* [ ] Uruchom co najmniej 30 przyspieszonych meczów botów na różnych ziarnach, z zamianą stron. Raportuj medianę długości, remisy, udział dogrywek i zwycięstwa według rasy. Zbadaj zakleszczenia i jednostronne strategie. To wstępna kontrola, nie dowód pełnego balansu.

### Odbiór w przeglądarce

* [ ] Od ekranu startowego do rewanżu można zagrać samym dotykiem w pionie, w tym zbudować, sprzedać, zaatakować, wybrać perk, użyć wszystkich zdolności i wrócić do bazy.
* [ ] Sprawdź widoki 360 × 640, 390 × 844, 844 × 390 i 1366 × 768. Bez obciętych paneli, przewijania dokumentu podczas gry i zasłoniętych przycisków. W skali szarości da się odróżnić właścicieli obiektów.
* [ ] Gra z botem działa po wyłączeniu usługi pokojów. Online w takiej sytuacji pojawia się komunikat z ponowieniem próby.
* [ ] Na dwóch różnych telefonach otwórz link do opublikowanej gry, dołącz przez zaproszenie, rozegraj mecz, przełącz jedną aplikację w tło, wróć i rozegraj rewanż. Sprawdź Chrome na Androidzie i Safari na iOS. Zapisz oddzielnie wyniki dla sieci lokalnej i wdrożenia.
* [ ] Dołącz zrzuty meczu i wyniku z widoku mobilnego, wyniki pomiarów wydajności oraz listę testów, których nie dało się wykonać. Oznacz nieweryfikowalne punkty jako otwarte.

## 13. Pomysły na kolejne wersje

Odłóż do czasu sprawdzenia podstawowego pojedynku. Nie uzależniaj architektury MVP od tych rozszerzeń.

* Cztery posesje wokół wspólnego parku, każdy na każdego, drużyny 2v2, kooperacyjna obrona osiedla i survival sylwestrowy.
* Jamnik z podkopem, pudel influencerka, border collie strateg, kundel z losowym zestawem zdolności. Kolejne mapy to ROD Malinka, plaża z parawanami i osiedle premium.
* Rozgałęzione ulepszenia wież. Babcia wybiera karierę przewodniczącej wspólnoty albo prowadzi fundację adopcyjną. Sklep zoologiczny z czterema slotami przedmiotów.
* Listonosz, dzik, Pani Halinka, straż miejska, Azor spod sklepu, walka o kebab i dodatkowe wydarzenia pogodowe.
* Kosmetyka, osiągnięcia i rangi od Szczeniaka do Dobrego Pieska. Żadna płatność ani wcześniejszy mecz nie zwiększa siły startowej.
