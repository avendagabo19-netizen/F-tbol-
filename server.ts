import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { WebSocketServer, WebSocket } from "ws";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

// Dedicated v1beta clients required for Decisions API (gemini-decision-2)
// and Live API (gemini-4-live-translate).
const decisionsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Health route
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Calibrated Squad & Card Scout powered by Gemini Decision 2 (Decisions API)
  app.post("/api/scout-evaluate", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY no está configurada en el servidor.",
      });
      return;
    }

    const { mode, payload } = req.body ?? {};
    if (!mode || !payload || (mode !== "card" && mode !== "squad")) {
      res.status(400).json({ error: "Solicitud inválida. Envía mode ('card' | 'squad') y payload." });
      return;
    }

    try {
      const sanitizedInput = JSON.stringify(payload).slice(0, 12000);

      const cardQuestions = {
        meta_tier: {
          type: "score" as const,
          instructions:
            "Evaluate this football card's competitive meta strength on an ordered scale considering OVR, pace, shooting, passing, dribbling, defending, physicality, weak foot, and skill moves.",
          criteria: [
            "Suplente básico: solo útil al empezar el club.",
            "Titular sólido: buen rendimiento en divisiones bajas.",
            "Competitivo: rinde en torneos y divisiones medias.",
            "Élite del juego: determinante en casi cualquier partido.",
            "Roto / Top Meta absoluto: carta indispensable de campeonato.",
          ],
        },
        is_endgame: {
          type: "noul" as const,
          instructions:
            "Is this card strong enough (endgame tier) to start in a top Champions Division squad without needing immediate replacement?",
          criteria: {
            true_description: "High OVR (96+) with elite balanced key stats for its position.",
            false_description: "Lower OVR or notable weaknesses that limit endgame play.",
          },
        },
        best_role: {
          type: "choice" as const,
          instructions:
            "Which tactical pitch archetype best maximizes this player's exact attributes?",
          criteria: {
            finisher: "Clinical box striker / goal poacher.",
            playmaker: "Creative passer and tempo controller.",
            dribbler: "Agile winger / ball carrier who breaks lines.",
            destroyer: "Dominant tackler and physical ball winner.",
            sweeper_keeper: "Shot-stopper and aerial guardian.",
          },
        },
      };

      const squadQuestions = {
        squad_rating: {
          type: "score" as const,
          instructions:
            "Evaluate the overall strength, positional balance, and chemistry of this 7-player football starting lineup.",
          criteria: [
            "Equipo inicial: necesita refuerzos en varias líneas.",
            "Equipo equilibrado: base decente con margen de mejora.",
            "Equipo competitivo: puede pelear el título amateur/profesional.",
            "Equipo de élite: preparado para Leyenda y Clase Mundial.",
            "Equipo Galáctico: plantilla campeona en todas las líneas.",
          ],
        },
        champions_ready: {
          type: "noul" as const,
          instructions:
            "Is this starting 7 lineup ready to win against World Class / Champions Division opponents?",
          criteria: {
            true_description: "Strong OVR (93+), high chemistry, no weak defensive or goalkeeper gap.",
            false_description: "Notable low-rated players, poor chemistry, or tactical imbalance.",
          },
        },
        tactical_identity: {
          type: "choice" as const,
          instructions:
            "Based on average player stats across lines, which tactical identity fits this lineup best?",
          criteria: {
            high_press: "Fast, aggressive team built to press high and counter fast.",
            possession: "High passing and dribbling midfield built to dominate the ball.",
            direct_attack: "Powerful strikers and physical spine for vertical transitions.",
            catenaccio: "Iron defense and elite goalkeeper built around clean sheets.",
          },
        },
        needs_gk_upgrade: {
          type: "noul" as const,
          instructions:
            "Does the goalkeeper noticeably lag behind the outfield average rating by 3 or more points?",
        },
      };

      const result = await decisionsAi.decisions.create({
        model: "gemini-decision-2",
        input: [{ type: "text", text: `Football data to evaluate:\n${sanitizedInput}` }],
        questions: mode === "card" ? cardQuestions : squadQuestions,
      });

      if (!result.answers) {
        res.status(502).json({
          error: "El modelo no devolvió respuestas calibradas.",
          promptFeedback: result.prompt_feedback ?? null,
        });
        return;
      }

      res.json({
        model: "gemini-decision-2",
        mode,
        answers: result.answers,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      console.error("[scout-evaluate] Error:", errorObj?.message ?? err);
      const status = typeof errorObj?.status === "number" && errorObj.status >= 400 && errorObj.status < 600
        ? errorObj.status
        : 500;
      res.status(status).json({
        error:
          errorObj?.message ||
          "Error al evaluar con Gemini Decision 2. Verifica tu clave en Settings > Secrets.",
      });
    }
  });

  // Mount Vite middleware in dev, static dist in prod
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = http.createServer(app);

  // WebSocket bridge for real-time speech-to-speech commentary translation
  // powered by gemini-4-live-translate (v1beta Live API)
  const wss = new WebSocketServer({ server, path: "/api/live-translate" });

  wss.on("connection", async (clientWs: WebSocket, req) => {
    const url = new URL(req.url ?? "/api/live-translate", `http://${req.headers.host ?? "localhost"}`);
    const targetLang = (url.searchParams.get("target") || "en").slice(0, 10);
    const allowedLangs = new Set(["es", "en", "pt", "fr", "it", "de", "ja", "ar"]);
    const targetLanguageCode = allowedLangs.has(targetLang) ? targetLang : "en";
    const voiceName = url.searchParams.get("voice") || "";

    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({ type: "error", message: "GEMINI_API_KEY no está configurada en el servidor." })
      );
      clientWs.close();
      return;
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;

    try {
      const speechConfig =
        voiceName && ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"].includes(voiceName)
          ? { voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
          : undefined;

      session = await liveAi.live.connect({
        model: "gemini-4-live-translate",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
          ...(speechConfig ? { speechConfig } : {}),
        },
        callbacks: {
          onopen: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "ready", targetLanguageCode }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "inputTranscript",
                  text: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "outputTranscript",
                  text: content.outputTranscription.text,
                })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: "audio",
                    data: part.inlineData.data,
                  })
                );
              }
            }
          },
          onerror: (err: unknown) => {
            console.error("[live-translate] Upstream error:", err);
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: "error",
                  message: "Error de conexión con Gemini 4 Live Translate.",
                })
              );
            }
          },
          onclose: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "closed" }));
              clientWs.close();
            }
          },
        },
      });
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message ?? "No se pudo iniciar la sesión en vivo.";
      console.error("[live-translate] Connect error:", msg);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: "error", message: msg }));
        clientWs.close();
      }
      return;
    }

    clientWs.on("message", (raw) => {
      if (!session || closed) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.audio && typeof msg.audio === "string") {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }
      } catch {
        // Ignore malformed client audio packet
      }
    });

    clientWs.on("close", () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // Ignore close race
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`ELITE FC 27 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
