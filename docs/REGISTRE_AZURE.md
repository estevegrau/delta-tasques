# Registrar l'app a Microsoft (una sola vegada)

L'app entra amb el compte de DELTA i llegeix i escriu la carpeta `0-DELTA/ADMIN/05-AGENDA` de l'OneDrive amb Microsoft Graph.
Per poder-ho fer, Microsoft vol que l'app estigui registrada al directori de DELTA. Són uns 5 minuts.

1. Entra a <https://entra.microsoft.com> amb el compte d'administrador de DELTA.
2. **Identitat › Aplicacions › Registres d'aplicacions › Registre nou** (*App registrations › New registration*).
   - Nom: `Tasques DELTA`
   - Tipus de compte: **només comptes d'aquest directori** (*Single tenant*).
   - URI de redirecció: plataforma **Aplicació d'una sola pàgina (SPA)** i l'adreça on es publica l'app:
     `https://estevegrau.github.io/delta-tasques-app/`
   - Prem **Registra**.
3. A la pàgina de l'app copia:
   - **Id. de l'aplicació (client)** → `clientId` de `config.js`
   - **Id. del directori (inquilí)** → a `config.js`, canvia `organizations` de `authority` per aquest Id.
4. **Permisos d'API › Afegeix un permís › Microsoft Graph › Permisos delegats**: marca `Files.ReadWrite` (i deixa `User.Read`).
   Després prem **Concedeix el consentiment d'administrador per a DELTA**.
5. (Opcional, per provar a l'ordinador) a **Autenticació › SPA** afegeix també `http://localhost:8765/`.

Res d'això dona accés a ningú més: l'app només fa el que pot fer el compte que hi entra, i les dades no surten de l'OneDrive.
