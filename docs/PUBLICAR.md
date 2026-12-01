# Publicar l'app

1. Crea a GitHub el repositori **públic** `delta-tasques-app` (buit).
2. Copia-hi els fitxers de l'app: `index.html estil.css app.js logic.js magatzem.js onedrive.js demo.js config.js sw.js manifest.webmanifest icona*.{svg,png} vendor/` i un fitxer buit `.nojekyll`.
3. A `Settings › Pages` del repositori: *Deploy from a branch*, branca `main`, carpeta `/ (root)`.
4. L'adreça serà `https://estevegrau.github.io/delta-tasques-app/` (la mateixa que s'ha posat com a URI de redirecció a Microsoft Entra).
5. Al mòbil, obre l'adreça i fes **Afegeix a la pantalla d'inici**.

Quan es canvia l'app, cal tornar a copiar els fitxers i augmentar `VERSIO` a `sw.js`.
