## Gdzie jestem

- ✔ **Skąd biorą się dane.** Skrawek mózgu (krojony w kriostacie, na szkiełku ITO) pokrywam odczynnikiem FMP-10. On dokleja neuroprzekaźnikom trwały ładunek +, jeszcze przed laserem. Laser strzela punkt po punkcie i odrywa cząsteczki z tkanki. Pole elektryczne przyspiesza jony, TOF mierzy czas lotu, a z niego wychodzi m/z (m/z = k·t²). Każdy piksel to osobne widmo.
- ✔ **Format imzML.** Plik `.imzML` (XML) trzyma metadane i współrzędne pikseli, .ibd trzyma binarne tablice m/z i intensywności. Tryb ciągły: wspólna oś m/z dla wszystkich pikseli. Tryb przetworzony: każdy piksel ma własną listę m/z.
- ✔ **Obraz jonowy.** Wybieram m/z (np. DA po derywatyzacji ≈ 674.28) z oknem tolerancji, sumuję intensywność w każdym pikselu i dostaję mapę.
- ✔ **Normalizacja (TIC, RMS).** Wyrównuje różnice między pikselami, które biorą się z techniki (grubość matrycy, siła lasera), a nie z biologii.
- ✔ PCA, klasteryzacja i segmentacja,
- ◌ nakładanie obrazu na histologię i atlas (Paxinos–Watson), żeby nazwać regiony,
- ◌ porównanie kontroli z trzema grupami badawczymi,
- ◌ izotopy i odczytywanie rodzin pików.

## Najważniejsza lekcja

Każdy krok przetwarzania coś zmienia w danych, więc trzeba wiedzieć, co robi. Przykład: normalizacja TIC dzieli piksel przez sumę wszystkich jonów. Jeśli w jakimś regionie jeden silny jon (np. pik matrycy albo lipid) jest wyjątkowo wysoki, to po normalizacji reszta jonów w tym miejscu wygląda na niższą, chociaż w tkance się nie zmieniła. Taki wzór pochodzi z obliczeń, a nie z mózgu.

Dlatego sprawdzam każdą metodę na danych syntetycznych, gdzie znam prawdę, zanim użyję jej na prawdziwych. Spróbuj w [eksploratorze MSI](/p/praszczur-msi).
