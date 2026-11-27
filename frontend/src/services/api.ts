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

// A conversation as listed by the backend
export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
}

// A message as stored by the backend
export interface StoredMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

// Read the backend's error text if there is one
async function errorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") return data.detail;
  } catch {
    // The response had no readable JSON body.
  }
  return `${fallback}: ${response.status}`;
}

// Check backend connection
export async function checkBackendHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/health`);

  if (!response.ok) {
    throw new Error(`Backend request failed: ${response.status}`);
  }

  return response.json() as Promise<HealthResponse>;
}

// List saved conversations (newest first)
export async function listConversations(): Promise<ConversationSummary[]> {
  const response = await fetch(`${API_BASE_URL}/api/conversations`);

  if (!response.ok) {
    throw new Error(await errorMessage(response, "Could not load conversations"));
  }

  return response.json() as Promise<ConversationSummary[]>;
}

// Create a conversation in the database
export async function createConversationOnServer(
  title: string
): Promise<ConversationSummary> {
  const response = await fetch(`${API_BASE_URL}/api/conversations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ title }),
  });

  if (!response.ok) {
    throw new Error(await errorMessage(response, "Could not create conversation"));
  }

  return response.json() as Promise<ConversationSummary>;
}

// Load all messages of one conversation
export async function fetchMessages(
  conversationId: string
): Promise<StoredMessage[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/conversations/${conversationId}/messages`
  );

  if (!response.ok) {
    throw new Error(await errorMessage(response, "Could not load messages"));
  }

  return response.json() as Promise<StoredMessage[]>;
}

// Send a message; the backend loads and saves the history itself
export async function sendChatMessage(
  message: string,
  conversationId: string
): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ message, conversation_id: conversationId }),
  });

  if (!response.ok) {
    throw new Error(await errorMessage(response, "Chat request failed"));
  }

  return response.json() as Promise<ChatResponse>;
}

// Delete a conversation and all its messages from the database
export async function deleteConversationOnServer(
  conversationId: string
): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/api/conversations/${conversationId}`,
    { method: "DELETE" }
  );

  if (!response.ok) {
    throw new Error(await errorMessage(response, "Could not delete conversation"));
  }
}