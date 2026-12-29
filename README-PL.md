# KSAW TikTok Backend

To jest backend API, nie kompletna publikacja całego systemu.

## Wymagania
- Projekt Supabase z bazą danych.
- Render Web Service (Node 22).
- Sekret ingest ustawiony jako zmienna środowiskowa.
- Osobne podłączenie strony TOPKI do endpointu GET /api/rankings.

## 1. Baza danych
W Supabase otwórz SQL Editor i uruchom zawartość `schema.sql`.

## 2. Render
Utwórz Web Service z repozytorium zawierającym te pliki:
- Build Command: `npm install`
- Start Command: `npm start`

Dodaj zmienne środowiskowe:
- `SUPABASE_URL` – adres projektu Supabase
- `SUPABASE_SERVICE_ROLE_KEY` – klucz service_role z Supabase. Tylko jako sekret Render, nigdy w przeglądarce ani GitHub.
- `INGEST_SECRET` – długi losowy sekret, taki sam jak w konfiguracji Bridge.

## 3. Endpointy
- `GET /health`
- `POST /api/public/ingest` z nagłówkiem `x-ingest-secret`
- `GET /api/rankings?month=YYYY-MM`
- `GET /api/rankings?month=YYYY-MM&kind=tap`
- `GET /api/rankings?month=YYYY-MM&kind=coin`

## Ważne ograniczenia
- Endpoint rankingów zwraca obiekt `{month, users}`. Frontend TOPKI musi pobierać go z tego adresu i używać `kind=tap` lub `kind=coin`.
- Nie podłączaj jeszcze Bridge, dopóki endpoint ingest nie przejdzie testu.
- Darmowy Render może usypiać usługę. Nie zapewnia ciągłego działania nasłuchu TikToka.
- Ten backend nie uruchamia sam Bridge. Bridge musi działać jako osobny proces Node.js na urządzeniu/serwerze, który pozostaje uruchomiony.
- Nie udostępniaj `SUPABASE_SERVICE_ROLE_KEY` ani `INGEST_SECRET`.
- TikTok Live Connector jest nieoficjalnym rozwiązaniem i może przestać działać po zmianach TikToka.
