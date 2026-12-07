# JARVIS

A personal AI assistant with a web chat interface. It is built with React, FastAPI and Google Gemini, and conversations are saved in a local SQLite database.

![JARVIS chat screenshot](docs/screenshot.png)

> **Status: v1.1.** Chat with saved conversations, voice input and output, memory across chats and a few approved actions work. A 3D black-and-white interface is included. A PowerPoint maker and WhatsApp message drafts are planned, not built yet.

## Features

- Chat with Gemini through a FastAPI backend, so the API key never reaches the browser
- Conversation memory: the last 20 messages of a chat are sent along with each new message
- Conversations are saved in SQLite and survive a page refresh
- Delete any conversation with the trash icon next to it in the chat list
- Understands English, Hindi and Hinglish, and replies in the language you use
- Clear error messages for a missing key, no internet connection and rate limits
- Type `/git` in the chat to see the Git status of the JARVIS folder (read-only, answered locally without calling the AI)
- 56 automated tests; the AI is faked in the tests, so they need no API key or internet
- Voice input: speak your message and check the text before sending (Chrome or Edge; the browser may send audio to its own speech service)
- Automatically retries when Gemini is busy
- Read replies aloud (optional) with English and Hindi voices; with Edge's online voices, the reply text is sent to Microsoft to create the audio
- Casual, friendly replies in the language you write in
- Memory across chats: `/remember <fact>` saves a fact, `/memories` lists them, `/forget <number>` deletes one. Saved facts are stored locally and sent to Gemini with your messages, so don't save sensitive details.
- Open approved sites by typing or saying "open youtube" (YouTube, Google, Gmail, GitHub, WhatsApp Web). Only sites on a fixed list can be opened.
- Say or type "remember that ..." (or "yaad rakho ...") to save a fact, with no slash command needed
- Play music on YouTube by voice or text: "open youtube and play <song>" or "play <song> on youtube" opens the YouTube search results for it (it does not auto-play)
- 3D black-and-white interface built with Three.js: a glowing core that reacts to listening and thinking, four orbiting shortcuts, and a camera that zooms in as you scroll

## Architecture

```
React + TypeScript (Vite)  --- HTTP / JSON --->  FastAPI backend
      localhost:5173                              localhost:8000
                                                    |
                                                    |-- database.py              -> SQLite (data/jarvis.db)
                                                    '-- services/chat_service.py -> Google Gemini API
```

```
JARVIS/
├── backend/
│   ├── main.py                 # API routes
│   ├── database.py             # SQLite storage for conversations and messages
│   ├── services/
│   │   └── chat_service.py     # Gemini request and error handling
│   ├── tests/                  # pytest tests
│   └── requirements.txt
├── frontend/                   # React + TypeScript (Vite, Tailwind CSS)
└── docs/                       # screenshots
```

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check that the backend is running |
| GET | `/api/conversations` | List saved conversations |
| POST | `/api/conversations` | Create a conversation |
| GET | `/api/conversations/{id}/messages` | Get the messages of a conversation |
| DELETE | `/api/conversations/{id}` | Delete a conversation and its messages |
| POST | `/api/chat` | Send a message and get the AI reply (saved if `conversation_id` is given) |

## Getting started

You need Python 3.12, Node.js and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

### Backend

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

Copy the example settings file (you are already in the `backend` folder):

```powershell
Copy-Item .env.example .env
```

Then open `backend/.env` and replace `your_api_key_here` with your own Gemini key.

Then start the server:

```powershell
uvicorn main:app --reload
```

### Frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser.
### One-click start (Windows)
After the first-time setup above, double-click `start-jarvis.bat`. It starts the backend and the frontend in two windows and opens the app in your browser. Close both windows to stop JARVIS.

## Running the tests

```powershell
cd backend
pip install pytest
python -m pytest -v
```

## Privacy

`backend/.env` and the database file are listed in `.gitignore`, so they are never committed. The free Gemini tier may use prompts to improve Google products, so avoid sending sensitive data.

## Roadmap

Planned, not built yet:



- Chat with your own documents
- A review-and-approve helper for Git pushes (it will never push on its own)
- File tools limited to folders you choose

## License

Released under the [MIT License](LICENSE).