"use client";

import dynamic from "next/dynamic";
import { FormEvent, ReactNode, useMemo, useState } from "react";

const RouteMap = dynamic(() => import("./RouteMap"), { ssr: false, loading: () => <div className="route-map-card map-loading">Loading route map...</div> });

type TripPlan = {
  departure: string;
  arrival: string;
  duration: string;
  score: number;
  traffic: "Low" | "Moderate" | "Heavy";
  confidence: number;
  reason: string;
  originCoords?: [number, number];
  destinationCoords?: [number, number];
  routeGeometry?: [number, number][];
};

const initialPlan: TripPlan = {
  departure: "7:15 AM",
  arrival: "9:20 AM",
  duration: "2h 05m",
  score: 96,
  traffic: "Low",
  confidence: 92,
  reason: "Leaves before the Sunday rush and gives you the most reliable arrival window.",
};

const departureOptions = [
  { time: "6:30 AM", arrival: "8:20 AM", duration: "1h 50m", score: 92, level: "Low", color: "green" },
  { time: "7:15 AM", arrival: "9:20 AM", duration: "2h 05m", score: 96, level: "Low", color: "green", selected: true },
  { time: "8:00 AM", arrival: "10:15 AM", duration: "2h 15m", score: 78, level: "Moderate", color: "amber" },
  { time: "8:30 AM", arrival: "11:05 AM", duration: "2h 35m", score: 61, level: "Heavy", color: "red" },
];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<string, ReactNode> = {
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    calendar: <><rect x="3" y="4.5" width="18" height="17" rx="2" /><path d="M16 2.5v4M8 2.5v4M3 9.5h18" /><path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" /></>,
    clock: <><circle cx="12" cy="12" r="8.8" /><path d="M12 7v5l3.5 2" /></>,
    car: <><path d="m5 16-1-4 1.8-4.5A2 2 0 0 1 7.7 6h8.6a2 2 0 0 1 1.9 1.5L20 12l-1 4" /><path d="M4 14h16v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM6 12h12" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    sun: <><circle cx="12" cy="12" r="3.5" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></>,
    cloud: <><path d="M6.5 18.5h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.7 9.5a4.5 4.5 0 0 0-.2 9Z" /></>,
    spark: <><path d="m12 3-1.2 5.8L5 10l5.8 1.2L12 17l1.2-5.8L19 10l-5.8-1.2Z" /><path d="m19 16-.6 2.4L16 19l2.4.6L19 22l.6-2.4L22 19l-2.4-.6Z" /></>,
    bookmark: <path d="M6 4.5A2.5 2.5 0 0 1 8.5 2h7A2.5 2.5 0 0 1 18 4.5V22l-6-3.5L6 22Z" />,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    check: <path d="m5 12 4.5 4.5L19 7" />,
    trend: <><path d="M4 17 10 11l4 4 6-8" /><path d="M16 7h4v4" /></>,
  };
  return <svg {...common} aria-hidden="true">{paths[name]}</svg>;
}

function Field({ icon, label, value, onChange, type = "text" }: { icon: string; label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <label className="field-card">
      <span className="field-icon"><Icon name={icon} size={17} /></span>
      <span className="field-copy"><span className="field-label">{label}</span><input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></span>
    </label>
  );
}

export default function Home() {
  const [from, setFrom] = useState("Vikhroli, Mumbai");
  const [to, setTo] = useState("Lonavala");
  const [date, setDate] = useState("2026-08-30");
  const [arrival, setArrival] = useState("11:00");
  const [plan, setPlan] = useState<TripPlan>(initialPlan);
  const [isPlanning, setIsPlanning] = useState(false);
  const [saved, setSaved] = useState(false);

  const formattedDate = useMemo(() => {
    if (!date) return "your travel day";
    return new Intl.DateTimeFormat("en-IN", { weekday: "long", month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00`));
  }, [date]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPlanning(true);
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin: from, destination: to, travel_date: date, arrive_by: arrival, mode: "car" }),
      });
      const result = await response.json();
      const durationMinutes = Number(result.expected_duration_minutes || 125);
      setPlan({
        departure: result.recommended_departure || initialPlan.departure,
        arrival: result.expected_arrival || initialPlan.arrival,
        duration: `${Math.floor(durationMinutes / 60)}h ${String(durationMinutes % 60).padStart(2, "0")}m`,
        score: result.trip_score || initialPlan.score,
        traffic: result.traffic_level === "heavy" ? "Heavy" : result.traffic_level === "moderate" ? "Moderate" : "Low",
        confidence: result.reliability_score || initialPlan.confidence,
        reason: result.reason || `Based on the ${formattedDate.toLowerCase()} pattern, this is the most predictable window for your trip.`,
        originCoords: Array.isArray(result.origin_coords) ? result.origin_coords as [number, number] : undefined,
        destinationCoords: Array.isArray(result.destination_coords) ? result.destination_coords as [number, number] : undefined,
        routeGeometry: Array.isArray(result.route_geometry) ? result.route_geometry as [number, number][] : undefined,
      });
    } catch {
      setPlan({ ...initialPlan, reason: `Based on the ${formattedDate.toLowerCase()} pattern, this is the most predictable window for your trip.` });
    } finally {
      setIsPlanning(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="LeaveSmart home"><span className="brand-mark"><span></span><span></span><span></span></span><span>leave<span>smart</span></span></a>
        <nav className="topnav" aria-label="Primary navigation"><a className="active" href="#planner">Plan a trip</a><a href="#how-it-works">How it works</a><a href="#saved">Saved trips</a></nav>
        <div className="top-actions"><span className="live-chip"><i></i> Demo mode</span><button className="profile-button" aria-label="Open profile menu"><span>AS</span><Icon name="chevron" size={13} /></button></div>
        <button className="mobile-menu" aria-label="Open menu"><Icon name="menu" size={21} /></button>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"></span> AI TRAVEL DECISION SYSTEM</div><h1>Leave at the<br /><em>right moment.</em></h1><p className="hero-lede">Your best route is not always the fastest one. LeaveSmart combines traffic patterns, weather, and your arrival goal to tell you when to go.</p><div className="hero-proof"><span className="proof-avatars"><b>RM</b><b>SK</b><b>+</b></span><span>Helping people make smarter journeys</span></div></div>
        <div className="hero-art" aria-label="Illustration of an optimized route"><div className="sun-disc"><Icon name="sun" size={24} /></div><div className="art-label label-top"><span className="dot green-dot"></span> Smooth traffic</div><div className="road-map"><svg viewBox="0 0 500 330" role="img" aria-label="Route from your location to destination"><path className="map-road wide" d="M38 280 C118 273 105 190 184 188 S284 247 311 165 382 63 462 54" /><path className="map-road" d="M38 280 C118 273 105 190 184 188 S284 247 311 165 382 63 462 54" /><path className="route-line" d="M38 280 C118 273 105 190 184 188 S284 247 311 165 382 63 462 54" /><circle className="route-node start" cx="38" cy="280" r="7" /><circle className="route-node end" cx="462" cy="54" r="7" /><circle className="pulse" cx="311" cy="165" r="12" /><path className="mini-road" d="M24 71h65M403 278h75M92 44v25M427 92v31M217 48l24 20M258 268l37-10" /></svg></div><div className="route-pill route-start"><span className="pin-pin start-pin"></span><span><small>STARTING FROM</small>Vikhroli</span></div><div className="route-pill route-end"><span className="pin-pin end-pin"></span><span><small>DESTINATION</small>Lonavala</span></div><div className="art-label label-bottom"><span className="dot amber-dot"></span> Weather considered</div></div>
      </section>

      <section className="planner-wrap" id="planner"><div className="section-heading"><div><span className="section-kicker">YOUR JOURNEY</span><h2>Where are you headed?</h2></div><span className="step-counter">01 <i></i> 02</span></div><form className="planner-card" onSubmit={handleSubmit}><div className="planner-intro"><span className="intro-icon"><Icon name="spark" size={16} /></span><span><strong>Tell us your plan</strong><small>We&apos;ll compare the timings and find your calmest window.</small></span><span className="intro-arrow"><Icon name="arrow" size={16} /></span></div><div className="planner-fields"><Field icon="pin" label="Starting from" value={from} onChange={setFrom} /><span className="swap-button" aria-hidden="true"><Icon name="arrow" size={15} /></span><Field icon="pin" label="Going to" value={to} onChange={setTo} /><Field icon="calendar" label="Travel date" value={date} onChange={setDate} type="date" /><Field icon="clock" label="Arrive by" value={arrival} onChange={setArrival} type="time" /><button className="plan-button" type="submit" disabled={isPlanning}>{isPlanning ? "Planning..." : "Plan my trip"}<Icon name="arrow" size={17} /></button></div><div className="planner-footer"><span><Icon name="spark" size={15} /> Predictions improve as you plan more trips</span><span className="secured"><span className="secure-dot"></span> No account needed</span></div></form></section>

      <section className="results-grid" id="how-it-works"><div className="results-main"><div className="result-heading"><div><span className="section-kicker">YOUR SMART PLAN</span><h2>Here&apos;s when to leave.</h2></div><button className={`save-button ${saved ? "saved" : ""}`} onClick={() => setSaved(!saved)}><Icon name="bookmark" size={16} /> {saved ? "Saved" : "Save trip"}</button></div><div className="recommendation-card"><div className="recommendation-top"><div><span className="recommended-label"><span className="spark-dot"><Icon name="spark" size={12} /></span> RECOMMENDED DEPARTURE</span><div className="time-display">{plan.departure}</div><p>{plan.reason}</p></div><div className="score-block"><div className="score-ring"><strong>{plan.score}</strong><span>/100</span></div><span>TRIP SCORE</span></div></div><div className="recommendation-meta"><div><span className="meta-label"><Icon name="clock" size={15} /> Expected arrival</span><strong>{plan.arrival}</strong></div><div><span className="meta-label"><Icon name="car" size={15} /> Travel time</span><strong>{plan.duration}</strong></div><div><span className="meta-label"><span className="traffic-indicator green-indicator"></span> Traffic</span><strong>{plan.traffic}</strong></div><div><span className="meta-label"><Icon name="trend" size={15} /> Reliability</span><strong>{plan.confidence}%</strong></div></div></div><RouteMap origin={plan.originCoords} destination={plan.destinationCoords} routeGeometry={plan.routeGeometry} originLabel={from.split(",")[0]} destinationLabel={to.split(",")[0]} /><div className="comparison-header"><div><h3>Departure time comparison</h3><p>See how leaving earlier or later changes your journey.</p></div><span className="target-chip">Arrive by {arrival || "11:00"}</span></div><div className="options-list">{departureOptions.map((option) => <div className={`departure-row ${option.selected ? "selected" : ""}`} key={option.time}><div className="option-time"><span className={`option-dot ${option.color}`}></span><strong>{option.time}</strong>{option.selected && <span className="best-tag">BEST</span>}</div><div className="option-arrival"><span>ARRIVAL</span><strong>{option.arrival}</strong></div><div className="option-duration"><span>DURATION</span><strong>{option.duration}</strong></div><div className="option-traffic"><span>TRAFFIC</span><strong className={option.color}>{option.level}</strong></div><div className="option-score"><span>SCORE</span><strong>{option.score}</strong></div></div>)}</div><div className="latest-safe"><span className="safe-icon"><Icon name="check" size={16} /></span><span><strong>Latest safe departure: 7:45 AM</strong><small>Don&apos;t leave after this if arriving by {arrival || "11:00"} matters.</small></span><Icon name="arrow" size={17} /></div></div>
        <aside className="insights-panel"><div className="insights-title"><span className="section-kicker">WHY THIS PLAN?</span><h3>The little details<br />that make a difference.</h3></div><div className="insight-item"><span className="insight-icon weather"><Icon name="sun" size={19} /></span><span><strong>Clear skies on the way</strong><small>24° · 10% chance of rain</small></span></div><div className="insight-item"><span className="insight-icon traffic"><Icon name="trend" size={19} /></span><span><strong>Before the traffic builds</strong><small>Traffic usually rises after 8:00 AM</small></span></div><div className="insight-item"><span className="insight-icon route"><Icon name="car" size={19} /></span><span><strong>Most predictable route</strong><small>Via Mumbai–Pune Expressway</small></span></div><div className="insights-tip"><span className="tip-mark">✦</span><p><strong>Our recommendation:</strong> A little earlier means a lot less uncertainty. Enjoy the journey instead of rushing through it.</p></div><div className="weather-strip"><span><Icon name="cloud" size={17} /> Sunday forecast</span><strong>Sunny · 24°</strong></div></aside>
      </section>

      <footer className="footer" id="saved"><div className="brand footer-brand"><span className="brand-mark"><span></span><span></span><span></span></span><span>leave<span>smart</span></span></div><span>Make every departure a better decision.</span><span className="footer-note">MVP demo · Estimates are illustrative</span></footer>
    </main>
  );
}
