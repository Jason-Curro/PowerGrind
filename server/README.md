# PowerGrind - Backend

Backend dell'applicazione PowerGrind. Express + MongoDB (Mongoose).

## Avvio

1. Installare le dipendenze: `npm install`
2. Copiare `.env.example` in `.env` e impostare i valori
3. Avviare in sviluppo: `npm run dev`

## Variabili d'ambiente

Vedi `.env.example`.

## Endpoint principali

- `POST /api/auth/register` - registrazione
- `POST /api/auth/login` - login
- `GET  /api/workouts` - elenco workout
- `GET  /api/progress` - progressi utente
- `GET  /api/users` - gestione utenti
