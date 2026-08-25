import os
from datetime import datetime, timedelta
from typing import Any, Literal

import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="LeaveSmart ML Service", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

NOMINATIM_URL = os.getenv("NOMINATIM_URL", "https://nominatim.openstreetmap.org/search")
OSRM_URL = os.getenv("OSRM_URL", "https://router.project-osrm.org/route/v1")
OPEN_METEO_URL = os.getenv("OPEN_METEO_URL", "https://api.open-meteo.com/v1/forecast")
APP_USER_AGENT = os.getenv("APP_USER_AGENT", "LeaveSmart/0.2 (local prototype)")


class TripRequest(BaseModel):
    origin: str = Field(min_length=2)
    destination: str = Field(min_length=2)
    travel_date: str
    arrive_by: str
    mode: Literal["car", "bike", "transit"] = "car"


class TripResponse(BaseModel):
    recommended_departure: str
    expected_arrival: str
    expected_duration_minutes: int
    traffic_level: str
    reliability_score: int
    trip_score: int
    latest_safe_departure: str
    reason: str
    route_distance_km: float | None = None
    origin_coords: list[float] | None = None
    destination_coords: list[float] | None = None
    route_geometry: list[list[float]] | None = None
    weather: dict[str, Any] | None = None
    provider: str = "fallback"


def format_time(total_minutes: int) -> str:
    normalized = ((total_minutes % 1440) + 1440) % 1440
    hour = normalized // 60
    minute = normalized % 60
    return f"{hour % 12 or 12}:{minute:02d} {'PM' if hour >= 12 else 'AM'}"


def geocode(query: str) -> tuple[float, float, str]:
    response = requests.get(
        NOMINATIM_URL,
        params={"q": query, "format": "jsonv2", "limit": 1},
        headers={"User-Agent": APP_USER_AGENT},
        timeout=8,
    )
    response.raise_for_status()
    results = response.json()
    if not results:
        raise ValueError(f"Location not found: {query}")
    item = results[0]
    return float(item["lon"]), float(item["lat"]), item.get("display_name", query)


def get_route(origin: tuple[float, float], destination: tuple[float, float], mode: str) -> dict[str, Any]:
    profile = "cycling" if mode == "bike" else "driving"
    coordinates = f"{origin[0]},{origin[1]};{destination[0]},{destination[1]}"
    response = requests.get(
        f"{OSRM_URL}/{profile}/{coordinates}",
        params={"alternatives": "true", "overview": "full", "geometries": "geojson"},
        headers={"User-Agent": APP_USER_AGENT},
        timeout=12,
    )
    response.raise_for_status()
    payload = response.json()
    if payload.get("code") != "Ok" or not payload.get("routes"):
        raise ValueError("No route found")
    route = payload["routes"][0]
    duration = round(float(route["duration"]) / 60)
    if mode == "transit":
        duration = round(duration * 1.15)
    geometry = route.get("geometry", {}).get("coordinates", [])
    return {"duration": duration, "distance_km": round(float(route["distance"]) / 1000, 1), "geometry": geometry}


def get_weather(latitude: float, longitude: float, travel_date: str) -> dict[str, Any] | None:
    response = requests.get(
        OPEN_METEO_URL,
        params={
            "latitude": latitude,
            "longitude": longitude,
            "daily": "weather_code,temperature_2m_max,precipitation_probability_max",
            "timezone": "auto",
            "start_date": travel_date,
            "end_date": travel_date,
        },
        headers={"User-Agent": APP_USER_AGENT},
        timeout=8,
    )
    response.raise_for_status()
    daily = response.json().get("daily", {})
    if not daily.get("time"):
        return None
    return {
        "temperature_max_c": daily.get("temperature_2m_max", [None])[0],
        "rain_probability": daily.get("precipitation_probability_max", [None])[0],
        "weather_code": daily.get("weather_code", [None])[0],
    }


def fallback_plan(request: TripRequest, provider: str = "fallback") -> TripResponse:
    target = datetime.strptime(request.arrive_by, "%H:%M")
    duration = 125 if request.mode == "car" else 145
    departure = target - timedelta(minutes=duration + 40)
    expected_arrival = departure + timedelta(minutes=duration)
    latest_safe = target - timedelta(minutes=duration + 10)
    return TripResponse(
        recommended_departure=format_time(departure.hour * 60 + departure.minute),
        expected_arrival=format_time(expected_arrival.hour * 60 + expected_arrival.minute),
        expected_duration_minutes=duration,
        traffic_level="low_to_moderate",
        reliability_score=92,
        trip_score=96,
        latest_safe_departure=format_time(latest_safe.hour * 60 + latest_safe.minute),
        reason=f"A predictable departure window for the route from {request.origin} to {request.destination}.",
        provider=provider,
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "leavesmart-ml", "version": "0.2.0"}


@app.post("/predict-trip", response_model=TripResponse)
def predict_trip(request: TripRequest) -> TripResponse:
    """Estimate a trip with public routing and weather data.

    The provider calls are deliberately behind small adapters so they can be
    replaced by a paid routing provider and a trained XGBoost model later.
    """
    try:
        origin_lon, origin_lat, origin_name = geocode(request.origin)
        destination_lon, destination_lat, destination_name = geocode(request.destination)
        route = get_route((origin_lon, origin_lat), (destination_lon, destination_lat), request.mode)
        weather = get_weather(destination_lat, destination_lon, request.travel_date)

        target = datetime.strptime(request.arrive_by, "%H:%M")
        weather_penalty = 10 if weather and (weather.get("rain_probability") or 0) >= 50 else 0
        duration = route["duration"] + weather_penalty
        departure = target - timedelta(minutes=duration + 25)
        latest_safe = target - timedelta(minutes=duration + 8)
        rain = (weather or {}).get("rain_probability") or 0
        traffic = "moderate" if weather_penalty else "low_to_moderate"
        score = max(64, 96 - weather_penalty)
        return TripResponse(
            recommended_departure=format_time(departure.hour * 60 + departure.minute),
            expected_arrival=format_time((departure + timedelta(minutes=duration)).hour * 60 + (departure + timedelta(minutes=duration)).minute),
            expected_duration_minutes=duration,
            traffic_level=traffic,
            reliability_score=max(78, 92 - weather_penalty),
            trip_score=score,
            latest_safe_departure=format_time(latest_safe.hour * 60 + latest_safe.minute),
            reason=f"Live route estimate from {origin_name.split(',')[0]} to {destination_name.split(',')[0]}; {rain}% rain probability is included.",
            route_distance_km=route["distance_km"],
            origin_coords=[origin_lat, origin_lon],
            destination_coords=[destination_lat, destination_lon],
            route_geometry=[[point[1], point[0]] for point in route.get("geometry", [])],
            weather=weather,
            provider="nominatim + osrm + open-meteo",
        )
    except (requests.RequestException, ValueError, KeyError, TypeError):
        return fallback_plan(request)
