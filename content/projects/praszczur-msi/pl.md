> Dane źródłowe nie są publiczne. Widget powyżej działa na **syntetycznym** przekroju, który odtwarza te same zjawiska.
 
## Pytanie
 
Obrazowanie spektrometrią mas (MALDI-MSI) daje w każdym pikselu tkanki pełne widmo mas. Z tysięcy takich widm chcę wyciągnąć obrazy pojedynczych związków, np. neuroprzekaźników wyznakowanych odczynnikiem FMP-10. Zanim jednak cokolwiek się porówna, trzeba wiedzieć, **które kroki przetwarzania pomagają, a które po cichu psują wynik**.
 
## Dane
 
- przekrój czołowy mózgu szczura, MALDI-TOF, tryb ciągły,
- derywatyzacja FMP-10, jonizacja w trybie dodatnim,
- rozdzielczość przestrzenna: 150 µm,
- kilkanaście tysięcy pikseli, każdy z widmem na ~36 tys. punktów,
- zakres m/z 300–1500.
## Co już widać
 
- **Offset detektora** nie jest zerem. Stanowi większość surowego TIC, więc normalizacja TIC przed odjęciem tła przenosi artefakty skanu na obraz.
- **Szum zależy od m/z** i jest skorelowany między sąsiednimi punktami, więc próg SNR musi być lokalny.
- **Piki poszerzają się z m/z.** Przy typowym binie 0,3 cały pik mieści się w jednym binie, więc jony różniące się o mniej niż 0,3 trafiają do tego samego binu, a ich obrazy z różnych regionów się zlewają.
## Metoda
 
Testy półsyntetyczne (wstrzyknięte piki w prawdziwe tło), porównanie metod detekcji pików przy stałym poziomie fałszywych alarmów i walidacja na danych rzeczywistych.
 
## Dalej
 
- wybór markerów regionów (prążkowie, kora, istota biała),
- porównanie normalizacji po korekcji tła,
- segmentacja przestrzenna i porównanie z atlasem.
 