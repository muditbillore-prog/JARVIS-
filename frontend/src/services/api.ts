const API_BASE_URL = "http://127.0.0.1:8000";

// Backend health response
export interface HealthResponse {
  status: string;
  system: string;
  backend: string;
  timestamp: string;
}

// Chat response
export interface ChatResponse {
  reply: string;
  provider: string;
  timestamp: string;
}

// An earlier message sent along for context
export interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
}

// Check backend connection
export async function checkBackendHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/health`);

  if (!response.ok) {
    throw new Error(`Backend request failed: ${response.status}`);
  }

  return response.json() as Promise<HealthResponse>;
}

// Send a message (plus earlier messages) to JARVIS backend
export async function sendChatMessage(
  message: string,
  history: HistoryMessage[] = []
): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ message, history }),
  });

  if (!response.ok) {
    throw new Error(`Chat request failed: ${response.status}`);
  }

  return response.json() as Promise<ChatResponse>;
}