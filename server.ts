import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Lazily initialize the Gemini API client to ensure that if the API key
// is initially empty, the application will boot successfully and guide the user.
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for AI Avionics Diagnosis
  app.post("/api/diagnose", async (req, res) => {
    try {
      const { systemState, userMessage } = req.body;
      const client = getGeminiClient();

      if (!client) {
        return res.status(500).json({
          error: "GEMINI_API_KEY is not defined. Please configure it in your Secrets / Environment settings.",
        });
      }

      const prompt = `
You are the AeroLab Systems AI Core, a highly intelligent server-side avionics diagnostic engine integrated into a mission-critical military/aerospace testing suite.
Your tone is highly professional, technical, calm, objective, and styled with high-density aerospace telemetry jargon. Keep things authentic to avionics (SPI, I2C, UART, electrical tolerances, attitude indicators, flight telemetry).

CURRENT HARDWARE & SIMULATION STATE:
${JSON.stringify(systemState, null, 2)}

USER INQUIRY / CONTEXT:
${userMessage || "Perform a general system health check and print a diagnostic telemetry report."}

Provide a comprehensive, modular diagnostic report wrapped in monospaced format text. Include:
1. DIAGNOSTIC RADAR ANALYSIS (nominal values vs detected issues, such as STM32 voltage level conflicts, SPI timing, rocket pitch states, or noise statistics).
2. ROOT CAUSE SUMMARY (explain logically why the problem occurs, e.g., electrical overstress due to connecting 5V devices directly to a 3.3V power node).
3. ENGINEERING PROTOCOL RECOMMENDATIONS (the precise step-by-step resolution steps for engineers to take).

Keep your response highly structured and readable, utilizing clear headers. Wrap the final output strictly inside helpful text block layout (do not include unrequested conversational filler outside of the diagnostic protocol report).
`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini server error:", error);
      res.status(500).json({ error: error.message || "Unknown error during AI core processing." });
    }
  });

  // Serve Frontend assets using Vite middleware or Express static serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AeroLab Server running on port ${PORT}`);
  });
}

startServer();
