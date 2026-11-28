## Po co

Gotowe narzędzia do MSI są albo bardzo drogie, albo bardzo ogólne. Potrzebowałam czegoś, w czym w kilka sekund przełączę się między widmem, obrazem jonu i notatką, a każdy eksperyment zostaje zapisany razem z ustawieniami.

## Co potrafi

- **workspace'y** - każdy z własnym plikiem imzML, przetworzonymi danymi i stanem interfejsu,
- **przeglądarka widm i obrazów jonów** z wyborem binu i normalizacji,
- **grafy node'ów** - pipeline przetwarzania składany z bloków, z podglądem na każdym etapie,
- **tablica** w stylu Miro na hipotezy i zrzuty.

## Jak jest zbudowana

Tauri (Rust) jako lekka powłoka, interfejs w Svelte, a ciężkie liczenie w Pythonie (NumPy) w procesie obok.
