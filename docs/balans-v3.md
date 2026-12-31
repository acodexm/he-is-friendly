# Archiwum balansu z rekrutacją, protokół 3

[Aktualny balans gry 0.2.0](balans.md)

W wersji 0.1.2 mediana długości **480 meczów wyniosła 9 min 11,7 s**. W 365 meczach (76,0%) czas mieścił się w zakładanych 8–12 minutach. W 115 grach jeden z właścicieli stracił cierpliwość wcześniej. Najkrótsza rozgrywka trwała 4 min 3,7 s.

To wynik przyspieszonej symulacji pojedynków dwóch botów w Node.js 24.21.0. Nie mierzy opóźnień sieci, płynności obrazu, trudności dla początkujących ani balansu pokoi wieloosobowych.

## Dwie serie na tych samych zasadach

| Ziarna | Mecze | Mediana | Remisy | Dogrywka od 10:00 | Do 12:00 | Wygrane labradora | Wygrane chihuahua | Wygrane husky |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1–120 | 240 | 9:03,7 | 3 | 92 | 18 | 86 | 75 | 76 |
| 121–240 | 240 | 9:32,1 | 2 | 102 | 24 | 82 | 80 | 76 |
| **Razem** | **480** | **9:11,7** | **5** | **194** | **42** | **168** | **155** | **152** |

Remisy stanowiły 1,0% wyników. Do dogrywki doszło w 40,4% gier, w tym 42 mecze (8,75% wszystkich) trwały do końca dwunastej minuty. Strona 0 wygrała 229 razy, strona 1 wygrała 246 razy. Każda rasa zagrała 320 razy. Labrador wygrał 52,5% swoich spotkań, chihuahua 48,4%, a husky 47,5%.

| Para | Wygrane pierwszej rasy | Wygrane drugiej rasy | Remisy |
| --- | ---: | ---: | ---: |
| Labrador i chihuahua | 85 | 72 | 3 |
| Chihuahua i husky | 83 | 75 | 2 |
| Husky i labrador | 77 | 83 | 0 |

Każde ziarno daje dwa mecze. Drugi zachowuje wylosowane wydarzenia i startowy zestaw cech. Gracze zamieniają się stronami wraz z rasą i wybraną cechą. Pary ras zmieniają się cyklicznie. Kolejność zdobywania poziomów może zmienić przydział kolejnych ofert. W 113 z 240 par obie gry wygrała ta sama rasa. Wyniki w obrębie pary są powiązane.

## Zmiany w konfiguracji

Źródłem liczb jest [BALANCE](../packages/sim/src/config.ts). Aby porównać zmiany, dla każdego zestawu powtórzono 480 gier na identycznych ziarnach i końcowej taktyce. W osobnych procesach testowych zmieniała się tylko siła ataku podstawowego trzech ras. Historyczne wiersze pokazują zatem efekt samych wartości ataku w obecnej symulacji.

| Wariant | Atak labradora / chihuahua / husky | Wygrane w tej samej kolejności | Remisy | Mediana |
| --- | --- | --- | ---: | ---: |
| 0.1.0, liczby wyjściowe | 20 / 28 / 22 | 58 / 270 / 149 | 3 | 9:01,7 |
| 0.1.1 | 24 / 24 / 22 | 124 / 214 / 136 | 6 | 9:32,4 |
| 0.1.2 | 25 / 22 / 23 | 168 / 155 / 152 | 5 | 9:11,7 |

W pierwszej korekcie zwiększono atak labradora i obniżono atak chihuahua. Szybszy pies z doskokiem, premią przeciw większym przeciwnikom i przyspieszeniem ataków wygrywał 84,4% pojedynków. Po tej korekcie wciąż wygrywał 66,9%. Dlatego w 0.1.2 chihuahua oddaje dwa kolejne punkty ataku, a pozostałe rasy dostają po jednym. Różnica pomiędzy najwyższym a najniższym odsetkiem zwycięstw spadła do 5 punktów procentowych. Dalsze dostrajanie wymaga obserwacji graczy, w tym pojedynków tej samej rasy.

## Sprawdzenie zastoju i skrajnych strategii

- Każda gra zakończyła się w limicie i w każdej co najmniej raz przedarł się pies wysłany przez gracza. Mediana to 10 udanych wtargnięć na gracza. Wszyscy osiągnęli limit dochodu z rekrutacji, z medianą czasu 3:02.
- Najdłuższa obecność jednego psa między pierwszą i ostatnią obserwacją wyniosła 27,55 s. Na ziarnie 195 buldog przez 3 s gonił wiewiórkę, a przez 3 s był unieruchomiony. Po obu efektach wracał na trasę.
- Badanie ujawniło przypadek zatrzymania pościgu tuż za granicą zasięgu ataku. Ruch i atak korzystają teraz z tej samej tolerancji. Poprawiono też decyzję rannego bota po przejęciu całego parku. Może wrócić po zdrowie zamiast czekać przy bramie.
- Po poprawkach najdłuższy postój żywego bohatera w promieniu 0,2 pola trwał 21,2 s. Na ziarnie 216 labrador pilnował bramy, miał komplet dziewięciu oznaczeń i w tym czasie wysyłał rekrutów. Gdy stracił punkt, ruszył go odzyskać.
- Najdłuższa przerwa między udanymi wtargnięciami graczy trwała 322,75 s w odwróconym pojedynku na ziarnie 182. Obie strony w tym czasie wciąż odpierały fale. To sygnał do obserwacji tempa gry przy skutecznej obronie.

Bot raz na sekundę ocenia zagrożenie bramy, stan zdrowia i zasoby. Korzysta ze zwykłych komend. Na otwarciu inwestuje w zraszacz i tanich rekrutów. Później wysyła buldogi przed szybszymi psami. Przy silnej obronie lub w drugiej połowie meczu oszczędza na podwójną eskortę husky, aby drużyna mogła minąć dwa zraszacze. Tę zmianę wprowadzono, bo pojedyncze, nieskoordynowane ataki często nie docierały do celu, a stałe podwójne eskorty kończyły wiele gier przed ósmą minutą.

Dodatkowa próba z ziaren 1–6 zastępuje jednego z botów prostą strategią i powtarza grę po zamianie stron. W każdej próbie obie strony mają tę samą rasę i cechę. Te 36 gier liczy się osobno.

| Strategia testowa | Wygrane strategii | Remisy | Mediana |
| --- | ---: | ---: | ---: |
| Bezczynny gracz | 0/12 | 0 | 2:27,0 |
| Wysyłanie samych szczeniaków co sekundę, jeśli starczy smaczków | 0/12 | 0 | 2:32,1 |
| Budowa i ulepszanie trzech zraszaczy, babci i kota bez rekrutacji | 0/12 | 0 | 4:06,3 |

W każdym z tych scenariuszy bohater testowy zostaje przy budzie. Wynik pokazuje słabość konkretnych pasywnych planów. Aktywne sterowanie bohaterem lub inne ustawienie obrony mogą go zmienić.

## Odtworzenie pomiarów

Po instalacji zależności w katalogu głównym uruchom wybrane polecenie.

```sh
pnpm test:balance
pnpm test:balance 120
pnpm test:balance 120 --from=121
pnpm test:balance 240 --probes
pnpm --silent test:balance 240 --probes --json > balans.json
```

Pierwszy wariant uruchamia szybką kontrolę na 30 ziarnach i 60 meczach. Ostatni zapisuje podsumowanie i wyniki poszczególnych gier. Dwa pełne uruchomienia wersji 0.1.2 dały identyczne pliki JSON. W [skrypcie](../scripts/balance.ts) czas płynie przez zwykły krok symulacji 20 razy na sekundę, bez czekania na upływ czasu rzeczywistego. Stoper zaczyna się po odliczaniu i obejmuje przygotowanie. Skrypt nie uruchamia przeglądarki ani usługi pokoi.
