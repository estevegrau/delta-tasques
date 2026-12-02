# Publicar l'app

El repositori `delta-tasques` és públic i només conté l'app, mai dades, així que es publica directament amb GitHub Pages:

- `Settings › Pages`: *Deploy from a branch*, branca `main`, carpeta `/ (root)`.
- Adreça: `https://estevegrau.github.io/delta-tasques/` (ha de ser la mateixa URI de redirecció SPA registrada a Microsoft Entra).
- Al mòbil, obre l'adreça i fes **Afegeix a la pantalla d'inici**. A l'ordinador, icona **Instal·la** d'Edge o Chrome.

Quan es canvia l'app, augmenta `VERSIO` a `sw.js` perquè els dispositius agafin la versió nova.
