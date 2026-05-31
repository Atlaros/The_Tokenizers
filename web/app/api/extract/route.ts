import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { logRequest } from "@/lib/logger";

// Procesa archivos en el servidor (seguro): PDF, Word, Excel e imágenes.
// Devuelve el texto extraído para adjuntarlo como contexto del agente.
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_CHARS = 12000; // límite para no exceder el contexto del LLM
const VISION_MODEL = process.env.GEMINI_VISION_MODEL || "gemini-2.0-flash";

function recortar(t: string): string {
  const limpio = (t || "").replace(/\u0000/g, "").trim();
  return limpio.length > MAX_CHARS
    ? limpio.slice(0, MAX_CHARS) + "\n…[documento truncado por longitud]"
    : limpio;
}

async function extraerImagen(buf: Buffer, mime: string): Promise<string> {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new Error("Falta GOOGLE_API_KEY para procesar imágenes");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${VISION_MODEL}:generateContent?key=${key}`;
  const body = {
    contents: [
      {
        parts: [
          {
            text:
              "Extrae TODO el contenido legible de esta imagen (puede ser una factura, " +
              "balance, estado financiero o documento contable). Devuelve el texto y los " +
              "datos numéricos de forma estructurada y fiel, sin inventar nada.",
          },
          { inlineData: { mimeType: mime, data: buf.toString("base64") } },
        ],
      },
    ],
  };
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  if (!r.ok) throw new Error(`Gemini Vision respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const data = await r.json();
  return data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("\n") || "";
}

export async function POST(req: NextRequest) {
  const startTime = Date.now();
  let status = 200;
  let userEmail = "";
  let file: File | null = null;
  let nombre = "";
  let ext = "";
  let size = 0;

  try {
    const user = await getUser(req);
    if (user) {
      userEmail = user.email || "";
    }

    try {
      const form = await req.formData();
      file = form.get("file") as File | null;
    } catch {
      status = 400;
      return NextResponse.json({ error: "No se pudo leer el archivo" }, { status: 400 });
    }
    if (!file) {
      status = 400;
      return NextResponse.json({ error: "No se adjuntó archivo" }, { status: 400 });
    }

    nombre = file.name || "archivo";
    ext = nombre.toLowerCase().split(".").pop() || "";
    size = file.size;

    if (file.size > 15 * 1024 * 1024) {
      status = 413;
      return NextResponse.json({ error: "El archivo supera 15 MB" }, { status: 413 });
    }

    const mime = file.type || "";
    const buf = Buffer.from(await file.arrayBuffer());

    let texto = "";
    if (ext === "pdf" || mime === "application/pdf") {
      const pdf = (await import("pdf-parse/lib/pdf-parse.js")).default;
      texto = (await pdf(buf)).text;
    } else if (ext === "docx" || mime.includes("wordprocessingml")) {
      const mammoth = await import("mammoth");
      texto = (await mammoth.extractRawText({ buffer: buf })).value;
    } else if (["xlsx", "xls", "csv"].includes(ext) || mime.includes("spreadsheet")) {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(buf, { type: "buffer" });
      texto = wb.SheetNames.map(
        (n) => `### Hoja: ${n}\n${XLSX.utils.sheet_to_csv(wb.Sheets[n])}`
      ).join("\n\n");
    } else if (["png", "jpg", "jpeg", "webp", "gif", "bmp"].includes(ext) || mime.startsWith("image/")) {
      texto = await extraerImagen(buf, mime || "image/png");
    } else if (["txt", "md"].includes(ext) || mime.startsWith("text/")) {
      texto = buf.toString("utf-8");
    } else {
      status = 415;
      return NextResponse.json(
        { error: `Formato no soportado: .${ext}. Usa PDF, Word, Excel, imagen o texto.` },
        { status: 415 }
      );
    }

    texto = recortar(texto);
    if (!texto) {
      status = 422;
      return NextResponse.json(
        { error: "No se pudo extraer texto (¿documento vacío o imagen ilegible?)" },
        { status: 422 }
      );
    }
    status = 200;
    return NextResponse.json({ nombre, tipo: ext, texto });
  } catch (e: unknown) {
    status = 500;
    return NextResponse.json(
      { error: "Error al procesar el archivo", detail: String(e) },
      { status: 500 }
    );
  } finally {
    logRequest("/api/extract", "POST", status, startTime, {
      email: userEmail,
      archivo_nombre: nombre,
      archivo_extension: ext,
      archivo_tamano: size,
    });
  }
}
