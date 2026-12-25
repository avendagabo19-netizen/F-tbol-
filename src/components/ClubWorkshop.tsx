import React, { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Languages,
  Layers,
  Mic,
  MicOff,
  Save,
  ShieldCheck,
} from "lucide-react";
import {
  computeTeamChemistry,
  computeTeamOvr,
  getCardById,
  getEffectiveOvr,
  getEffectiveStats,
} from "../game/cards";
import { ClubSaveState, CrestLayer, CustomCrest, OwnedCard } from "../game/types";
import { buildCrestSvgString, ClubCrestSvg } from "./ClubCrestSvg";

interface ClubWorkshopProps {
  save: ClubSaveState;
  onUpdateCrest: (crest: CustomCrest) => void;
}

type WorkshopTab = "CREST" | "SCOUT" | "TRANSLATE";

interface ScoutResponse {
  model: string;
  mode: "card" | "squad";
  answers: Record<
    string,
    | { type: "noul"; noul: number; confidence: number }
    | { type: "choice"; choice: string; probabilities: Record<string, number>; confidence: number }
    | { type: "score"; score: number; legend: Record<string, string>; probabilities: Record<string, number>; confidence: number }
  >;
}

const CHOICE_LABELS: Record<string, string> = {
  finisher: "Rematador de área",
  playmaker: "Organizador / Creador",
  dribbler: "Regateador desequilibrante",
  destroyer: "Recuperador / Muro",
  sweeper_keeper: "Portero líbero",
  high_press: "Presión alta y contraataque",
  possession: "Posesión y toque rápido",
  direct_attack: "Ataque directo vertical",
  catenaccio: "Bloque sólido y portería a cero",
};

const TARGET_LANGUAGES = [
  { code: "en", label: "Inglés" },
  { code: "es", label: "Español" },
  { code: "pt", label: "Portugués" },
  { code: "fr", label: "Francés" },
  { code: "it", label: "Italiano" },
  { code: "de", label: "Alemán" },
];

// PCM encoding / decoding helpers for Live Translate (16kHz in / 24kHz out)
function floatTo16BitPcmBase64(float32: Float32Array): string {
  const buf = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = Math.floor(len / 2);
  const float32 = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

export const ClubWorkshop: React.FC<ClubWorkshopProps> = ({ save, onUpdateCrest }) => {
  const [tab, setTab] = useState<WorkshopTab>("CREST");

  // ── Layered SVG Crest Editor State ─────────────────────────────
  const [draftCrest, setDraftCrest] = useState<CustomCrest>(save.crest);
  const [crestSavedMsg, setCrestSavedMsg] = useState("");

  const updateLayer = (id: string, patch: Partial<CrestLayer>) => {
    setDraftCrest((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const moveLayer = (idx: number, dir: -1 | 1) => {
    setDraftCrest((prev) => {
      const next = [...prev.layers];
      const swap = idx + dir;
      if (swap < 0 || swap >= next.length) return prev;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return { ...prev, layers: next };
    });
  };

  const handleSaveCrest = () => {
    onUpdateCrest(draftCrest);
    setCrestSavedMsg("Escudo guardado y aplicado a tu club y partidos.");
    setTimeout(() => setCrestSavedMsg(""), 2500);
  };

  const handleExportSvg = () => {
    const rawSvg = buildCrestSvgString(draftCrest);
    const cleanSvg = DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true } });
    const blob = new Blob([cleanSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draftCrest.shortCode.toLowerCase() || "club"}-escudo.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── AI Tactical Scout State (Gemini Decision 2) ────────────────
  const [scoutMode, setScoutMode] = useState<"squad" | "card">("squad");
  const [selectedCardUid, setSelectedCardUid] = useState<string>(save.ownedCards[0]?.uid ?? "");
  const [scoutLoading, setScoutLoading] = useState(false);
  const [scoutResult, setScoutResult] = useState<ScoutResponse | null>(null);
  const [scoutError, setScoutError] = useState("");

  const runScoutEvaluation = async () => {
    setScoutLoading(true);
    setScoutError("");
    setScoutResult(null);

    try {
      let payload: unknown;
      if (scoutMode === "squad") {
        const starters = save.lineup
          .map((uid) => save.ownedCards.find((c) => c.uid === uid))
          .filter(Boolean) as OwnedCard[];
        payload = {
          formation: save.formation,
          teamOvr: computeTeamOvr(starters),
          chemistry: computeTeamChemistry(starters),
          starters: starters.map((s) => {
            const c = getCardById(s.cardId);
            return {
              name: c.name,
              pos: c.position,
              tier: c.tier,
              ovr: getEffectiveOvr(s),
              stats: getEffectiveStats(s),
            };
          }),
        };
      } else {
        const owned = save.ownedCards.find((c) => c.uid === selectedCardUid) ?? save.ownedCards[0];
        const card = getCardById(owned.cardId);
        payload = {
          name: card.name,
          position: card.position,
          tier: card.tier,
          ovr: getEffectiveOvr(owned),
          level: owned.level,
          rank: owned.rank,
          weakFoot: card.weakFoot,
          skillMoves: card.skillMoves,
          trait: card.trait,
          stats: getEffectiveStats(owned),
        };
      }

      const resp = await fetch("/api/scout-evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: scoutMode, payload }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Error del servidor (${resp.status})`);
      }
      setScoutResult(data);
    } catch (err: unknown) {
      setScoutError(
        (err as { message?: string })?.message ||
          "No se pudo conectar con el Ojeador IA."
      );
    } finally {
      setScoutLoading(false);
    }
  };

  // ── Live Commentary Translator State (Gemini 4 Live Translate) ─
  const [targetLang, setTargetLang] = useState("en");
  const [liveActive, setLiveActive] = useState(false);
  const [liveStatus, setLiveStatus] = useState("Listo para traducir comentarios o llamadas tácticas en vivo.");
  const [liveError, setLiveError] = useState("");
  const [inputTranscript, setInputTranscript] = useState("");
  const [outputTranscript, setOutputTranscript] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inCtxRef = useRef<AudioContext | null>(null);
  const outCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const stopLiveTranslate = () => {
    try {
      wsRef.current?.close();
    } catch {
      // ignore
    }
    wsRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    inCtxRef.current?.close().catch(() => {});
    inCtxRef.current = null;
    outCtxRef.current?.close().catch(() => {});
    outCtxRef.current = null;
    nextStartTimeRef.current = 0;
    setLiveActive(false);
    setLiveStatus("Sesión finalizada.");
  };

  useEffect(() => {
    return () => {
      stopLiveTranslate();
    };
  }, []);

  const startLiveTranslate = async () => {
    setLiveError("");
    setInputTranscript("");
    setOutputTranscript("");
    setLiveStatus("Solicitando micrófono y conectando...");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${window.location.host}/api/live-translate?target=${targetLang}`);
      wsRef.current = ws;

      const inCtx = new AudioContext({ sampleRate: 16000 });
      const outCtx = new AudioContext({ sampleRate: 24000 });
      inCtxRef.current = inCtx;
      outCtxRef.current = outCtx;
      nextStartTimeRef.current = outCtx.currentTime;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "ready") {
            setLiveStatus(`En vivo · Traduciendo a ${TARGET_LANGUAGES.find((l) => l.code === msg.targetLanguageCode)?.label ?? msg.targetLanguageCode}`);
            setLiveActive(true);
          } else if (msg.type === "inputTranscript") {
            setInputTranscript((prev) => `${prev} ${msg.text}`.trim().slice(-400));
          } else if (msg.type === "outputTranscript") {
            setOutputTranscript((prev) => `${prev} ${msg.text}`.trim().slice(-400));
          } else if (msg.type === "audio" && msg.data && outCtxRef.current) {
            const float32 = base64PcmToFloat32(msg.data);
            const buffer = outCtxRef.current.createBuffer(1, float32.length, 24000);
            buffer.getChannelData(0).set(float32);
            const src = outCtxRef.current.createBufferSource();
            src.buffer = buffer;
            src.connect(outCtxRef.current.destination);
            const startAt = Math.max(outCtxRef.current.currentTime, nextStartTimeRef.current);
            src.start(startAt);
            nextStartTimeRef.current = startAt + buffer.duration;
          } else if (msg.type === "error") {
            setLiveError(msg.message || "Error de traducción en vivo.");
            stopLiveTranslate();
          } else if (msg.type === "closed") {
            stopLiveTranslate();
          }
        } catch {
          // ignore malformed payload
        }
      };

      ws.onerror = () => {
        setLiveError("No se pudo establecer el WebSocket de traducción.");
        stopLiveTranslate();
      };

      const source = inCtx.createMediaStreamSource(stream);
      const processor = inCtx.createScriptProcessor(4096, 1, 1);
      source.connect(processor);
      processor.connect(inCtx.destination);
      processor.onaudioprocess = (ev) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const base64 = floatTo16BitPcmBase64(ev.inputBuffer.getChannelData(0));
        ws.send(JSON.stringify({ audio: base64 }));
      };
    } catch (err: unknown) {
      setLiveError(
        (err as { message?: string })?.message ||
          "No se pudo acceder al micrófono."
      );
      stopLiveTranslate();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold text-white tracking-tight">
            Taller del Club
          </h2>
          <p className="text-sm text-slate-400">
            Personaliza tu escudo por capas, evalúa tu plantilla con el Ojeador IA o traduce comentarios en vivo.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D161F] border border-white/10">
          <button
            onClick={() => setTab("CREST")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              tab === "CREST" ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Escudo SVG
          </button>
          <button
            onClick={() => setTab("SCOUT")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              tab === "SCOUT" ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Ojeador IA
          </button>
          <button
            onClick={() => setTab("TRANSLATE")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              tab === "TRANSLATE" ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            Traductor en Vivo
          </button>
        </div>
      </div>

      {/* ── TAB 1: Layered SVG Crest Editor ────────────────────── */}
      {tab === "CREST" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Preview Canvas */}
          <div className="lg:col-span-5 rounded-xl bg-[#0D161F] border border-white/10 p-6 flex flex-col items-center gap-5">
            <div className="w-60 h-64 rounded-xl bg-[#060B10] border border-white/10 flex items-center justify-center p-4">
              <ClubCrestSvg crest={draftCrest} size={210} />
            </div>

            <div className="w-full grid grid-cols-2 gap-3">
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                Nombre del Club
                <input
                  type="text"
                  maxLength={14}
                  value={draftCrest.teamName}
                  onChange={(e) => setDraftCrest((p) => ({ ...p, teamName: e.target.value }))}
                  className="px-3 py-2 rounded-lg bg-[#060B10] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                Siglas (3 letras)
                <input
                  type="text"
                  maxLength={3}
                  value={draftCrest.shortCode}
                  onChange={(e) =>
                    setDraftCrest((p) => ({ ...p, shortCode: e.target.value.toUpperCase() }))
                  }
                  className="px-3 py-2 rounded-lg bg-[#060B10] border border-white/15 text-sm text-white uppercase focus:outline-none focus:border-emerald-400"
                />
              </label>
            </div>

            <div className="w-full grid grid-cols-3 gap-3 text-xs text-slate-400">
              <label className="flex flex-col gap-1">
                Kit Primario
                <input
                  type="color"
                  value={draftCrest.primaryColor}
                  onChange={(e) => setDraftCrest((p) => ({ ...p, primaryColor: e.target.value }))}
                  className="w-full h-9 rounded cursor-pointer bg-transparent border border-white/15"
                />
              </label>
              <label className="flex flex-col gap-1">
                Kit Secundario
                <input
                  type="color"
                  value={draftCrest.secondaryColor}
                  onChange={(e) => setDraftCrest((p) => ({ ...p, secondaryColor: e.target.value }))}
                  className="w-full h-9 rounded cursor-pointer bg-transparent border border-white/15"
                />
              </label>
              <label className="flex flex-col gap-1">
                Acento Oro
                <input
                  type="color"
                  value={draftCrest.accentColor}
                  onChange={(e) => setDraftCrest((p) => ({ ...p, accentColor: e.target.value }))}
                  className="w-full h-9 rounded cursor-pointer bg-transparent border border-white/15"
                />
              </label>
            </div>

            <div className="w-full flex items-center gap-3">
              <button
                onClick={handleSaveCrest}
                className="flex-1 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-lg font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Save className="w-4 h-4" />
                Guardar en el Club
              </button>
              <button
                onClick={handleExportSvg}
                className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-display text-lg font-bold flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                SVG
              </button>
            </div>
            {crestSavedMsg && <p className="text-xs text-emerald-400">{crestSavedMsg}</p>}
          </div>

          {/* Layer Stack Editor */}
          <div className="lg:col-span-7 rounded-xl bg-[#0D161F] border border-white/10 p-5 space-y-3">
            <div className="border-b border-white/10 pb-2">
              <h3 className="font-display text-2xl font-bold text-white">Capas Vectoriales</h3>
              <p className="text-xs text-slate-400">
                Activa, reordena, cambia el estilo o colorea cada capa del escudo SVG.
              </p>
            </div>

            <div className="space-y-2.5">
              {draftCrest.layers.map((layer, idx) => {
                const variants =
                  layer.kind === "shield"
                    ? ["classic", "royal", "diamond", "circle"]
                    : layer.kind === "pattern"
                    ? ["diagonal", "stripes", "half", "chevron"]
                    : layer.kind === "motif"
                    ? ["ball", "bolt", "wings", "monogram"]
                    : layer.kind === "crown"
                    ? ["royal", "crest", "none"]
                    : layer.kind === "stars"
                    ? ["one", "two", "three"]
                    : ["ribbon"];

                return (
                  <div
                    key={layer.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#081018] border border-white/10"
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
                        title="Mostrar u ocultar capa"
                        className={`p-1.5 rounded-md ${
                          layer.visible ? "text-emerald-400 bg-emerald-500/10" : "text-slate-500 bg-white/5"
                        }`}
                      >
                        {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <span className="text-sm font-semibold text-white">{layer.label}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {variants.length > 1 && (
                        <select
                          value={layer.variant}
                          onChange={(e) => updateLayer(layer.id, { variant: e.target.value })}
                          className="px-2 py-1 rounded bg-[#0D161F] border border-white/15 text-xs text-slate-200 focus:outline-none"
                        >
                          {variants.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="color"
                        value={layer.color}
                        onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
                        className="w-7 h-7 rounded cursor-pointer border border-white/15 bg-transparent"
                      />
                      <button
                        onClick={() => moveLayer(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-white/10 text-slate-400 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveLayer(idx, 1)}
                        disabled={idx === draftCrest.layers.length - 1}
                        className="p-1 rounded hover:bg-white/10 text-slate-400 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: AI Tactical Scout (Gemini Decision 2) ─────── */}
      {tab === "SCOUT" && (
        <div className="rounded-xl bg-[#0D161F] border border-white/10 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-bold text-white">
                Ojeador Táctico Calibrado
              </h3>
              <p className="text-sm text-slate-400">
                Evalúa probabilidades reales de rendimiento, rol óptimo y nivel competitivo con Gemini Decision 2.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#081018] border border-white/10">
                <button
                  onClick={() => setScoutMode("squad")}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    scoutMode === "squad" ? "bg-emerald-500 text-slate-950" : "text-slate-300"
                  }`}
                >
                  Mi Plantilla
                </button>
                <button
                  onClick={() => setScoutMode("card")}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    scoutMode === "card" ? "bg-emerald-500 text-slate-950" : "text-slate-300"
                  }`}
                >
                  Una Carta
                </button>
              </div>

              {scoutMode === "card" && (
                <select
                  value={selectedCardUid}
                  onChange={(e) => setSelectedCardUid(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#081018] border border-white/15 text-xs text-white focus:outline-none"
                >
                  {save.ownedCards.map((o) => {
                    const c = getCardById(o.cardId);
                    return (
                      <option key={o.uid} value={o.uid}>
                        {getEffectiveOvr(o)} {c.position} · {c.name}
                      </option>
                    );
                  })}
                </select>
              )}

              <button
                onClick={runScoutEvaluation}
                disabled={scoutLoading}
                className="px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-lg font-bold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {scoutLoading ? "Analizando..." : "Evaluar ahora"}
              </button>
            </div>
          </div>

          {scoutError && (
            <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {scoutError}
            </div>
          )}

          {scoutResult && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {Object.entries(scoutResult.answers).map(([key, ans]) => (
                <div
                  key={key}
                  className="p-4 rounded-lg bg-[#081018] border border-white/10 space-y-2"
                >
                  <div className="text-xs text-slate-400 uppercase tracking-wider">
                    {key === "meta_tier"
                      ? "Nivel Meta"
                      : key === "squad_rating"
                      ? "Nivel del Equipo"
                      : key === "is_endgame"
                      ? "¿Apta para Final de Temporada?"
                      : key === "champions_ready"
                      ? "¿Lista para División Campeones?"
                      : key === "needs_gk_upgrade"
                      ? "¿Urgencia de mejorar Portero?"
                      : key === "tactical_identity"
                      ? "Identidad Táctica"
                      : "Rol Recomendado"}
                  </div>

                  {ans.type === "score" && (
                    <>
                      <div className="font-display text-4xl font-extrabold text-amber-300 tabular-nums">
                        {ans.score.toFixed(2)} / 4.00
                      </div>
                      <p className="text-xs text-slate-300">
                        {ans.legend[String(Math.round(ans.score))] ?? ""}
                      </p>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mt-2">
                        <div
                          className="h-full bg-amber-300"
                          style={{ width: `${Math.min(100, (ans.score / 4) * 100)}%` }}
                        />
                      </div>
                    </>
                  )}

                  {ans.type === "noul" && (
                    <>
                      <div className="font-display text-4xl font-extrabold text-emerald-400 tabular-nums">
                        {Math.round(ans.noul * 100)}% Sí
                      </div>
                      <p className="text-xs text-slate-400 font-mono-num">
                        Confianza calibrada: {Math.round(ans.confidence * 100)}%
                      </p>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mt-2">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${Math.round(ans.noul * 100)}%` }}
                        />
                      </div>
                    </>
                  )}

                  {ans.type === "choice" && (
                    <>
                      <div className="font-display text-2xl font-extrabold text-sky-300">
                        {CHOICE_LABELS[ans.choice] ?? ans.choice}
                      </div>
                      <p className="text-xs text-slate-400 font-mono-num">
                        Probabilidad: {Math.round(ans.confidence * 100)}%
                      </p>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: Live Speech-to-Speech Commentary Translator ─── */}
      {tab === "TRANSLATE" && (
        <div className="rounded-xl bg-[#0D161F] border border-white/10 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-bold text-white">
                Traductor de Comentarios en Vivo
              </h3>
              <p className="text-sm text-slate-400">
                Habla por el micrófono para traducir narraciones o indicaciones tácticas en tiempo real con Gemini 4 Live Translate.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={targetLang}
                disabled={liveActive}
                onChange={(e) => setTargetLang(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#081018] border border-white/15 text-sm text-white focus:outline-none disabled:opacity-60"
              >
                {TARGET_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    Idioma destino: {l.label}
                  </option>
                ))}
              </select>

              {!liveActive ? (
                <button
                  onClick={startLiveTranslate}
                  className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-lg font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <Mic className="w-4 h-4" />
                  Iniciar
                </button>
              ) : (
                <button
                  onClick={stopLiveTranslate}
                  className="px-5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-display text-lg font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <MicOff className="w-4 h-4" />
                  Detener
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-400">{liveStatus}</p>

          {liveError && (
            <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {liveError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-[#081018] border border-white/10 min-h-[120px]">
              <div className="text-xs text-slate-400 mb-2">Audio original</div>
              <p className="text-sm text-slate-200 leading-relaxed">
                {inputTranscript || "Empieza a hablar para ver la transcripción..."}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#081018] border border-emerald-500/25 min-h-[120px]">
              <div className="text-xs text-emerald-400 mb-2">Traducción en tiempo real</div>
              <p className="text-sm text-white leading-relaxed">
                {outputTranscript || "Aquí aparecerá y se reproducirá la voz traducida..."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
