# MR-V01: Przebudzenie

Gra RPG akcji sci-fi na Androida. Bohaterem jest robot MR-V01.

**[Pobierz MR-V01.apk](https://github.com/szymongorzynski85-web/Robot/raw/main/MR-V01.apk)** (Android 7.0 lub nowszy)

## Aktualizacje

Gra przy starcie czyta `version.json`. Jeśli `code` jest większy niż w zainstalowanej wersji, na ekranie tytułowym pojawia się przycisk pobrania. Nowy APK instaluje się na starym, a zapis gry zostaje.

Jak wydać nową wersję:

1. Zmień pliki w `zrodla/www`.
2. W `zrodla/www/game.js` zwiększ `code` i `name` w stałej `APP`.
3. Włóż do `zrodla` swoje pliki `key.pem` i `cert.der`, po czym uruchom tam `python3 build.py`.
4. Przenieś nowy `MR-V01.apk` do głównego folderu i wpisz te same `code` i `name` w `version.json`.

Klucza `key.pem` nie wolno tu wrzucać: repozytorium jest publiczne. Bez tego samego klucza telefon odrzuci aktualizację.

## Autorzy modeli

Ogar MATKI: [„Robot Dog - PNG to STL - Snapshapy”](https://sketchfab.com/3d-models/robot-dog-png-to-stl-snapshapy-3a232aaec1df4de49b53d756dc01eeed), autorka [Renata Mishra](https://sketchfab.com/renatamishra), licencja [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Model zmodyfikowany: uproszczona siatka, nowe tekstury, dodany szkielet i animacje.

Mech we wszystkich strefach walki: [„Centurion Heavy Assault Mech”](https://sketchfab.com/3d-models/centurion-heavy-assault-mech-f5536df4400d408096973799d200f797), autor [Lagst](https://sketchfab.com/Lagst), licencja [Sketchfab Standard](https://sketchfab.com/licenses). Ta licencja nie pozwala udostępniać modelu osobno, dlatego pliku `zrodla/www/mech.js` tu nie ma. Bez niego `build.py` zbuduje grę z dawnymi wartownikami.
