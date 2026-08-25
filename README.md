# LeaveSmart

LeaveSmart is an AI travel decision system that recommends **when to leave**, not only which route to take. The current MVP includes a polished Next.js dashboard, interactive trip inputs, a departure-time comparison view, a Trip Score, and a server-side planning route with a FastAPI-compatible ML service.

## Project structure

```text
LetsGO-main/
├── frontend/       # Next.js 16 app, TypeScript, Tailwind CSS
├── ml-service/     # FastAPI prediction service foundation
├── data/           # Dataset notes and future training data
└── README.md
```

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The frontend works in demo mode without the Python service. The Next.js `/api/plan` route automatically uses the local deterministic fallback when FastAPI is not running.

## Run the FastAPI service

In a second terminal:

```bash
cd ml-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The service health check is available at [http://localhost:8000/health](http://localhost:8000/health), and the interactive API documentation is at [http://localhost:8000/docs](http://localhost:8000/docs).

The frontend server route uses `http://localhost:8000` by default. To override it, create `frontend/.env.local`:

```env
FASTAPI_URL=http://localhost:8000
```

## Verify the frontend

```bash
cd frontend
npm run lint
npm run build
```

## Current MVP behavior

The form accepts an origin, destination, travel date, and arrival target. Submitting the form calls `frontend/src/app/api/plan/route.ts`, which proxies to FastAPI if it is available and otherwise returns a deterministic demo recommendation. The displayed result includes a recommended departure, expected arrival, duration, traffic level, reliability, Trip Score, and explanation.

The current route and weather cards are illustrative UI states. The next production step is to connect geocoding, route-duration, and weather providers, then replace the deterministic calculation in `ml-service/main.py` with feature engineering and a persisted XGBoost model trained on historical travel-time data.

## Interactive map

The results page now includes an interactive Leaflet map with pan and zoom controls, origin and destination markers, a highlighted recommended route, and OpenStreetMap attribution. The current map uses the Mumbai-to-Lonavala demo geometry so it is usable immediately without a map key. The next backend enhancement can pass OSRM GeoJSON route geometry into `RouteMap` for fully data-driven lines.

Because the map uses OpenStreetMap tiles, keep visible attribution in the application and review the tile usage policy before production-scale deployment.

## Latest UI and map improvements

The map now consumes live origin/destination coordinates and GeoJSON geometry returned by the FastAPI service when the live provider path succeeds. If live routing is unavailable, it keeps the Mumbai–Lonavala demo geometry so the interface remains usable.

The interface also includes a friendlier “Tell us your plan” helper, clearer visual hierarchy, focus states for form fields, hover feedback, staggered page entrances, route and recommendation motion, and reduced-motion support through `prefers-reduced-motion`.
