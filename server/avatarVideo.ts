import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

export const AVATAR_VIDEO_MODEL = "gemini-omni-1.2-flash";

const PUBLIC_ASSETS_ROOT = path.resolve(process.cwd(), "public", "assets");
export const GENERATED_AVATAR_DIR = path.resolve(
  process.cwd(),
  "public",
  "assets",
  "avatar",
  "generated"
);

const SAFE_VOICE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

let cachedMediaBetaAi: GoogleGenAI | null = null;
function getMediaBetaAi(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  if (!cachedMediaBetaAi) {
    cachedMediaBetaAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        timeout: 300_000,
        headers: { "User-Agent": "aistudio-build" },
      },
    });
  }
  return cachedMediaBetaAi;
}

export function sanitizeVoiceId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!SAFE_VOICE_ID_RE.test(trimmed)) return null;
  return trimmed;
}

export function getGeneratedAvatarVideoInfo(voiceId: string): {
  exists: boolean;
  videoUrl: string | null;
} {
  const safeId = sanitizeVoiceId(voiceId);
  if (!safeId) return { exists: false, videoUrl: null };
  const filePath = path.join(GENERATED_AVATAR_DIR, `${safeId}_talking.mp4`);
  if (fs.existsSync(filePath)) {
    return {
      exists: true,
      videoUrl: `/assets/avatar/generated/${safeId}_talking.mp4`,
    };
  }
  return { exists: false, videoUrl: null };
}

function resolveSafePortraitFile(
  voiceId: string,
  avatarUrl?: string
): { filePath: string; mimeType: string } | null {
  // Prefer the ring-free studio poster for the Founder voice
  if (voiceId === "niraj_founder_voice") {
    const posterPath = path.resolve(
      PUBLIC_ASSETS_ROOT,
      "avatar",
      "niraj_poster.jpg"
    );
    if (fs.existsSync(posterPath)) {
      return { filePath: posterPath, mimeType: "image/jpeg" };
    }
  }

  if (typeof avatarUrl === "string" && avatarUrl.startsWith("/assets/")) {
    const cleanRel = avatarUrl.split("?")[0].replace(/^\/assets\//, "");
    const resolved = path.resolve(PUBLIC_ASSETS_ROOT, cleanRel);
    if (
      resolved.startsWith(PUBLIC_ASSETS_ROOT + path.sep) &&
      fs.existsSync(resolved)
    ) {
      const ext = path.extname(resolved).toLowerCase();
      const mimeType =
        ext === ".png"
          ? "image/png"
          : ext === ".webp"
            ? "image/webp"
            : "image/jpeg";
      return { filePath: resolved, mimeType };
    }
  }

  for (const ext of [".jpg", ".jpeg", ".png", ".webp"]) {
    const candidate = path.resolve(
      PUBLIC_ASSETS_ROOT,
      "voices",
      `${voiceId}${ext}`
    );
    if (
      candidate.startsWith(PUBLIC_ASSETS_ROOT + path.sep) &&
      fs.existsSync(candidate)
    ) {
      const mimeType =
        ext === ".png"
          ? "image/png"
          : ext === ".webp"
            ? "image/webp"
            : "image/jpeg";
      return { filePath: candidate, mimeType };
    }
  }

  return null;
}

export async function generateTalkingAvatarVideo(params: {
  voiceId: string;
  avatarUrl?: string;
  speakerName?: string;
  gender?: string;
  isKid?: boolean;
  isCartoon?: boolean;
}): Promise<{ videoUrl: string; cached: boolean }> {
  const safeId = sanitizeVoiceId(params.voiceId);
  if (!safeId) {
    throw new Error("Invalid voiceId.");
  }

  const existing = getGeneratedAvatarVideoInfo(safeId);
  if (existing.exists && existing.videoUrl) {
    return { videoUrl: existing.videoUrl, cached: true };
  }

  const portrait = resolveSafePortraitFile(safeId, params.avatarUrl);
  if (!portrait) {
    throw new Error("Profile photo for this voice was not found on the server.");
  }

  const imageBytes = fs.readFileSync(portrait.filePath);
  const base64Image = imageBytes.toString("base64");

  const personaDesc = params.isCartoon
    ? "lively animated character"
    : params.isKid
      ? "cute cheerful smiling child"
      : String(params.gender || "").toLowerCase() === "female"
        ? "warm, graceful, gentle smiling woman teacher"
        : "warm, friendly, confident smiling man teacher";

  const prompt = [
    `Animate this exact portrait of ${params.speakerName || "the person"} into a smooth, natural, photorealistic live video call clip.`,
    `Keep the EXACT same face, skin tone, hairstyle, clothing, and identity from the input photo without altering facial features or adding facial hair.`,
    `If there is any circular border or ring in the photo, seamlessly remove it into a clean dark studio video-call backdrop.`,
    `The ${personaDesc} looks directly into the camera, blinks naturally, smiles gently, nods subtly, and speaks warmly with natural lip movement and calm subtle head/shoulder motion as if explaining a lesson on a real face-to-face video call.`,
    `Steady locked-off camera, clean studio lighting, no text, no watermarks, seamless loopable motion.`,
  ].join(" ");

  const mediaBetaAi = getMediaBetaAi();
  const interaction = await mediaBetaAi.interactions.create(
    {
      model: AVATAR_VIDEO_MODEL,
      input: [
        {
          type: "image",
          data: base64Image,
          mime_type: portrait.mimeType,
        },
        {
          type: "text",
          text: prompt,
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: "video",
        aspect_ratio: "9:16",
        duration: "6s",
        resolution: "720p",
      },
    },
    { timeout: 300_000 }
  );

  const videoPart = interaction.output_video;
  let videoBuffer: Buffer;
  if (videoPart?.data) {
    videoBuffer = Buffer.from(videoPart.data, "base64");
  } else if (videoPart?.uri) {
    const parsedUri = new URL(videoPart.uri);
    if (
      parsedUri.protocol !== "https:" ||
      parsedUri.hostname !== "generativelanguage.googleapis.com"
    ) {
      throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
    }
    const upstream = await fetch(parsedUri, {
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    });
    if (!upstream.ok) {
      throw new Error(`Video download failed: HTTP ${upstream.status}`);
    }
    videoBuffer = Buffer.from(await upstream.arrayBuffer());
  } else {
    throw new Error(
      `No video output returned (status: ${interaction.status ?? "unknown"}).`
    );
  }

  fs.mkdirSync(GENERATED_AVATAR_DIR, { recursive: true });
  const outFile = path.join(GENERATED_AVATAR_DIR, `${safeId}_talking.mp4`);
  fs.writeFileSync(outFile, videoBuffer);

  return {
    videoUrl: `/assets/avatar/generated/${safeId}_talking.mp4`,
    cached: false,
  };
}
