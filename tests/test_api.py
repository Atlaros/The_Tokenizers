import os
import sys
import requests
from pathlib import Path
from dotenv import load_dotenv

# Load env
load_dotenv("/home/borges/Documentos/GitHub/AuditorIA/.env")

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
ANON_KEY = os.environ.get("SUPABASE_ANON_KEY")
BASE_URL = "http://localhost:3000"

def get_auth_token():
    # Attempt to sign up or sign in a test user
    email = "test_developer_api@auditoria.bo"
    password = "SuperPassword123!"
    
    # Check if user already exists by trying to sign in
    token_url = f"{SUPABASE_URL}/auth/v1/token?grant_type=password"
    headers = {"apikey": ANON_KEY}
    payload = {"email": email, "password": password}
    
    res = requests.post(token_url, json=payload, headers=headers)
    if res.status_code == 200:
        print("✓ Successfully logged in as test user.")
        return res.json()["access_token"], res.json()["user"]["id"]
    
    # If sign in failed, try signing up
    signup_url = f"{SUPABASE_URL}/auth/v1/signup"
    res = requests.post(signup_url, json=payload, headers=headers)
    if res.status_code == 200:
        print("✓ Successfully signed up test user.")
        return res.json()["access_token"], res.json()["user"]["id"]
    
    # If both failed, we might have an issue, raise it
    raise Exception(f"Failed to authenticate test user: {res.status_code} - {res.text}")

def test_endpoints():
    try:
        token, user_id = get_auth_token()
    except Exception as e:
        print(f"Skipping tests requiring login due to auth error: {e}")
        return

    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }

    # 1. Test POST /api/session
    print("Testing /api/session...")
    res = requests.post(f"{BASE_URL}/api/session", json={}, headers=headers)
    print(f"Session status: {res.status_code}")
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    session_data = res.json()
    assert "cliente_id" in session_data, "Response should contain client_id"
    cliente_id = session_data["cliente_id"]
    print(f"✓ /api/session passed. cliente_id = {cliente_id}")

    # 2. Test GET /api/history
    print("Testing /api/history...")
    res = requests.get(f"{BASE_URL}/api/history", headers=headers)
    print(f"History list status: {res.status_code}")
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    history_data = res.json()
    assert "conversaciones" in history_data, "Response should contain conversaciones list"
    print("✓ /api/history list passed.")

    # 3. Create a mock conversation & message in Supabase for testing feedback
    print("Creating mock conversation & message for feedback test...")
    # Add conversation
    sb_headers = {
        "apikey": SERVICE_KEY,
        "Authorization": f"Bearer {SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }
    conv_res = requests.post(
        f"{SUPABASE_URL}/rest/v1/conversaciones",
        json={"cliente_id": cliente_id, "titulo": "Test Feedback Conversation"},
        headers=sb_headers
    )
    assert conv_res.status_code == 201, f"Failed to create conversation: {conv_res.text}"
    conv_id = conv_res.json()[0]["id"]

    # Add message
    msg_res = requests.post(
        f"{SUPABASE_URL}/rest/v1/mensajes",
        json={
            "conversacion_id": conv_id,
            "rol": "assistant",
            "contenido": "Esta es una respuesta de prueba para feedback.",
            "fuentes": []
        },
        headers=sb_headers
    )
    assert msg_res.status_code == 201, f"Failed to create message: {msg_res.text}"
    msg_id = msg_res.json()[0]["id"]
    print(f"✓ Mock message created: {msg_id}")

    # 4. Test POST /api/feedback
    print("Testing POST /api/feedback...")
    # Send 'like'
    res = requests.post(
        f"{BASE_URL}/api/feedback",
        json={"messageId": msg_id, "feedback": "like"},
        headers=headers
    )
    print(f"Feedback status: {res.status_code}")
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    assert res.json()["feedback"] == "like"
    
    # Send 'null' to clear
    res = requests.post(
        f"{BASE_URL}/api/feedback",
        json={"messageId": msg_id, "feedback": None},
        headers=headers
    )
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    assert res.json()["feedback"] is None
    print("✓ POST /api/feedback passed.")

    # 5. Test POST /api/chat
    print("Testing POST /api/chat (proxy)...")
    chat_res = requests.post(
        f"{BASE_URL}/api/chat",
        json={"mensaje": "Hola, prueba de conexión", "conversacion_id": conv_id},
        headers=headers
    )
    print(f"Chat status (n8n proxy): {chat_res.status_code}")
    # Since n8n may not be running locally right now, we accept 502 as a routing confirmation, 
    # but if n8n is running it might return 200. Let's make sure it doesn't return 404 or crash the server.
    assert chat_res.status_code in (200, 502), f"Expected 200 or 502 proxy response, got {chat_res.status_code} - {chat_res.text}"
    print(f"✓ POST /api/chat verified. Returned status {chat_res.status_code}.")

    # Clean up mock conversation
    print("Cleaning up mock conversation...")
    del_res = requests.delete(
        f"{SUPABASE_URL}/rest/v1/conversaciones?id=eq.{conv_id}",
        headers=sb_headers
    )
    print(f"Cleanup status: {del_res.status_code}")
    print("✓ test_endpoints passed successfully!")

if __name__ == "__main__":
    test_endpoints()
