"use client";

// Step 3: live animated preview. Runs the exact same renderer and camera
// logic as the video export, just at screen resolution in real time.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { maplibregl } from "@/lib/maplibre";
import { ArrowCounterClockwise, ArrowRight, Pause, Play } from "@phosphor-icons/react";
import { buildCameraTrack, cameraAt, type CameraTrack } from "@/lib/camera";
import { buildJourney, sampleIndexAt, type Journey } from "@/lib/journey";
import { formatDistance } from "@/lib/geo";
import { JourneyRenderer } from "@/lib/renderer";
import { mapTheme, OFFLINE_MAP_THEME, trailPalette } from "@/lib/mapstyle";
import { useApp } from "@/lib/store";
import { VIDEO_FORMATS } from "@/lib/types";

export function PreviewStep() {
  const app = useApp();
  const { t, data } = app;

  const config = app.currentConfig();
  const zonesKey = JSON.stringify(config.privacyZones);
  const journey = useMemo(
    () => (data ? buildJourney(data.points, config) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, config.rangeStart, config.rangeEnd, config.duration, config.compression, zonesKey]
  );

  if (!data) return null;
  if (!journey) {
    return (
      <div className="panel mx-auto max-w-md p-8 text-center">
        <p className="text-[14px] text-dim">{t("parseErrorEmpty")}</p>
      </div>
    );
  }
  return <Player journey={journey} />;
}

function Player({ journey }: { journey: Journey }) {
  const app = useApp();
  const { t, lang, formatId, camera, trailId, showStopDates } = app;
  const title = app.resolvedTitle();
  const theme = mapTheme(app.currentConfig().mapThemeId);

  const format = VIDEO_FORMATS.find((f) => f.id === formatId) ?? VIDEO_FORMATS[2];
  const frameRef = useRef<HTMLDivElement>(null);
  const mapDivRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [tilesMissing, setTilesMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const playingRef = useRef(true);
  const tRef = useRef(0);
  const usesSchematic = status === "unavailable" && theme.id === OFFLINE_MAP_THEME.id;
  const canPlay = status === "ready" || usesSchematic;

  // size the stage: fit format aspect into available space
  const [stage, setStage] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      const maxW = el.clientWidth;
      const maxH = Math.min(window.innerHeight * 0.59, 620);
      const ar = format.width / format.height;
      let w = maxW;
      let h = w / ar;
      if (h > maxH) {
        h = maxH;
        w = h * ar;
      }
      setStage({ w: Math.round(w), h: Math.round(h) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [format.width, format.height]);

  // the animation loop
  useEffect(() => {
    const mapDiv = mapDivRef.current;
    const overlay = overlayRef.current;
    if (!mapDiv || !overlay || stage.w < 60) return;

    // The map may remount after resizing or retrying a failed tile request.
    setStatus("loading");
    setTilesMissing(false);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    overlay.width = stage.w * dpr;
    overlay.height = stage.h * dpr;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;

    const track: CameraTrack = buildCameraTrack(journey, camera, stage.w, stage.h);
    const renderer = new JourneyRenderer(journey, {
      trailRgb: trailPalette(trailId).rgb,
      attribution: theme.attribution,
      showStopDates,
    });
    const cam0 = cameraAt(track, journey, tRef.current);

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: mapDiv,
        style: theme.style,
        center: [cam0.lng, cam0.lat],
        zoom: cam0.zoom,
        pitch: cam0.pitch,
        bearing: cam0.bearing,
        interactive: false,
        attributionControl: false,
        fadeDuration: 120,
      });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- MapLibre initialization can fail synchronously
      setStatus("unavailable");
      return;
    }

    let raf = 0;
    let last = performance.now();
    let ready = false;
    const loadTimeout = setTimeout(() => setStatus("unavailable"), 12_000);

    // Same resilience the globe and exporter need with MapLibre v6: the map
    // can mis-measure a container that mounts mid-transition, and its render
    // loop stalls if rAF is throttled. Watch size ourselves and force
    // periodic redraws so the basemap always paints.
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(mapDiv);
    const ticker = setInterval(() => {
      try { map.redraw(); } catch { /* mid-teardown */ }
    }, 200);

    if (process.env.NODE_ENV !== "production") {
      (window as unknown as Record<string, unknown>).__previewMap = map;
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!ready) return;
      if (playingRef.current) {
        tRef.current = tRef.current + dt;
        if (tRef.current >= journey.totalSeconds) {
          tRef.current = journey.totalSeconds;
          playingRef.current = false;
          setPlaying(false);
        }
      }
      const tt = tRef.current;
      const cam = cameraAt(track, journey, tt);
      map.jumpTo({ center: [cam.lng, cam.lat], zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      renderer.render(ctx, map, tt, stage.w, stage.h, dpr, {
        title,
        locale: lang,
        showHud: true,
      });
      setProgress(tt / journey.totalSeconds);
    };

    map.once("load", () => {
      clearTimeout(loadTimeout);
      map.resize();
      ready = true;
      setStatus("ready");
    });
    // MapLibre can mark a style ready even when some of its tiles failed.
    // Preserve the route and its controls while offering a basemap retry.
    map.on("error", (event) => {
      if ("tile" in event) setTilesMissing(true);
    });
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(loadTimeout);
      clearInterval(ticker);
      ro.disconnect();
      map.remove();
    };
  }, [journey, stage.w, stage.h, camera, title, lang, theme, trailId, showStopDates, attempt]);

  // restart when journey changes
  useEffect(() => {
    tRef.current = 0;
    playingRef.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional reset on journey swap
    setPlaying(true);
  }, [journey]);

  useEffect(() => {
    if (!usesSchematic) return;
    let frameId = 0;
    let last = performance.now();
    function frame(now: number) {
      const elapsed = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        tRef.current = Math.min(journey.totalSeconds, tRef.current + elapsed);
        setProgress(tRef.current / journey.totalSeconds);
        if (tRef.current >= journey.totalSeconds) {
          playingRef.current = false;
          setPlaying(false);
        }
      }
      frameId = requestAnimationFrame(frame);
    }
    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, [journey.totalSeconds, usesSchematic]);

  const toggle = useCallback(() => {
    if (!canPlay) return;
    if (tRef.current >= journey.totalSeconds) tRef.current = 0;
    playingRef.current = !playingRef.current;
    setPlaying(playingRef.current);
  }, [journey.totalSeconds, canPlay]);

  useEffect(() => {
    window.addEventListener("roamline:toggleplay", toggle);
    return () => window.removeEventListener("roamline:toggleplay", toggle);
  }, [toggle]);

  const restart = () => {
    tRef.current = 0;
    setProgress(0);
    playingRef.current = true;
    setPlaying(true);
  };

  const chapters = useMemo(() => {
    const date = new Intl.DateTimeFormat(lang, { month: "short", day: "numeric", timeZone: "UTC" });
    return [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
      const index = sampleIndexAt(journey.samples, fraction * journey.totalSeconds);
      return { fraction, date: date.format(journey.samples[index].realT) };
    });
  }, [journey, lang]);
  const activeChapter = Math.min(4, Math.floor(progress * 4));

  function jumpTo(fraction: number) {
    tRef.current = fraction * journey.totalSeconds;
    setProgress(fraction);
    playingRef.current = false;
    setPlaying(false);
  }

  return (
    <section className="mx-auto max-w-5xl" aria-labelledby="journey-preview-title">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-line pb-3 sm:mb-5">
        <h1 className="min-w-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl" id="journey-preview-title">{title}</h1>
        <p className="text-sm text-dim">{t("previewJourney")}</p>
      </header>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-7">
      <div className="min-w-0">
      <div ref={frameRef} className="flex justify-center">
        <div
          className="relative overflow-hidden rounded-2xl border border-line-strong bg-sunken shadow-lg"
          style={stage.w ? { width: stage.w, height: stage.h } : {
            width: `min(100%, 640px, ${62 * format.width / format.height}dvh)`,
            aspectRatio: `${format.width} / ${format.height}`,
          }}
        >
          {/* inline styles: MapLibre's unlayered .maplibregl-map CSS overrides
              Tailwind's layered position utilities, so classes alone collapse
              this div to height 0 */}
          <div ref={mapDivRef} style={{ position: "absolute", inset: 0 }} />
          <canvas
            ref={overlayRef}
            className="pointer-events-none absolute inset-0"
            style={{ width: stage.w, height: stage.h }}
          />
          {usesSchematic ? (
            <>
              <RouteSchematic journey={journey} progress={progress} label={t("previewSchematic")} />
              <p className="absolute bottom-2 left-2 rounded-md bg-[#141d25] px-2 py-1 font-mono text-xs text-white/80">{t("previewSchematic")}</p>
            </>
          ) : null}
          {!canPlay ? (
            <div className="absolute inset-0 grid place-content-center gap-3 overflow-hidden bg-sunken/90 p-4 text-center">
              <p role="status" className="relative rounded-md bg-sunken/90 px-2 py-1 text-sm text-dim">
                {t(status === "loading" ? "previewLoading" : "previewUnavailable")}
              </p>
              {status === "unavailable" ? (
                <button
                  type="button"
                  className="relative mx-auto min-h-11 rounded-full border border-line-strong bg-elev px-4 text-sm font-semibold"
                  onClick={() => setAttempt((current) => current + 1)}
                >
                  {t("previewRetry")}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* transport controls */}
      <div className="mx-auto mt-4 flex max-w-xl items-center gap-2.5 rounded-xl border border-line bg-elev px-2 py-2 sm:gap-4 sm:px-3">
        <button
          type="button"
          onClick={toggle}
          disabled={!canPlay}
          aria-label={playing ? t("pause") : t("play")}
          className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[var(--studio-action)] text-white transition-colors hover:brightness-110 disabled:opacity-50"
        >
          {playing ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}
        </button>
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div aria-hidden="true" className="flex justify-between text-xs tabular-nums text-dim">
            <span>{timecode(progress * journey.totalSeconds)}</span>
            <span>{timecode(journey.totalSeconds)}</span>
          </div>
          <input
            type="range"
            aria-label={t("previewScrubber")}
            aria-valuetext={timecode(progress * journey.totalSeconds)}
            disabled={!canPlay}
            min={0}
            max={1000}
            value={Math.round(progress * 1000)}
            onChange={(e) => {
              const f = Number(e.target.value) / 1000;
              tRef.current = f * journey.totalSeconds;
              setProgress(f);
            }}
            className="studio-scrubber block h-7 min-w-0 cursor-pointer disabled:cursor-default disabled:opacity-50"
          />
        </div>
        <button
          type="button"
          onClick={restart}
          disabled={!canPlay}
          aria-label={t("restart")}
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-line text-dim transition-colors hover:border-line-strong hover:text-ink disabled:opacity-50"
        >
          <ArrowCounterClockwise size={15} />
        </button>
      </div>
      <p className="mt-3 text-center font-mono text-[11px] text-faint">{t("keyboardHint")}</p>
      {status === "ready" && tilesMissing && (
        <div className="mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-xl border border-line bg-elev px-3 py-2 text-center">
          <p role="status" className="text-sm text-dim">{t("previewTilesMissing")}</p>
          <button
            type="button"
            className="min-h-10 rounded-full border border-line-strong px-3 text-sm font-semibold"
            onClick={() => setAttempt((current) => current + 1)}
          >
            {t("previewRetry")}
          </button>
        </div>
      )}
      </div>
      <aside className="min-w-0 rounded-2xl border border-line bg-elev px-4 py-4 sm:px-5" aria-labelledby="preview-timeline-heading">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
          <h2 id="preview-timeline-heading" className="text-sm font-semibold">{t("previewRoute")}</h2>
          <span className="font-mono text-xs tabular-nums text-dim">{timecode(journey.totalSeconds)}</span>
        </div>
        <ol className="my-1 divide-y divide-line">
          {chapters.map(({ fraction, date }, index) => (
            <li key={fraction}>
              <button
                className="grid min-h-11 w-full grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-2 px-1 text-left text-sm text-dim transition-colors hover:text-ink disabled:opacity-60"
                type="button"
                disabled={!canPlay}
                aria-label={t("previewJump", { date })}
                aria-current={activeChapter === index ? "step" : undefined}
                onClick={() => jumpTo(fraction)}
              >
                <span aria-hidden="true" className={`size-2 rounded-full ring-1 ring-inset ${activeChapter === index ? "bg-accent ring-accent" : "bg-transparent ring-line-strong"}`} />
                <span className={activeChapter === index ? "font-semibold text-ink" : ""}>{date}</span>
                <span className="text-faint"><ArrowRight aria-hidden="true" size={13} /></span>
              </button>
            </li>
          ))}
        </ol>
        <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
          <div><dt className="text-xs text-dim">{t("previewDistance")}</dt><dd className="font-semibold tabular-nums">{formatDistance(journey.totalKm, lang)}</dd></div>
          <div><dt className="text-xs text-dim">{t("previewFormat")}</dt><dd className="font-semibold">{format.label}</dd></div>
        </dl>
        {theme.id === OFFLINE_MAP_THEME.id && <p className="mt-3 text-xs leading-snug text-dim">{t("sampleOfflineNote")}</p>}
      </aside>
      </div>
    </section>
  );
}

function RouteSchematic({ journey, progress, label }: { journey: Journey; progress: number; label: string }) {
  const points = useMemo(() => {
    const { bounds, samples } = journey;
    const spanLng = Math.max(0.001, bounds.maxLng - bounds.minLng);
    const spanLat = Math.max(0.001, bounds.maxLat - bounds.minLat);
    let longitude = samples[0].lng;
    const stride = Math.max(1, Math.ceil(samples.length / 1200));
    const result = [];
    for (let index = 0; index < samples.length; index++) {
      const sample = samples[index];
      longitude = sample.lng + 360 * Math.round((longitude - sample.lng) / 360);
      if (index % stride !== 0 && index !== samples.length - 1) continue;
      result.push({
        x: 35 + (longitude - bounds.minLng) / spanLng * 530,
        y: 25 + (bounds.maxLat - sample.lat) / spanLat * 350,
        at: sample.at,
      });
    }
    return result;
  }, [journey]);
  const elapsed = progress * journey.totalSeconds;
  const marker = points.find((point) => point.at >= elapsed) ?? points.at(-1);
  return (
    <svg role="img" aria-label={label} viewBox="0 0 600 400" className="absolute inset-0 size-full bg-[#141d25]">
      <path d="M100 0V400M200 0V400M300 0V400M400 0V400M500 0V400M0 100H600M0 200H600M0 300H600" fill="none" stroke="#617689" opacity=".4" />
      <polyline points={points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} fill="none" stroke="#f694a7" strokeWidth="1.25" />
      {marker && <circle cx={marker.x} cy={marker.y} r="5" fill="#fff4f2" stroke="#ff537b" strokeWidth="2" />}
    </svg>
  );
}

function timecode(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
