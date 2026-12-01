# delta-tasques

App web per gestionar `Tasques.csv`, el registre de tasques de DELTA, des de l'ordinador i el mòbil.
Llegeix i escriu directament a l'OneDrive de DELTA (`0-DELTA/ADMIN/05-AGENDA`) amb Microsoft Graph: no hi ha cap servidor ni cap còpia de les dades fora de l'OneDrive.

## Què fa (v1)
- **Llistar** les tasques obertes per Productivitat, Qualitat i Personal, ordenades per Ordre, prioritat i data límit.
- **Filtrar** per text, client, prioritat, mena d'acció, externes i vençudes. Els temes tancats (`[RECORDATORI TEMA TANCAT]`) s'amaguen per defecte.
- **Crear** una tasca (Id i Data_Apunt automàtics, prioritat Mitja per defecte amb nota) i avisar si ja n'hi ha una de semblant o d'una altra versió `-vNN` del mateix document.
- **Editar** qualsevol camp (Estat i dates de tancament només es canvien tancant).
- **Tancar** com a Finalitzada o Anul·lada: omple Data_Finalitzacio i mou la fila a `Tasques_resoltes_2026.csv`.

## Regles que respecta
L'estructura es llegeix cada vegada del bloc JSON de `ESQUEMA_Tasques.md` (columnes, valors permesos, formats), de manera que un canvi d'esquema no obliga a tocar l'app. A més:
- Format del CSV: UTF-8 amb BOM, `;`, tots els camps entre cometes, CRLF.
- Id nou = màxim Id entre obertes, resoltes i històric + 1.
- Còpia a `BK` abans del primer canvi del dia (`BK/Tasques_AAAAMMDD.csv` i `BK/Tasques_resoltes_2026_AAAAMMDD.csv`).
- Abans de cada canvi torna a llegir el fitxer i escriu amb l'eTag: si una skill, el Gantt o un altre dispositiu l'ha canviat entretant, no trepitja res i avisa.
- Mai s'esborra cap fila. En tancar, primer s'escriu l'arxiu de resoltes i després es treu de les obertes.

## Fitxers
| Fitxer | Què és |
|---|---|
| `index.html`, `estil.css`, `app.js` | Interfície |
| `logic.js` | CSV, validació, Id, duplicats, ordre i filtres (sense xarxa; té tests) |
| `magatzem.js` | Regles de lectura i escriptura del registre (BK, eTag, moure a resoltes) |
| `onedrive.js` | Inici de sessió (MSAL) i accés a l'OneDrive amb Graph |
| `config.js` | `clientId` i carpeta. Vegeu [docs/REGISTRE_AZURE.md](docs/REGISTRE_AZURE.md) |
| `demo.js` | Mode de prova amb dades inventades (`?demo`) |
| `sw.js`, `manifest.webmanifest` | Per instal·lar-la al mòbil com una app |

## Provar-la
- Tests: `npm test`
- Al navegador amb dades d'exemple: `python3 -m http.server 8765` i obre `http://localhost:8765/?demo`.

## Publicar
Com a l'EnSolFa, la pàgina es publica en un repositori públic a part (`delta-tasques-app`, GitHub Pages) que només conté els fitxers de l'app, mai dades.
Vegeu [docs/PUBLICAR.md](docs/PUBLICAR.md).
