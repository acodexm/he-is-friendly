# Balans spaceru i drużyn

Wersja 0.2.0, 31 grudnia 2026. [Aktualne parametry](../packages/sim/src/config.ts) · [Skrypt](../scripts/balance.ts) · [Dane 1080 symulacji](artifacts/v4/balans.json) · [Archiwum 0.1](balans-v3.md)

## Co zmieniło się po grze z botem

W pierwszej wersji gracz musiał jednocześnie bronić się przed kolejnymi psami i finansować własną grupę. Teraz każdy uczestnik prowadzi jedno zwierzę. Zniknęła rekrutacja, wypłaty za kolejne zakupy oraz automatyczne ataki na psa, który przeszedł w pobliżu. Również w meczu z dziewięcioma botami na mapie jest najwyżej dziesięć psów.

- **Czas na naukę.** Park otwiera się po odliczaniu. Przez pierwsze 75 sekund bot nie próbuje wejść do cudzego ogrodu. Nie goni ani nie gryzie gracza. Najpierw chodzi po parku, oznacza miejsca i pije. Bot sam korzysta ze zwykłych poleceń, zasięgów i limitów.
- **Przerwa na działanie.** Po osobistym psikusie bot odpoczywa od najazdów przez co najmniej 54 sekundy. Każdy ogród po psikusie otrzymuje 28 sekund ochrony przed wszystkimi. To dwie niezależne reguły. Kolejny bot może przyjść wcześniej niż poprzedni.
- **Przejście przez furtkę.** Wystarczy jeden znak drużyny w parku. Po przejęciu latarni nie trzeba ponownie udowadniać kontroli nad parkiem w drodze do celu. Daje to czas na dokończenie wizyty, nawet jeśli deszcz zmyje znak na drzewie. Obrona może odzyskać swoją latarnię bez znaku w parku.
- **Współpraca.** Bot zostawia przez 14 sekund świeżo zdobytą latarnię w spokoju. Po tym czasie może pomóc sojusznikowi odzyskać wejście. Sam wykorzystuje wyłącznie furtkę, którą otworzył osobiście. Gracz może użyć również furtki otwartej przez sprzymierzeńca. Trafienia i zdolności bojowe pomijają kolegów. Zwykła kupa działa na wszystkich.
- **Łatwiejsza obrona.** Jedno dotknięcie innego psa zleca jedno ugryzienie. Ugryzienie w trakcie wykonywania psikusa przerywa go. Zraszacz i kapeć mogą odebrać zdrowie, ale samo trafienie z budowli nie zatrzymuje akcji. Powrót do budy trwa początkowo 1,5 s.
- **Rozwój.** Za oznaczenie przypada 35 XP, z 30-sekundową przerwą dla tej samej osoby i obiektu. Psikus daje 55 XP. Każdy awans skraca czas oznaczania, picia, powrotu i psikusów o 3,5 punktu procentowego, maksymalnie o 35%. Dwa łyki i Szybkie łapy zastąpiły premie do rekrutacji. Wybór premii wstrzymuje grę lokalną.
- **Waluta.** Każdy zaczyna z 200 smaczkami. Co 10 sekund dostaje bazowo 15, po 2 za drzewo, 3 za latarnię, 5 za hydrant i 10 za pomnik. Dochód z konkretnego znaku otrzymuje pies, do którego znak należy. Drużyna wspólnie korzysta z terenu i może stawiać przy nim obrony. Dla przykładu po kupieniu zraszacza za 80 i utrzymaniu własnej latarni oraz jednego drzewa pierwsza wypłata daje saldo 140.
- **Swoboda budowania.** Na trawie w ogrodzie i w promieniu 2,45 pola od znaku drużyny można postawić maksymalnie trzy obrony na gracza. Minimalny odstęp budowli to 1,22. Utrata ostatniego pobliskiego znaku wyłącza obronę w parku. Kupę można zostawić bez wydawania waluty co 14 s. Na jednego psa przypadają najwyżej trzy, każda działa przez minutę lub do wdepnięcia. Spowolnienie wynosi 50% przez 3 s.

| Psikus | Na początku | Cierpliwość do 10:00 | Cierpliwość od 10:00 |
| --- | ---: | ---: | ---: |
| Wykop dół przy wejściu | 0,9 s | −6 | −12 |
| Porwij kiełbaskę z grilla | 1,55 s | −10 | −20 |
| Obszczekaj sąsiada przy fotelu | 2,5 s | −14 | −28 |

Silniejszy psikus wymaga dłuższego pobytu w ogrodzie i daje rywalowi więcej czasu na odbicie furtki. Jedna wizyta daje najwyżej jeden trafiony żart. Wygrana drużyny przysługuje też jej graczom, którzy odpadli wcześniej. Przy remisie najlepszej sumy po 12 minutach mecz kończy się remisem.

## Metoda

```sh
pnpm test:balance 30 --probes --teams
```

Skrypt wykonuje kroki tej samej symulacji 20 Hz bez oczekiwania na czas rzeczywisty. Używa ziaren 1–30 i sprawdza skutki poleceń. Podawana mediana to środkowa obserwacja po sortowaniu, a dla parzystej liczby obserwacji górna z dwóch środkowych. Taka próba pokazuje zachowanie programu. Nie zastępuje testu trudności z ludźmi.

### Pojedynek

W czterech seriach po 90 meczów przetestowano po 30 ziaren dla każdej rasy. W scenariuszach aktywnych skrypt decyduje co 4 sekundy. Nie stawia obron, nie wybiera premii, nie używa zdolności, nie gryzie i nie wraca na ratunek do domu.

| Sterowanie pierwszym psem | Zwycięstwa | Mediana czasu | Mediana psikusów gracza |
| --- | ---: | ---: | ---: |
| Bezczynny | 0/90 | 604,9 s | 0 |
| Znak, latarnia i trzy różne psikusy na zmianę | 90/90 | 387 s | 11 |
| Znak, latarnia i samo obszczekiwanie | 90/90 | 295,8 s | 8 |
| Zwykły bot | 48/90 | 601,65 s | 9 |

W 90 próbach bezczynny pies nie dostał żadnego trafienia w HP. Pierwszy psikus przeciw właścicielowi nastąpił między 85,55 a 97,35 sekundy. Wytrzymał on co najmniej 586,55 s. Skuteczna gra ofensywna potrafi skończyć pojedynek przed upływem ośmiu minut. W starciu ze spokojnym botem obszczekiwanie pozostaje najszybszą badaną strategią.

### Pary z zamianą stron

Dla każdego z 30 ziaren rozegrano trzy pary ras w obu ustawieniach. Rasa i cecha zmieniały stronę razem. W 180 grach botów mediana wyniosła 603,1 s. W 112 grach (62,2%) zaczęło działać podwojenie żartów. Nie było remisów, gier dochodzących do limitu czasu ani meczów, w których któryś pies nie zdołał zrobić żadnego psikusa. Wygrane według strony to 88 i 92. Labrador wygrał 71 razy, chihuahua 60, husky 49. Każda rasa wystąpiła 120 razy. Widoczna różnica między rasami wymaga oceny z udziałem ludzi.

### Gra z kilkoma botami

Dwie serie po 7 formatów i 30 ziaren dały 420 meczów. W aktywnej serii skrypt co cztery sekundy korzystał z podpowiedzi żółtego przycisku, zmieniał rywala po psikusie i wybierał dowcipy na zmianę. W drugiej nie wykonywał żadnych działań. W formatach drużynowych liczy się wynik całego zespołu.

| Skład | Wygrane z aktywnym graczem | Wygrane z bezczynnym graczem | Mediana czasu przy aktywnej grze | Mediana psikusów sojuszników przy aktywnej grze |
| --- | ---: | ---: | ---: | ---: |
| 2 × 2 | 30/30 | 0/30 | 432,9 s | 5 |
| 2 × 2 × 2 | 23/30 | 11/30 | 492,75 s | 6 |
| 3 × 3 | 30/30 | 0/30 | 427,65 s | 9 |
| 3 × 3 × 3 | 24/30 | 7/30 | 556,35 s | 14 |
| 4 × 4 | 30/30 | 0/30 | 447,85 s | 15 |
| 5 × 5 | 30/30 | 0/30 | 501,7 s | 24 |
| 10 indywidualnie | 8/30 | 1/30 | 623,1 s | 0 |

Ostatnie 120 prób dotyczyło gier samych botów w grupach po 3, 5, 7 i 10. Szczegóły zawiera pole `probes` w [danych źródłowych](artifacts/v4/balans.json). Dla osoby poznającej grę dobrym początkiem jest 3 × 3 z dwiema pomocniczymi postaciami. W wariancie z trzema drużynami lub w grze każdego z każdym presja kilku stron wyraźnie zmienia wynik.
