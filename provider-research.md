# Provider research notes

## Nominatim

Source: https://operations.osmfoundation.org/policies/nominatim/

The public Nominatim service is intended for moderate, user-triggered external use. The policy requires a maximum of 1 request per second, a valid identifying User-Agent or HTTP Referer, clear OpenStreetMap attribution, and local caching where possible. Client-side autocomplete is not allowed. For this MVP, geocoding should be server-side, triggered by form submission, cached, and replaceable through a provider adapter. A commercial geocoder or self-hosted Nominatim should be used for larger or commercial deployments.

## OSRM

Source: https://project-osrm.org/docs/v5.5.1/api/

The OSRM route API uses the pattern `/route/v1/{profile}/{coordinates}` with coordinates ordered as longitude,latitude and supports `alternatives`, `geometries=geojson`, and `overview=full`. The response includes a `code` and route objects with duration, distance, and geometry. It is suitable for a prototype route-duration adapter but should be replaceable for production traffic-aware routing.

## Architecture decision

Use a backend provider boundary so the application can start with OpenStreetMap Nominatim + OSRM + Open-Meteo for prototyping, while allowing Mapbox, Google Maps, or a paid weather/routing provider to be swapped in later. Keep all provider calls server-side, avoid client-side autocomplete, and retain a deterministic fallback for local development.
