> Dane źródłowe nie są publiczne. Widget powyżej działa na **syntetycznym** przekroju, który odtwarza te same zjawiska.

## Pytanie

Obrazowanie spektrometrią mas (MALDI-MSI) daje w każdym pikselu tkanki pełne widmo mas. Z tysięcy takich widm chcę wyciągnąć obrazy pojedynczych związków, np. neuroprzekaźników wyznakowanych odczynnikiem FMP-10. Zanim jednak cokolwiek się porówna, trzeba wiedzieć, **które kroki przetwarzania pomagają, a które po cichu psują wynik**.

## Dane

- przekrój czołowy mózgu szczura, MALDI-TOF, tryb ciągły,
- kilkanaście tysięcy pikseli, każdy z widmem na ~36 tys. punktów,
- zakres 300–1500 Da.

## Co już widać

- **Offset detektora** nie jest zerem. Stanowi większość surowego TIC, więc normalizacja TIC przed odjęciem tła przenosi artefakty skanu na obraz.
- **Szum zależy od m/z** i jest skorelowany między sąsiednimi punktami, więc próg SNR musi być lokalny.
- **Piki poszerzają się z m/z**, a typowy bin 0,3 Da zawiera cały pik w jednym punkcie. Bliskie jony z różnych regionów mogą się wtedy zlewać.

## Metoda

Testy półsyntetyczne (wstrzyknięte piki w prawdziwe tło), porównanie metod detekcji pików przy stałym poziomie fałszywych alarmów i walidacja na danych rzeczywistych.

## Dalej

- wybór markerów regionów (prążkowie, kora, istota biała),
- porównanie normalizacji po korekcji tła,
- segmentacja przestrzenna i porównanie z atlasem.
