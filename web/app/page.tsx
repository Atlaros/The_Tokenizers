"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseBrowser";
import { ThemeToggle } from "@/lib/theme";
import {
  MAX_ADJUNTOS_POR_MENSAJE,
  etiquetaAdjuntosUsuario,
  type DocumentoAdjunto,
} from "@/lib/documentos";

type Fuente = { titulo?: string; articulo?: string; tipo?: string; fuente?: string; similitud?: number };
type Mensaje = { id?: string; rol: "user" | "assistant"; contenido: string; fuentes?: Fuente[]; dominio?: string; feedback?: "like" | "dislike" | null };
type Conversacion = { id: string; titulo: string; created_at: string };

function formatearFecha(iso: string) {
  try {
    return new Intl.DateTimeFormat("es-BO", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function tituloVisible(titulo?: string) {
  const t = (titulo || "").trim();
  if (!t || t === "Nueva consulta") return "Consulta sin título";
  return t;
}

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
  "¿Qué impuestos debo pagar según mi régimen?",
  "¿Cómo funciona la facturación electrónica en Bolivia?",
  "¿Qué diferencia hay entre el régimen general y el simplificado?",
  "¿Qué es el RAU y a quién aplica?",
];

export default function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!authReady) {
    return (
      <div className="app-shell flex h-screen items-center justify-center t-muted">
        Cargando…
      </div>
    );
  }
  if (!session) return <Login />;
  return <Chat session={session} />;
}

/* ───────────────────────── Login ───────────────────────── */
function Login() {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [modo, setModo] = useState<"login" | "signup">("login");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (modo === "signup") {
        const { error } = await supabase.auth.signUp({ email, password: pass });
        if (error) throw error;
        setMsg("Cuenta creada. Si pide confirmación, revisa tu correo; si no, ya puedes ingresar.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error de autenticación");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setMsg(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: typeof window !== "undefined" ? window.location.origin : undefined },
    });
    if (error) setMsg(error.message);
  }

  return (
    <div className="app-shell relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="surface-card w-full max-w-md rounded-2xl border p-8">
        <div className="mb-6 text-center">
          <div className="glow-brand mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-xl font-bold text-white">
            AI
          </div>
          <h1 className="t-heading text-2xl font-bold">AuditorIA</h1>
          <p className="t-muted text-sm">Auditor tributario con IA · Bolivia</p>
        </div>

        <button
          onClick={google}
          className="surface-panel mb-4 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 font-medium t-body transition hover:border-brand-500/50"
        >
          <span className="text-lg">G</span> Continuar con Google
        </button>

        <div className="my-4 flex items-center gap-2 text-xs t-muted">
          <div className="h-px flex-1 bg-[var(--border)]" /> o con tu correo{" "}
          <div className="h-px flex-1 bg-[var(--border)]" />
        </div>

        <form onSubmit={submit} className="space-y-3">
          <input
            type="email"
            required
            placeholder="tu@correo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Contraseña (mín. 6)"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            className="input-field"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 py-2.5 font-semibold text-white shadow-glow-sm transition hover:from-brand-500 hover:to-brand-600 disabled:opacity-50"
          >
            {busy ? "…" : modo === "login" ? "Ingresar" : "Crear cuenta"}
          </button>
        </form>

        {msg && <p className="mt-3 text-center text-sm t-muted">{msg}</p>}

        <button
          onClick={() => setModo(modo === "login" ? "signup" : "login")}
          className="t-link mt-4 w-full text-center text-sm hover:underline"
        >
          {modo === "login" ? "¿No tienes cuenta? Crear una" : "¿Ya tienes cuenta? Ingresar"}
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── Chat ───────────────────────── */
function Chat({ session }: { session: Session }) {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [input, setInput] = useState("");
  const [cargando, setCargando] = useState(false);
  const [cargaIdx, setCargaIdx] = useState(0);
  const [convId, setConvId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [docs, setDocs] = useState<DocumentoAdjunto[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [subiendoN, setSubiendoN] = useState(0);
  const [modo, setModo] = useState<"inicio" | "rapida">("inicio");
  const [convs, setConvs] = useState<Conversacion[]>([]);
  const [sidebar, setSidebar] = useState(true);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const eliminandoRef = useRef(new Set<string>());
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const token = session.access_token;
  const authHeaders = useCallback(
    () => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` }),
    [token]
  );

  const cargarHistorial = useCallback(async () => {
    try {
      const r = await fetch("/api/history", { headers: { Authorization: `Bearer ${token}` } });
      const data = await r.json();
      if (r.ok) setConvs(data.conversaciones || []);
    } catch {
      /* silencioso */
    }
  }, [token]);

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [mensajes, cargando]);

  useEffect(() => {
    if (!cargando) return;
    const t = setInterval(() => setCargaIdx((i) => (i + 1) % CARGANDO.length), 1800);
    return () => clearInterval(t);
  }, [cargando]);

  async function abrirConversacion(id: string) {
    setError(null);
    setModo("inicio");
    try {
      const r = await fetch(`/api/history?conv=${id}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "No se pudo abrir");
      setConvId(id);
      setMensajes(
        (data.mensajes || [])
          .filter((m: { rol: string }) => m.rol !== "system")
          .map((m: { id: string; rol: string; contenido: string; fuentes?: Fuente[]; feedback?: "like" | "dislike" | null }) => ({
            id: m.id,
            rol: m.rol === "assistant" ? "assistant" : "user",
            contenido: m.contenido,
            fuentes: m.fuentes || [],
            feedback: m.feedback || null,
          }))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al abrir la conversación.");
    }
  }

  async function handleFeedback(messageId: string, feedback: "like" | "dislike" | null) {
    setMensajes((prev) =>
      prev.map((msg) => (msg.id === messageId ? { ...msg, feedback } : msg))
    );
    try {
      const r = await fetch("/api/feedback", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ messageId, feedback }),
      });
      if (!r.ok) {
        throw new Error("No se pudo guardar el feedback");
      }
    } catch (e) {
      console.error("Error al guardar feedback:", e);
    }
  }

  async function subirArchivos(fileList: FileList | File[]) {
    const archivos = Array.from(fileList);
    if (!archivos.length) return;

    const espacio = MAX_ADJUNTOS_POR_MENSAJE - docs.length;
    if (espacio <= 0) {
      setError(`Máximo ${MAX_ADJUNTOS_POR_MENSAJE} archivos por mensaje. Quita uno para agregar otro.`);
      return;
    }

    const aProcesar = archivos.slice(0, espacio);
    if (archivos.length > espacio) {
      setError(
        `Solo se procesarán ${espacio} archivo(s). Máximo ${MAX_ADJUNTOS_POR_MENSAJE} por mensaje.`
      );
    } else {
      setError(null);
    }

    setSubiendo(true);
    setSubiendoN(aProcesar.length);

    const nuevos: DocumentoAdjunto[] = [];
    const errores: string[] = [];

    await Promise.all(
      aProcesar.map(async (file) => {
        try {
          const fd = new FormData();
          fd.append("file", file);
          const r = await fetch("/api/extract", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: fd,
          });
          const data = await r.json();
          if (!r.ok) throw new Error(data?.error || "No se pudo procesar");
          nuevos.push({ nombre: data.nombre, texto: data.texto });
        } catch (e) {
          errores.push(
            `${file.name}: ${e instanceof Error ? e.message : "error al procesar"}`
          );
        }
      })
    );

    if (nuevos.length) {
      setDocs((prev) => [...prev, ...nuevos].slice(0, MAX_ADJUNTOS_POR_MENSAJE));
    }
    if (errores.length) {
      setError(errores.join(" · "));
    }

    setSubiendo(false);
    setSubiendoN(0);
    if (fileRef.current) fileRef.current.value = "";
  }

  function quitarAdjunto(index: number) {
    setDocs((prev) => prev.filter((_, i) => i !== index));
  }

  async function enviar(texto: string) {
    const pregunta = texto.trim();
    if ((!pregunta && docs.length === 0) || cargando) return;
    setError(null);
    setInput("");
    const adjuntos = [...docs];
    setDocs([]);
    const etiqueta = etiquetaAdjuntosUsuario(pregunta, adjuntos);
    setMensajes((m) => [...m, { rol: "user", contenido: etiqueta }]);
    setCargando(true);
    setCargaIdx(0);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          mensaje: pregunta || "Analiza los documentos adjuntos, por favor",
          conversacion_id: convId,
          documentos: adjuntos,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        const msg = data?.detail ? `${data.error}: ${data.detail}` : data?.error || "Error del servidor";
        throw new Error(msg);
      }
      const esNueva = !convId;
      if (data.conversacion_id) setConvId(data.conversacion_id);
      setMensajes((m) => {
        const updated = [...m];
        const userMsgIndex = updated.length - 1;
        if (userMsgIndex >= 0 && data.user_message_id) {
          updated[userMsgIndex] = {
            ...updated[userMsgIndex],
            id: data.user_message_id,
          };
        }
        updated.push({
          id: data.assistant_message_id,
          rol: "assistant",
          contenido: data.respuesta || "Sin respuesta.",
          fuentes: data.fuentes || [],
          dominio: data.dominio,
          feedback: null,
        });
        return updated;
      });
      if (esNueva && data.conversacion_id) {
        const titulo = data.titulo || pregunta.slice(0, 55);
        setConvs((prev) => [
          { id: data.conversacion_id, titulo, created_at: new Date().toISOString() },
          ...prev.filter((c) => c.id !== data.conversacion_id),
        ]);
      } else if (esNueva) {
        cargarHistorial();
      }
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
    setModo("inicio");
    setDocs([]);
  }

  async function eliminarConversacion(id: string) {
    if (eliminandoRef.current.has(id)) return;

    const titulo = tituloVisible(convs.find((c) => c.id === id)?.titulo);
    if (!confirm(`¿Eliminar "${titulo}" del historial? Esta acción no se puede deshacer.`)) {
      return;
    }

    eliminandoRef.current.add(id);
    setError(null);
    setEliminandoId(id);

    const eraActiva = convId === id;
    setConvs((prev) => prev.filter((c) => c.id !== id));
    if (eraActiva) nuevaConversacion();

    try {
      const r = await fetch(`/api/history?conv=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok && r.status !== 404) {
        await cargarHistorial();
        throw new Error(data?.error || "No se pudo eliminar");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al eliminar la conversación.");
    } finally {
      eliminandoRef.current.delete(id);
      setEliminandoId(null);
    }
  }

  return (
    <div className="app-shell flex h-screen">
      {/* Sidebar historial */}
      {sidebar && (
        <aside className="surface-panel flex w-64 flex-col border-r">
          <div className="border-b border-theme p-3">
            <button
              onClick={nuevaConversacion}
              className="w-full rounded-lg bg-gradient-to-r from-brand-600 to-brand-700 py-2 text-sm font-semibold text-white shadow-glow-sm transition hover:from-brand-500 hover:to-brand-600"
            >
              + Nueva consulta
            </button>
          </div>
          <div className="scroll-thin flex-1 overflow-y-auto p-2">
            <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide t-muted">
              Historial
            </p>
            {convs.length === 0 && (
              <p className="px-2 py-2 text-sm t-muted">Aún no tienes conversaciones.</p>
            )}
            {convs.map((c) => (
              <div
                key={c.id}
                className={`mt-1 flex items-stretch gap-0.5 rounded-lg ${
                  c.id === convId ? "history-item-active" : ""
                }`}
              >
                <button
                  onClick={() => abrirConversacion(c.id)}
                  disabled={eliminandoId === c.id}
                  className="history-item min-w-0 flex-1 rounded-lg px-2 py-2 text-left text-sm transition disabled:opacity-50"
                  title={tituloVisible(c.titulo)}
                >
                  <span className="block truncate">💬 {tituloVisible(c.titulo)}</span>
                  <span className="mt-0.5 block truncate text-[11px] opacity-70">
                    {formatearFecha(c.created_at)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    void eliminarConversacion(c.id);
                  }}
                  disabled={eliminandoId === c.id}
                  className="btn-ghost rounded-lg px-2 text-sm opacity-50 transition hover:text-red-400 hover:opacity-100 disabled:opacity-30"
                  title="Eliminar conversación"
                  aria-label={`Eliminar ${tituloVisible(c.titulo)}`}
                >
                  {eliminandoId === c.id ? "…" : "✕"}
                </button>
              </div>
            ))}
          </div>
          <div className="border-t border-theme p-3">
            <p className="mb-1 truncate text-xs t-muted">{session.user.email}</p>
            <button
              onClick={() => supabase.auth.signOut()}
              className="btn-ghost text-sm"
            >
              Cerrar sesión
            </button>
          </div>
        </aside>
      )}

      {/* Panel principal */}
      <div className="flex flex-1 flex-col">
        <header className="surface-panel border-b">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSidebar((s) => !s)}
                className="btn-ghost p-1.5"
                title="Mostrar/ocultar historial"
              >
                ☰
              </button>
              <div className="glow-brand flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 font-bold text-white">
                AI
              </div>
              <div>
                <h1 className="t-heading font-bold leading-tight">AuditorIA</h1>
                <p className="t-muted text-xs">Auditor tributario con IA · Bolivia</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main ref={scrollRef} className="scroll-thin flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-4 py-6">
            {mensajes.length === 0 && !cargando && (
              <div className="animate-fade-up pt-6 text-center">
                <div className="glow-brand mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-2xl font-bold text-white">
                  AI
                </div>
                <h2 className="t-heading text-2xl font-bold">Hola, soy AuditorIA 👋</h2>
                <p className="mx-auto mt-2 max-w-md t-muted">
                  Tu auditor tributario con IA para Bolivia. ¿En qué te ayudo hoy?
                </p>
                {modo === "inicio" ? (
                  <div className="mx-auto mt-6 grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setModo("rapida")}
                      className="surface-card rounded-2xl border p-5 text-left transition hover:border-brand-500/50 hover:shadow-glow-sm flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-2xl">📋</div>
                        <h3 className="t-heading mt-2 font-semibold">Consulta rápida</h3>
                        <p className="mt-1 text-sm t-muted">
                          Dudas tributarias, requisitos, trámites y normativa en Bolivia.
                        </p>
                      </div>
                      <div className="mt-4 text-xs font-semibold text-brand-500 dark:text-brand-400">
                        Preguntar ahora →
                      </div>
                    </button>

                    <div
                      className="surface-card rounded-2xl border p-5 text-left transition border-accent-500/20 hover:border-accent-500/40 hover:shadow-glow-sm flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-2xl">🔍</div>
                        <h3 className="t-heading mt-2 font-semibold">
                          Asesoría / Auditoría Completa
                        </h3>
                        <p className="mt-1 text-sm t-muted">
                          Sube tu Balance General, Estado de Resultados o libros de ventas para un análisis profundo.
                        </p>
                      </div>

                      <div className="mt-4 space-y-2">
                        {docs.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              enviar(
                                "Hola, he subido mis documentos para iniciar la asesoría y auditoría de mi empresa."
                              )
                            }
                            className="w-full rounded-xl bg-gradient-to-r from-accent-600 to-accent-700 py-2 text-center text-xs font-bold text-white shadow-glow-sm hover:from-accent-500 hover:to-accent-600 transition"
                          >
                            🚀 Comenzar Auditoría ({docs.length} archivo{docs.length !== 1 ? "s" : ""})
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 py-2 text-center text-xs font-bold text-white shadow-glow-sm hover:from-brand-500 hover:to-brand-600 transition"
                          >
                            📎 Adjuntar Estados Financieros
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            enviar(
                              "Hola, quiero iniciar una asesoría/auditoría de mi empresa."
                            )
                          }
                          className="w-full text-center text-[11px] t-muted hover-muted transition block hover:underline"
                        >
                          Iniciar sin documentos (Preguntas guiadas)
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mx-auto mt-6 max-w-xl">
                    <p className="mb-2 text-sm font-medium t-muted">Ejemplos:</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {SUGERENCIAS.map((s) => (
                        <button
                          key={s}
                          onClick={() => enviar(s)}
                          className="surface-card hover-heading rounded-xl border p-3 text-left text-sm t-body transition hover:border-brand-500/50"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setModo("inicio")}
                      className="mt-3 text-sm t-muted hover-muted transition"
                    >
                      ← Volver
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-5">
              {mensajes.map((m, i) => (
                <MensajeBurbuja key={i} m={m} onFeedback={handleFeedback} />
              ))}
              {cargando && (
                <div className="animate-fade-up flex items-center gap-2 text-sm t-muted">
                  <span className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-400 [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-400 [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-400" />
                  </span>
                  {CARGANDO[cargaIdx]}
                </div>
              )}
              {error && (
                <div className="error-box">
                  ⚠️ {error}
                </div>
              )}
            </div>
          </div>
        </main>

        <footer className="surface-panel border-t">
          <div className="mx-auto max-w-3xl px-4 py-3">
            {(docs.length > 0 || subiendo) && (
              <div className="mb-2 space-y-1">
                {docs.map((d, i) => (
                  <div key={`${d.nombre}-${i}`} className="doc-preview flex items-center gap-2">
                    <span>📎</span>
                    <span className="flex-1 truncate font-medium">{d.nombre}</span>
                    <button
                      type="button"
                      onClick={() => quitarAdjunto(i)}
                      className="t-link hover:opacity-80"
                      aria-label={`Quitar ${d.nombre}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {subiendo && (
                  <div className="doc-preview flex items-center gap-2 text-sm">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand-400/40 border-t-brand-600" />
                    Procesando {subiendoN} archivo{subiendoN !== 1 ? "s" : ""}…
                  </div>
                )}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                enviar(input);
              }}
              className="chat-input-bar flex items-end gap-2"
            >
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,image/*"
                className="hidden"
                onChange={(e) => {
                  const list = e.target.files;
                  if (list?.length) void subirArchivos(list);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={subiendo || cargando || docs.length >= MAX_ADJUNTOS_POR_MENSAJE}
                title={`Adjuntar hasta ${MAX_ADJUNTOS_POR_MENSAJE} archivos (PDF, Word, Excel, imagen)`}
                className="btn-ghost rounded-xl border border-theme px-3 py-2 text-lg disabled:opacity-40"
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
                placeholder="Escribe tu consulta o adjunta documentos…"
                className="input-textarea max-h-40 flex-1 resize-none bg-transparent px-2 py-1.5 outline-none"
              />
              <button
                type="submit"
                disabled={cargando || subiendo || (!input.trim() && docs.length === 0)}
                className="rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-glow-sm transition hover:from-brand-500 hover:to-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Enviar
              </button>
            </form>
            <p className="mt-2 text-center text-xs t-muted">
              Información orientativa. No sustituye la asesoría de un profesional habilitado.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

function MensajeBurbuja({ m, onFeedback }: { m: Mensaje; onFeedback?: (id: string, fb: "like" | "dislike" | null) => void }) {
  if (m.rol === "user") {
    return (
      <div className="animate-fade-up flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-gradient-to-br from-brand-600 to-brand-700 px-4 py-2.5 text-white shadow-glow-sm">
          {m.contenido}
        </div>
      </div>
    );
  }
  return (
    <div className="animate-fade-up flex justify-start">
      <div className="surface-card max-w-[90%] rounded-2xl rounded-bl-sm border px-4 py-3">
        {m.dominio && (
          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-accent-500/15 px-2 py-0.5 text-xs font-medium text-accent-400">
            ● {DOMINIO_LABEL[m.dominio] || "AuditorIA"}
          </span>
        )}
        <div className="prose-chat">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.contenido}</ReactMarkdown>
        </div>
        {m.fuentes && m.fuentes.length > 0 && (
          <details className="details-sources mt-3">
            <summary className="cursor-pointer font-medium t-muted">
              📚 Normativa consultada
            </summary>
            <ul className="mt-2 space-y-1">
              {Object.entries(
                (m.fuentes || []).reduce((acc, f) => {
                  if (f.titulo) {
                    if (!acc[f.titulo]) acc[f.titulo] = new Set<string>();
                    if (f.articulo) acc[f.titulo].add(f.articulo);
                  }
                  return acc;
                }, {} as Record<string, Set<string>>)
              ).map(([titulo, articulos], i) => {
                const arts = Array.from(articulos).filter((a) => !a.startsWith("chunk-"));
                const suffix = arts.length > 0 ? ` (${arts.join(", ")})` : "";
                return (
                  <li key={i} className="t-muted">
                    • {titulo}{suffix}
                  </li>
                );
              })}
            </ul>
          </details>
        )}
        {m.rol === "assistant" && m.id && onFeedback && (
          <div className="mt-3 flex items-center gap-2 border-t border-theme pt-2.5">
            <button
              type="button"
              id={`like-btn-${m.id}`}
              onClick={() => onFeedback(m.id!, m.feedback === "like" ? null : "like")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs transition duration-200 ${
                m.feedback === "like"
                  ? "bg-brand-500/20 text-brand-400 font-semibold border border-brand-500/30"
                  : "bg-transparent text-muted hover:bg-theme border border-transparent hover:border-theme"
              }`}
              title="Esta respuesta fue útil"
              aria-label="Me sirve"
            >
              <span>👍</span>
              <span>Útil</span>
            </button>
            <button
              type="button"
              id={`dislike-btn-${m.id}`}
              onClick={() => onFeedback(m.id!, m.feedback === "dislike" ? null : "dislike")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs transition duration-200 ${
                m.feedback === "dislike"
                  ? "bg-red-500/20 text-red-400 font-semibold border border-red-500/30"
                  : "bg-transparent text-muted hover:bg-theme border border-transparent hover:border-theme"
              }`}
              title="Esta respuesta no fue útil"
              aria-label="No me sirve"
            >
              <span>👎</span>
              <span>No útil</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
