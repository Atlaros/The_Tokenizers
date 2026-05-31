"""AuditorIA · Frontend de chat (Streamlit).

Chat en vivo con memoria: mantiene `conversacion_id` en la sesión y lo reenvía
en cada turno para que el orquestador (n8n) recupere el historial. Muestra la
respuesta del agente junto con las fuentes legales citadas.

Ejecutar:
    cd frontend
    pip install -r requirements.txt
    streamlit run app.py
"""
from __future__ import annotations

import os
import time

import httpx
import streamlit as st

# ──────────────────────────────────────────────
# Configuración (st.secrets con fallback a variables de entorno)
# ──────────────────────────────────────────────
def cfg(clave: str, defecto: str = "") -> str:
    try:
        if clave in st.secrets:
            return str(st.secrets[clave])
    except Exception:
        pass
    return os.environ.get(clave, defecto)


WEBHOOK_URL = cfg("N8N_WEBHOOK_URL")
SHARED_SECRET = cfg("N8N_SHARED_SECRET")
CLIENTE_ID = cfg("CLIENTE_ID_DEMO")

MENSAJES_CARGA = [
    "Identificando tu consulta...",
    "Buscando en la normativa boliviana...",
    "Analizando artículos relevantes...",
    "Redactando una respuesta fundamentada...",
]

ETIQUETA_DOMINIO = {
    "tributario": "🧾 Especialista Tributario",
    "auditoria": "🔍 Especialista en Auditoría",
    "general": "💬 Asistente General",
}

# ──────────────────────────────────────────────
# Página
# ──────────────────────────────────────────────
st.set_page_config(page_title="AuditorIA", page_icon="🧾", layout="centered")

with st.sidebar:
    st.title("🧾 AuditorIA")
    st.caption("Asistente de régimen tributario y auditoría de Bolivia.")
    st.divider()
    cliente_id = st.text_input("ID de cliente", value=CLIENTE_ID, help="Cliente registrado en Supabase.")
    if st.button("🗑️ Nueva conversación", use_container_width=True):
        st.session_state.pop("conversacion_id", None)
        st.session_state["mensajes"] = []
        st.rerun()
    st.divider()
    estado = "✅ configurado" if WEBHOOK_URL else "⚠️ falta N8N_WEBHOOK_URL"
    st.caption(f"Webhook: {estado}")
    st.caption(
        "⚠️ Información orientativa. No sustituye la asesoría de un profesional "
        "contable o tributario habilitado."
    )

# ──────────────────────────────────────────────
# Estado de sesión (memoria del lado cliente)
# ──────────────────────────────────────────────
if "mensajes" not in st.session_state:
    st.session_state["mensajes"] = []  # [{rol, contenido, fuentes?, dominio?}]


def render_fuentes(fuentes: list[dict]) -> None:
    if not fuentes:
        return
    with st.expander(f"📚 Fuentes citadas ({len(fuentes)})"):
        for i, f in enumerate(fuentes, start=1):
            titulo = f.get("titulo", "Documento")
            articulo = f.get("articulo") or ""
            tipo = f.get("tipo", "")
            sim = f.get("similitud", 0)
            st.markdown(f"**[{i}]** {titulo} · {tipo} {articulo}  \n_Similitud: {sim}_")


# Render del historial existente
for m in st.session_state["mensajes"]:
    with st.chat_message("user" if m["rol"] == "user" else "assistant"):
        if m["rol"] == "assistant" and m.get("dominio"):
            st.caption(ETIQUETA_DOMINIO.get(m["dominio"], ""))
        st.markdown(m["contenido"])
        if m["rol"] == "assistant":
            render_fuentes(m.get("fuentes", []))


def consultar_agente(mensaje: str) -> dict:
    """Envía la consulta al orquestador n8n y devuelve la respuesta."""
    payload = {
        "cliente_id": cliente_id,
        "mensaje": mensaje,
        "secret": SHARED_SECRET,
    }
    # Reenvía el conversacion_id para mantener la memoria entre turnos.
    if st.session_state.get("conversacion_id"):
        payload["conversacion_id"] = st.session_state["conversacion_id"]

    resp = httpx.post(
        WEBHOOK_URL,
        json=payload,
        headers={"x-auditoria-secret": SHARED_SECRET},
        timeout=60,
    )
    resp.raise_for_status()
    return resp.json()


# ──────────────────────────────────────────────
# Entrada de chat
# ──────────────────────────────────────────────
prompt = st.chat_input("Escribe tu consulta tributaria o de auditoría...")

if prompt:
    if not WEBHOOK_URL:
        st.error("Falta configurar N8N_WEBHOOK_URL en .streamlit/secrets.toml")
        st.stop()
    if not cliente_id:
        st.warning("Indica un ID de cliente en la barra lateral.")
        st.stop()

    st.session_state["mensajes"].append({"rol": "user", "contenido": prompt})
    with st.chat_message("user"):
        st.markdown(prompt)

    with st.chat_message("assistant"):
        marcador = st.empty()
        try:
            with st.spinner(MENSAJES_CARGA[0]):
                datos = consultar_agente(prompt)
        except httpx.HTTPStatusError as e:
            marcador.error(
                f"El servicio respondió con error {e.response.status_code}. "
                "Verifica el secreto y que el cliente exista."
            )
            st.stop()
        except Exception as e:  # noqa: BLE001
            marcador.error(f"No se pudo conectar con el agente: {e}")
            st.stop()

        respuesta = datos.get("respuesta", "Sin respuesta.")
        fuentes = datos.get("fuentes", [])
        dominio = datos.get("dominio")
        if datos.get("conversacion_id"):
            st.session_state["conversacion_id"] = datos["conversacion_id"]

        if dominio:
            st.caption(ETIQUETA_DOMINIO.get(dominio, ""))
        # Efecto de "reveal" progresivo del texto
        mostrado = ""
        for palabra in respuesta.split(" "):
            mostrado += palabra + " "
            marcador.markdown(mostrado)
            time.sleep(0.01)
        render_fuentes(fuentes)

    st.session_state["mensajes"].append(
        {"rol": "assistant", "contenido": respuesta, "fuentes": fuentes, "dominio": dominio}
    )
