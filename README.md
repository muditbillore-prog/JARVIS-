# JARVIS

A personal AI assistant with a web interface. It is built with React, FastAPI and Google Gemini, and everything you save (chats, tasks, memories) is stored in a local SQLite database.

![JARVIS chat screenshot](docs/screenshot.png)

## Highlights

- **Voice:** wake word, follow-up conversation and replies in English, Hindi or Hinglish
- **Your own documents:** questions answered from your notes and PDFs with BM25 retrieval
- **Live web answers** with the source named
- **Everyday tools:** tasks, job application tracker, file search and email drafts
- **Safety by design:** approved folders and sites only, confirmation before copying or moving files, and email is never sent for you

> **Status: actively developed.** Chat, voice, live web search, file search, email drafts, memory, tasks, a code helper and all sidebar pages are built. A PowerPoint maker and WhatsApp message drafts are planned, not built yet.

## Screenshots

| Command Centre | Tasks |
| --- | --- |
| ![Command Centre](docs/command-centre.png) | ![Tasks](docs/tasks.png) |

| Coding Agent | My Workspace |
| --- | --- |
| ![Coding Agent](docs/coding-agent.png) | ![My Workspace](docs/workspace.png) |

## Features

### Chat
- Chat with Gemini through a FastAPI backend, so the API key never reaches the browser
- Conversation memory: the last 40 messages of a chat are sent along with each new message
- Short answers for greetings and simple facts, detailed ones for "how", "why" and study or project questions
- Conversations are saved in SQLite and survive a page refresh
- Delete any conversation with the trash icon, or clear all chats from Settings
- Press Enter to send, Shift+Enter for a new line
- Understands English, Hindi and Hinglish, and replies in the language you use, in a natural and respectful tone. It also knows the current date and time
- Automatically retries when Gemini is busy
- Clear error messages for a missing key, no internet connection and rate limits
- Type `/git` in the chat to see the Git status of the JARVIS folder (read-only, answered locally without calling the AI)

### Voice
- Voice input: speak your message and check the text before sending, or turn on automatic sending (Chrome or Edge; the browser may send audio to its own speech service)
- Read replies aloud (optional). In Edge, JARVIS prefers one multilingual voice for both English and Hindi. With online voices, the reply text is sent to Microsoft to create the audio
- A Voice Assistant page with a big mic button, a text box and the read-aloud controls in one place
- Optional voice helpers in Settings, all off by default:
  - **Wake word:** say "Jarvis", it answers "Yes, Sir" and starts listening. While this is on, the browser keeps listening, and audio may go to its speech service
  - **Conversation mode:** (needs read aloud on) after a spoken reply the mic opens again, so you can ask follow-up questions without saying "Jarvis". Say "bye" or "stop" to end it
  - **Clap twice** to start voice input. Only microphone volume is measured for this, and nothing is recorded
  - **Send automatically** after you stop speaking
- Browser speech recognition needs an internet connection, so a slow connection makes it slower

### Live web search
- Questions about things like gold rates, weather or news are searched on the web through [Tavily](https://tavily.com), and the answer names the website used
- You can also ask directly: "search for ...", "look up ...", "research ...", "... search karo" or `/web ...`
- Short follow-ups work: after "gold rate today", ask "and silver?" or "aur chandi?"
- For prices, weather and news, pages from the past week are searched first, and the answer is asked to give the date. Sources can still be wrong or disagree
- Needs a free Tavily key. The search words go to Tavily, and the results go to Gemini

### Ask your notes (RAG)
- Put `.txt`, `.md` or `.pdf` notes in a `JARVIS-Notes` folder in your user folder (or set `JARVIS_NOTES_DIR` in `backend/.env`)
- Ask "ask my notes what is normalization", "what do my notes say about joins?" or "notes mein deadlock kya hai"
- The best matching passages are found on your computer by keyword (BM25), and only those, up to four, are sent to Gemini. The answer names the files used
- Text PDFs up to 10 MB are read (first 100 pages). Scanned or photo PDFs are not
- Matching is by words, so a question that uses different words from the note may miss it

### Questions about your resume and PDFs
- Ask "what skills are in my resume?" or "what is in the syllabus pdf?". The file is looked for in the notes folder and your approved folders, and the newest match is used
- Email addresses and numbers of ten or more digits are hidden before the text is sent to Gemini. Names, addresses and other details are **not** hidden
- `.pdf` files can be summarised too

### Job application tracker
- "I applied to TCS for data analyst" saves an application with today's date
- "update TCS to interview" changes its status: applied, test, interview, offer or rejected
- "show my applications" or "which applications are pending" lists them
- "delete application TCS" removes it
- Applications are stored in the local database. These commands do not call the AI

### Email drafts
- Say or type "write a mail to HR asking for an internship". Gemini writes it and JARVIS opens it in Gmail in your default browser
- **JARVIS never sends email.** You check the draft, attach files and press Send yourself
- Your request and saved memories are sent to Gemini. Very long drafts are shown in the chat for you to paste

### Memory, tasks and actions
- Memory across chats: `/remember <fact>` saves a fact, `/memories` lists them, `/forget <number>` deletes one. You can also say or type "remember that ..." (or "yaad rakho ..."). You can save up to 100 facts of 500 characters each. Saved facts are stored locally and sent to Gemini with your messages, so don't save sensitive details. 
- Memory suggestions: on the Memory page, "Suggest from this chat" proposes facts worth remembering. You approve or dismiss each one, so nothing is saved automatically. It sends your recent messages to Gemini, and its instructions tell it to skip private details such as passwords, keys and health or money information
- Tasks awareness: ask "what are my tasks?" (or "mere tasks") and JARVIS answers from your saved task list, listing open tasks and the completed count. It is answered locally without calling the AI
- Chat search: type `/search <word>` or "search my chats for <word>" to find that word in your saved chats. It lists matching chats with a short snippet, runs locally and does not call the AI
- A Memory page to add, view and forget saved facts
- Tasks: add, tick off and delete tasks on the Tasks page, or say or type "add task study DBMS" (or `/task study DBMS`). The sidebar and the Command Centre show your open and completed counts.
- Open approved sites by typing or saying "open youtube" (YouTube, Google, Gmail, GitHub, WhatsApp Web). Only sites on a fixed list can be opened.
- Play music on YouTube by voice or text: "open youtube and play <song>" or "play <song> on youtube". With an optional YouTube API key the first matching video opens directly; without it, the YouTube search results open instead.

### Folders and files
- Open a folder by voice or text: "open college folder", `/folder <name>`, or Hindi phrases like "क्रॉप एआई फ़ोल्डर खोलो"
- Find files by name: "find my resume" or "find file readme". It shows up to 8 matches and does not read the files. The listed paths are saved in the chat, so they are sent to Gemini with later messages
- Summarise a `.txt` or `.md` file: "summarise file notes" or "summarise readme from projects". The file text (up to 12,000 characters) is sent to Gemini. Files with names such as "password" or "key" are refused, but check what a file contains before asking
- Copy or move a file between folders: "copy report.pdf from downloads to college". JARVIS asks first and only acts after you say yes
- Safe by design: only folders you list in your local `.env` are used, file names with paths are refused when copying, nothing is ever deleted, and existing files are never overwritten
- Your folder list stays in `backend/.env`, which is not committed to Git

### Pages
- **Command Centre:** quick actions and a task overview
- **My Workspace:** the Git status of the project, your open tasks and your saved memories
- **Coding Agent:** paste code and ask JARVIS to explain it, find bugs or suggest improvements. The code you paste is sent to Gemini, so never paste passwords or API keys.
- **AI Models:** shows which model JARVIS uses and whether the Gemini and YouTube keys are set (it never shows the keys)
- **Activity:** your latest chats, tasks and memories in one list
- **Settings:** voice defaults and a "Clear all chats" button with a confirmation
- 3D black-and-white interface built with Three.js: a glowing core that reacts to listening and thinking, four orbiting shortcuts, and a camera that zooms in as you scroll

### Quality
- 177 automated tests; the AI is faked in the tests, so they need no API key

## Architecture

```
React + TypeScript (Vite)  --- HTTP / JSON --->  FastAPI backend
      localhost:5173                              localhost:8000
                                                    |
                                                    |-- database.py              -> SQLite (data/jarvis.db)
                                                    |-- services/chat_service.py -> Google Gemini API
                                                    |-- services/web_search.py   -> Tavily search (optional)
                                                    '-- services/media.py        -> YouTube Data API (optional)
```

```
JARVIS/
+-- backend/
|   +-- main.py                 # API routes
|   +-- database.py             # SQLite: conversations, messages, memories, tasks
|   +-- services/
|   |   +-- chat_service.py     # Gemini request, retries and error handling
|   |   +-- code_helper.py      # Prompts for the Coding Agent
|   |   +-- git_service.py      # Read-only Git status
|   |   +-- actions.py          # Approved sites that can be opened
|   |   +-- media.py            # "Play on YouTube" commands
|   |   +-- memory_phrases.py   # "Remember that ..." phrases
|   |   +-- task_phrases.py     # "Add task ..." phrases
|   |   +-- task_questions.py   # "What are my tasks?"
|   |   +-- chat_search.py      # Search saved chats
|   |   +-- memory_suggestions.py # Suggested facts for you to approve
|   |   +-- web_search.py       # Live web answers with Tavily
|   |   +-- email_draft.py      # Email drafts opened in Gmail
|   |   +-- folders.py          # Open approved folders
|   |   +-- file_search.py      # Find files by name
|   |   +-- file_summary.py     # Summarise text files
|   |   +-- notes_rag.py        # Answer questions from your notes
|   |   +-- doc_question.py     # Questions about your resume or a PDF
|   |   +-- privacy.py          # Hide contact details
|   |   +-- job_tracker.py      # Job application tracker
|   |   +-- file_ops.py         # Copy or move files after confirmation
|   +-- tests/                  # pytest tests
|   +-- requirements.txt
+-- frontend/                   # React + TypeScript (Vite, Tailwind CSS)
|   +-- src/                    # App, 3D scene, one file per page, voice hooks
+-- docs/                       # screenshots
```

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check that the backend is running |
| GET | `/api/conversations` | List saved conversations |
| POST | `/api/conversations` | Create a conversation |
| DELETE | `/api/conversations` | Delete all conversations |
| GET | `/api/conversations/{id}/messages` | Get the messages of a conversation |
| DELETE | `/api/conversations/{id}` | Delete a conversation and its messages |
| POST | `/api/chat` | Send a message and get the AI reply (saved if `conversation_id` is given) |
| GET | `/api/tasks` | List tasks |
| POST | `/api/tasks` | Add a task |
| PATCH | `/api/tasks/{id}` | Mark a task done or not done |
| DELETE | `/api/tasks/{id}` | Delete a task |
| GET | `/api/memories` | List saved memories |
| POST | `/api/memories` | Save a memory |
| DELETE | `/api/memories/{id}` | Delete a memory |
| GET | `/api/git` | Read-only Git status of the project |
| GET | `/api/models` | Model name and whether the API keys are set |
| GET | `/api/activity` | Latest chats, tasks and memories |
| POST | `/api/code-help` | Explain, debug or improve pasted code |

## Getting started

You need Git, Python 3.12, Node.js and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```powershell
git clone https://github.com/muditbillore-prog/JARVIS-.git
cd JARVIS-
```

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

Then open `backend/.env` and add your own Gemini key after `GEMINI_API_KEY=`. Replace the example folders in `JARVIS_FOLDERS` with your own.

Optional: for live web search, add a free key from [Tavily](https://tavily.com) after `TAVILY_API_KEY=`.

Optional: to let "play <song> on youtube" open the first video directly, add a line `YOUTUBE_API_KEY=your_key` to `backend/.env`. You can create a free key by enabling the YouTube Data API v3 in Google Cloud.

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

`backend/.env` and the database file are listed in `.gitignore`, so they are never committed. Your messages, saved memories and any code you paste into the Coding Agent are sent to Gemini, and the free Gemini tier may use prompts to improve Google products, so avoid sending sensitive data. Web search words are sent to Tavily. If you use the optional YouTube key, your search words are sent to the YouTube Data API.

## Roadmap

Planned, not built yet:

- A PowerPoint maker and WhatsApp message drafts
- Word files, scanned PDFs, and meaning-based search for your notes
- Read-only Google Calendar
- A review-and-approve helper for Git pushes (it will never push on its own)


## License

Released under the [MIT License](LICENSE).