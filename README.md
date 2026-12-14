# Spese — PWA personale

Tracker delle spese mensili installabile su iPhone. L'app è ospitata da **GitHub Pages**, mentre login e dati sono gestiti da **Firebase** (Authentication + Firestore). Funziona anche offline: le spese inserite senza rete vengono sincronizzate appena torna la connessione.

```
index.html            interfaccia
app.js                logica (Firebase, budget, CSV, PIN/Face ID)
firebase-config.js    ← da compilare con i dati del tuo progetto
manifest.webmanifest  nome, icone, modalità app
sw.js                 service worker (offline e aggiornamenti)
firestore.rules       regole di sicurezza da incollare in Firebase
icons/                icone dell'app
```

## Come è protetta

1. **Login Firebase** (email e password): senza questo il database non risponde.
2. **Regole Firestore**: ogni account legge e scrive solo `users/<il suo uid>/…`. Al passo 4 le restringi al tuo uid, così nessun altro può usare il database, nemmeno creando un account.
3. **PIN e Face ID**: bloccano l'app sul telefono. Il PIN è salvato come hash (PBKDF2), non in chiaro. Face ID usa una passkey di quel dispositivo, quindi va attivato su ogni telefono. Serve come chiusura locale: la vera protezione dei dati sono i punti 1 e 2.

## 1. Crea il progetto Firebase (circa 10 minuti)

1. Vai su [console.firebase.google.com](https://console.firebase.google.com) → **Aggiungi progetto**. Google Analytics non serve. Il piano gratuito (Spark) basta.
2. **Build → Authentication → Inizia → Metodo di accesso → Email/password**: attivalo (solo la prima opzione, non il link via email).
3. **Authentication → Utenti → Aggiungi utente**: crea il tuo account con email e password. Poi copia il suo **UID** dalla tabella, ti servirà dopo.
4. **Build → Firestore Database → Crea database**: scegli **modalità produzione** e una regione europea (es. `eur3`).
5. **Firestore → Regole**: incolla il contenuto di `firestore.rules` e **Pubblica**. Consigliato: sostituisci la condizione con quella commentata nel file, mettendo il tuo UID.
6. **Impostazioni progetto (ingranaggio) → Le tue app → icona Web `</>`**: registra un'app (Firebase Hosting non serve) e copia l'oggetto `firebaseConfig` dentro `firebase-config.js`.

## 2. Pubblica su GitHub Pages

1. Crea un repository, es. `spese`. Con l'account GitHub gratuito Pages funziona solo sui repository pubblici. Va bene così: il codice non contiene segreti, e la configurazione di Firebase è pubblica per natura.
2. Carica tutti i file di questa cartella nella radice del repository, cartella `icons/` compresa.
3. **Settings → Pages → Build and deployment**: *Deploy from a branch*, branch `main`, cartella `/ (root)`. Dopo un minuto l'app è su `https://<tuo-utente>.github.io/spese/`.
4. Torna in Firebase: **Authentication → Impostazioni → Domini autorizzati → Aggiungi dominio** e inserisci `<tuo-utente>.github.io`.

## 3. Installala sull'iPhone

1. Apri l'indirizzo in **Safari** → pulsante Condividi → **Aggiungi alla schermata Home**.
2. Apri l'app dall'icona e accedi. L'app installata ha uno spazio separato da Safari, quindi il login va fatto lì dentro.
3. Crea il PIN, imposta il budget e, se vuoi, tocca **Attiva anche Face ID**. Puoi farlo anche dopo, da Impostazioni.

Su Android: Chrome → menu ⋮ → **Installa app**.

## Importare i dati da Satispay

Nell'app Satispay vai su Profilo → Movimenti → Esporta e scegli il periodo. Poi nell'app Spese tocca **+** → **Importa estratto conto** e scegli il file, `.xlsx` o `.csv`.

- **Spese:** pagamenti con carta e nei negozi, trasferimenti a persone (si possono escludere con un interruttore), gift card, PagoPA, bonifici in uscita e commissioni.
- **Rimborsi:** vengono sottratti dalla categoria della spesa.
- **Ignorati:** entrate, salvadanaio e arrotondamenti, investimenti, fondo pensione, conversioni in benefit e operazioni annullate.
- **Doppioni:** si riconoscono dall'ID Satispay, quindi puoi reimportare un mese già caricato senza duplicare nulla.
- **Buoni pasto e benefit:** la quota pagata così resta nella spesa e la trovi negli insight.

Se una categoria è sbagliata, apri la spesa, cambiala e lascia attivo "Applica a tutte le spese …". Le importazioni successive dello stesso esercente useranno quella categoria.

La prima volta che importi un `.xlsx` serve la connessione, perché l'app scarica il lettore Excel.

## Aggiornare l'app

Modifica i file e fai commit. Quando cambi qualcosa, aumenta anche `VERSION` in `sw.js` (es. `spese-v2`): così il telefono scarica la nuova versione alla prossima apertura con rete. A volte serve chiudere l'app e riaprirla due volte.

## Provarla sul computer

```
python3 -m http.server 8080
```
Poi apri `http://localhost:8080`. `localhost` è già tra i domini autorizzati di Firebase.

## Dati

- **Struttura**: `users/<uid>/meta/settings` contiene budget abituale, budget dedicati a singoli mesi (`budgets`), hash del PIN e blocco automatico. `users/<uid>/months/<AAAA-MM>` contiene `{ items: [...] }`, con un documento per mese e ogni spesa nella forma `{id, d, a, t, c, s, ts, x?, n?, bp?, u?}`: data, importo (negativo per i rimborsi), descrizione, categoria, origine, ora di inserimento, ID Satispay, nota, quota pagata con buoni o benefit, categoria scelta da te.
- **Backup**: Impostazioni → **Esporta CSV**. Lo stesso file si può reimportare con *Carica CSV*: i doppioni vengono saltati.

## Novità Home (v4)
Nuova Home: gauge a segmenti, grafico cumulato vs media, card consigli, tema chiaro/scuro (Impostazioni → Aspetto), animazione d’ingresso. Il service worker è a spese-v4: ricaricare l’app una volta per aggiornarla.
