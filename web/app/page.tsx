"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Fuente = {
  titulo?: string;
  articulo?: string;
  tipo?: string;
  fuente?: string;
  similitud?: number;
};

type Mensaje = {
  rol: "user" | "assistant";
  contenido: string;
  fuentes?: Fuente[];
  dominio?: string;
};

const DOMINIO_LABEL: Record<string, string> = {
  tributario: "Especialista Tributario",
  auditoria: "Especialista en Auditoría",
  general: "Asistente General",
};

const CARGANDO = [
  "Identificando tu consulta…",
  "Buscando en la normativa boliviana…",
  "Analizando los artículos relevantes…",
  "Redactando una respuesta fundamentada…",
];

const SUGERENCIAS = [
  "¿Qué es el RAU y a quién aplica?",
  "Quiero abrir mi empresa agropecuaria en Santa Cruz y sacar un crédito, ayúdame",
  "¿Cómo funciona la facturación electrónica en Bolivia?",
  "¿Qué diferencia hay entre el régimen general y el simplificado?",
];

export default function Page() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [input, setInput] = useState("");
  const [cargando, setCargando] = useState(false);
  const [cargaIdx, setCargaIdx] = useState(0);
  const [convId, setConvId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<{ nombre: string; texto: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setConvId(localStorage.getItem("auditoria_conv_id"));
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [mensajes, cargando]);

  useEffect(() => {
    if (!cargando) return;
    const t = setInterval(() => setCargaIdx((i) => (i + 1) % CARGANDO.length), 1800);
    return () => clearInterval(t);
  }, [cargando]);

  async function subirArchivo(file: File) {
    setError(null);
    setSubiendo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "No se pudo procesar el archivo");
      setDoc({ nombre: data.nombre, texto: data.texto });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al subir el archivo.");
    } finally {
      setSubiendo(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function enviar(texto: string) {
    const pregunta = texto.trim();
    if ((!pregunta && !doc) || cargando) return;
    setError(null);
    setInput("");
    const adjunto = doc;
    setDoc(null);
    const etiqueta = adjunto
      ? `${pregunta || "Analiza este documento, por favor"}\n\n📎 *${adjunto.nombre}*`
      : pregunta;
    setMensajes((m) => [...m, { rol: "user", contenido: etiqueta }]);
    setCargando(true);
    setCargaIdx(0);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mensaje: pregunta || "Analiza este documento, por favor",
          conversacion_id: convId,
          documento_texto: adjunto?.texto || "",
          documento_nombre: adjunto?.nombre || "",
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "Error del servidor");
      if (data.conversacion_id) {
        setConvId(data.conversacion_id);
        localStorage.setItem("auditoria_conv_id", data.conversacion_id);
      }
      setMensajes((m) => [
        ...m,
        {
          rol: "assistant",
          contenido: data.respuesta || "Sin respuesta.",
          fuentes: data.fuentes || [],
          dominio: data.dominio,
        },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo conectar con el agente.");
    } finally {
      setCargando(false);
    }
  }

  function nuevaConversacion() {
    setMensajes([]);
    setConvId(null);
    setError(null);
    localStorage.removeItem("auditoria_conv_id");
  }

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-lg font-bold text-white shadow-sm">
              AI
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight text-brand-900">AuditorIA</h1>
              <p className="text-xs text-slate-500">
                Auditor tributario con IA · Bolivia
              </p>
            </div>
          </div>
          <button
            onClick={nuevaConversacion}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Nueva consulta
          </button>
        </div>
      </header>

      {/* Mensajes */}
      <main ref={scrollRef} className="scroll-thin flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6">
          {mensajes.length === 0 && !cargando && (
            <div className="animate-fade-up pt-6 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-700 text-2xl font-bold text-white shadow-md">
                AI
              </div>
              <h2 className="text-2xl font-bold text-brand-900">
                Hola, soy AuditorIA 👋
              </h2>
              <p className="mx-auto mt-2 max-w-md text-slate-500">
                Tu auditor tributario con IA. Pregúntame sobre impuestos, regímenes,
                facturación o auditoría en Bolivia, o cuéntame tu caso para una
                asesoría.
              </p>
              <div className="mx-auto mt-6 grid max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGERENCIAS.map((s) => (
                  <button
                    key={s}
                    onClick={() => enviar(s)}
                    className="rounded-xl border border-slate-200 bg-white p-3 text-left text-sm text-slate-700 shadow-sm transition hover:border-brand-600 hover:bg-brand-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-5">
            {mensajes.map((m, i) => (
              <MensajeBurbuja key={i} m={m} />
            ))}

            {cargando && (
              <div className="animate-fade-up flex items-center gap-2 text-sm text-slate-500">
                <span className="flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600" />
                </span>
                {CARGANDO[cargaIdx]}
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                ⚠️ {error}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Input */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-3">
          {(doc || subiendo) && (
            <div className="mb-2 flex items-center gap-2 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">
              {subiendo ? (
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" />
                  Procesando documento…
                </span>
              ) : (
                <>
                  <span>📎</span>
                  <span className="flex-1 truncate font-medium">{doc?.nombre}</span>
                  <button
                    onClick={() => setDoc(null)}
                    className="text-brand-600 hover:text-brand-900"
                    aria-label="Quitar adjunto"
                  >
                    ✕
                  </button>
                </>
              )}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviar(input);
            }}
            className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-brand-600 focus-within:bg-white"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) subirArchivo(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={subiendo || cargando}
              title="Adjuntar PDF, Word, Excel o imagen"
              className="rounded-xl border border-slate-200 px-3 py-2 text-lg text-slate-500 transition hover:border-brand-600 hover:text-brand-700 disabled:opacity-40"
            >
              📎
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviar(input);
                }
              }}
              rows={1}
              placeholder="Escribe tu consulta o adjunta un documento…"
              className="max-h-40 flex-1 resize-none bg-transparent px-2 py-1.5 text-slate-800 outline-none placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={cargando || subiendo || (!input.trim() && !doc)}
              className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Enviar
            </button>
          </form>
          <p className="mt-2 text-center text-xs text-slate-400">
            Información orientativa. No sustituye la asesoría de un profesional habilitado.
          </p>
        </div>
      </footer>
    </div>
  );
}

function MensajeBurbuja({ m }: { m: Mensaje }) {
  if (m.rol === "user") {
    return (
      <div className="animate-fade-up flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-700 px-4 py-2.5 text-white shadow-sm">
          {m.contenido}
        </div>
      </div>
    );
  }
  return (
    <div className="animate-fade-up flex justify-start">
      <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 shadow-sm">
        {m.dominio && (
          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-accent-500/10 px-2 py-0.5 text-xs font-medium text-accent-600">
            ● {DOMINIO_LABEL[m.dominio] || "AuditorIA"}
          </span>
        )}
        <div className="prose-chat text-slate-800">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.contenido}</ReactMarkdown>
        </div>
        {m.fuentes && m.fuentes.length > 0 && (
          <details className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium text-slate-600">
              📚 Fuentes citadas ({m.fuentes.length})
            </summary>
            <ul className="mt-2 space-y-1.5">
              {m.fuentes.map((f, i) => (
                <li key={i} className="text-slate-600">
                  <span className="font-medium text-slate-800">[{i + 1}]</span>{" "}
                  {f.titulo} · {f.tipo} {f.articulo}
                  {typeof f.similitud === "number" && (
                    <span className="text-slate-400"> · {(f.similitud * 100).toFixed(0)}%</span>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
