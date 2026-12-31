import { useEffect,useRef, useState } from 'react'
import JarvisScene from './JarvisScene.tsx'
import type { AiState } from './JarvisScene.tsx'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Brain,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Code2,
  Command,
  Cpu,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  Mic,
  Plus,
  Search,
  Settings,
  Sparkles,
  Zap,
  Send,
  PanelLeftClose,
  Trash2,
} from 'lucide-react'
import {
  checkBackendHealth,
  createConversationOnServer,
  deleteConversationOnServer,
  fetchMessages,
  listConversations,
  sendChatMessage,
} from './services/api'
import './App.css'
import FormattedText from "./FormattedText";
import { useSpeechInput } from './useSpeechInput'
import { useSpeechOutput } from './useSpeechOutput'
import { useClapStart } from './useClapStart'
import { useWakeWord } from './useWakeWord'
import VoiceControls from './VoiceControls'
import TasksPage from './TasksPage'
import VoicePage from './VoicePage'
import WorkspacePage from './WorkspacePage'
import CodingPage from './CodingPage'
import MemoryPage from './MemoryPage'
import ModelsPage from './ModelsPage'
import ActivityPage from './ActivityPage'
import SettingsPage from './SettingsPage'

type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

type Conversation = {
  id: string
  title: string
  messages: ChatMessage[]
  loaded: boolean
}

const navigation = [
  { label: 'Command Centre', icon: LayoutDashboard },
  { label: 'Ask JARVIS', icon: MessageSquare },
  { label: 'Voice Assistant', icon: Mic },
  { label: 'My Workspace', icon: FolderKanban },
  { label: 'Coding Agent', icon: Code2 },
  { label: 'Tasks', icon: ListTodo },
]

const systemNavigation = [
  { label: 'AI Models', icon: Cpu },
  { label: 'Memory', icon: Brain },
  { label: 'Activity', icon: Activity },
  { label: 'Settings', icon: Settings },
]

const quickActions = [
  {
    title: 'Start a conversation',
    description: 'Think, explore and solve problems.',
    icon: MessageSquare,
    color: 'purple',
  },
  {
    title: 'Open voice mode',
    description: 'Talk naturally with JARVIS.',
    icon: Mic,
    color: 'blue',
  },
  {
    title: 'Build something',
    description: 'Create and develop software.',
    icon: Code2,
    color: 'orange',
  },
  {
    title: 'Organize my work',
    description: 'Manage tasks and projects.',
    icon: FolderKanban,
    color: 'green',
  },
]

function App() {
  const [activePage, setActivePage] = useState('Command Centre')
    const [openTasks, setOpenTasks] = useState(0)
      const [doneTasks, setDoneTasks] = useState(0)

  // Load the open task count when the app starts.
    useEffect(() => {
    fetch('http://127.0.0.1:8000/api/tasks')
      .then((response) => response.json())
      .then((data: { done: boolean }[]) => {
        setOpenTasks(data.filter((task) => !task.done).length)
        setDoneTasks(data.filter((task) => task.done).length)
      })
      .catch(() => {})
  }, [])
  const [prompt, setPrompt] = useState('')
  const [selectedAction, setSelectedAction] = useState('')

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)

  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState('')
    const [showHistory, setShowHistory] = useState(false)

  // Lets the CSS show the old-chats panel while History is open.
  useEffect(() => {
    document.body.classList.toggle('history-open', showHistory)
    return () => document.body.classList.remove('history-open')
  }, [showHistory])

  const [backendStatus, setBackendStatus] = useState<
    'checking' | 'online' | 'offline'
  >('checking')

      const speech = useSpeechOutput()
     const [debugNote, setDebugNote] = useState('')
  const [autoSend] = useState(() => {
    try {
      return localStorage.getItem('jarvis.autoSend') === 'on'
    } catch {
      return false
    }
  })
   const voiceTurn = useRef(false) // true when the last message was spoken
     const chatting = useRef(false) // true while a spoken conversation is open
  const silentRounds = useRef(0)
  const { isListening, speechError, toggleListening } = useSpeechInput(
    (text) => {
            setDebugNote(`Heard: "${text}"`)
                  voiceTurn.current = true
                        silentRounds.current = 0
      // With auto-send on, the spoken text is sent directly instead of waiting in the box.
      if (!autoSend) setPrompt((previous) => (previous ? `${previous} ${text}` : text))
    },
    speech.language,
    { onFinished: autoSend ? (text) => void handleSubmit(undefined, text) : undefined }
  )
  
    const [clapStart] = useState(() => {
    try {
      return localStorage.getItem('jarvis.clapStart') === 'on'
    } catch {
      return false
    }
  })
  const { clapError } = useClapStart(clapStart && !isListening, () => {
    if (isListening || window.speechSynthesis?.speaking) return
    toggleListening()
  })
    const [wakeWord] = useState(() => {
    try {
      return localStorage.getItem('jarvis.wakeWord') === 'on'
    } catch {
      return false
    }
  })
  useWakeWord(wakeWord, isListening || isSending, toggleListening)
    // Conversation mode: keep the mic coming back until "bye", "stop" or long silence
  useEffect(() => {
    const listenAgain = () => {
      window.setTimeout(() => {
        let on = false
        try {
          on = localStorage.getItem('jarvis.conversation') === 'on'
        } catch {
          on = false
        }
        if (!on || !voiceTurn.current || isListening || window.speechSynthesis.speaking) return
        voiceTurn.current = false
        chatting.current = true
        toggleListening()
      }, 400)
    }
    const stayOpen = () => {
      if (!chatting.current) return
      silentRounds.current += 1
      if (silentRounds.current >= 6) {
        chatting.current = false
        return
      }
      window.setTimeout(() => {
        if (chatting.current && !window.speechSynthesis.speaking) toggleListening()
      }, 400)
    }
    const end = () => {
      chatting.current = false
      voiceTurn.current = false
    }
    window.addEventListener('jarvis:spoke', listenAgain)
    window.addEventListener('jarvis:silent', stayOpen)
    window.addEventListener('jarvis:stop', end)
    return () => {
      window.removeEventListener('jarvis:spoke', listenAgain)
      window.removeEventListener('jarvis:silent', stayOpen)
      window.removeEventListener('jarvis:stop', end)
    }
  })

  const activeConversation =
    conversations.find((conversation) => conversation.id === activeConversationId) ?? null

  const chatMessages = activeConversation?.messages ?? []
    const sceneState: AiState = isListening ? 'LISTENING' : isSending ? 'PROCESSING' : 'IDLE'

  useEffect(() => {
    let isMounted = true

    checkBackendHealth()
      .then(() => {
        if (isMounted) setBackendStatus('online')
      })
      .catch(() => {
        if (isMounted) setBackendStatus('offline')
      })

    return () => {
      isMounted = false
    }
  }, [])

  // Load the saved conversation list from the backend database.
  useEffect(() => {
    let isMounted = true

    listConversations()
      .then((items) => {
        if (!isMounted) return

        setConversations((previous) => {
          const known = new Set(previous.map((conversation) => conversation.id))

          return [
            ...previous,
            ...items
              .filter((item) => !known.has(item.id))
              .map((item) => ({
                id: item.id,
                title: item.title,
                messages: [],
                loaded: false,
              })),
          ]
        })
      })
      .catch((error) => {
        console.error('Failed to load conversations:', error)
      })

    return () => {
      isMounted = false
    }
  }, [])

  const handleNavigation = (label: string) => {
    setActivePage(label)
    setSelectedAction('')
  }

  const handleAction = (title: string) => {
    setSelectedAction(title)

    if (title === 'Start a conversation') {
      handleNewChat()
    } else if (title === 'Open voice mode') {
      setActivePage('Voice Assistant')
    } else if (title === 'Build something') {
      setActivePage('Coding Agent')
    } else {
      setActivePage('Tasks')
    }
  }

  // A new chat starts empty and is saved when the first message is sent.
  const handleNewChat = () => {
    setActiveConversationId(null)
    setPrompt('')
    setChatError('')
    setActivePage('Ask JARVIS')
  }

  const handleSelectConversation = async (id: string) => {
    setActiveConversationId(id)
    setChatError('')
    setPrompt('')
    setActivePage('Ask JARVIS')

    const target = conversations.find((conversation) => conversation.id === id)
    if (target?.loaded) return

    try {
      const stored = await fetchMessages(id)

      setConversations((previous) =>
        previous.map((item) =>
          item.id === id ? { ...item, messages: stored, loaded: true } : item
        )
      )
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : 'Could not load this conversation.'
      )
    }
  }
    const handleDeleteConversation = async (id: string) => {
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return

    try {
      await deleteConversationOnServer(id)

      setConversations((previous) => previous.filter((item) => item.id !== id))

      // If the open chat was deleted, go back to an empty new chat.
      if (activeConversationId === id) {
        setActiveConversationId(null)
        setPrompt('')
      }
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : 'Could not delete this conversation.'
      )
    }
  }

      const handleSubmit = async (event?: React.FormEvent<HTMLFormElement>, spokenText?: string) => {
    event?.preventDefault()

    const message = (spokenText ?? prompt).trim()

    if (!message || isSending) return

    setPrompt('')
    setChatError('')
    setIsSending(true)
    setActivePage((page) => (page === 'Voice Assistant' ? page : 'Ask JARVIS'))

    try {
      let conversationId = activeConversationId

      // First message of a new chat: create it in the database first.
      if (!conversationId) {
        const title = message.slice(0, 32) + (message.length > 32 ? '...' : '')
        const created = await createConversationOnServer(title)

        conversationId = created.id

        setConversations((previous) => [
          { id: created.id, title: created.title, messages: [], loaded: true },
          ...previous,
        ])
        setActiveConversationId(created.id)
      }

      const id = conversationId

      const userMessage: ChatMessage = {
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
      }

      setConversations((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, messages: [...item.messages, userMessage] }
            : item
        )
      )

      const response = await sendChatMessage(message, id)
            speech.speak(response.reply)

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.reply,
        timestamp: response.timestamp || new Date().toISOString(),
      }

      setConversations((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, messages: [...item.messages, assistantMessage] }
            : item
        )
      )
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : 'Something went wrong while contacting JARVIS.'
      )
    } finally {
      setIsSending(false)
    }
  }

  const formatTime = (timestamp: string) =>
    new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })

  const renderComposer = (placeholder: string) => (
    <form className="command-composer" onSubmit={handleSubmit}>
      <div className="composer-heading">
        <Sparkles size={17} />
        <span>Ask JARVIS anything</span>
        <span className="composer-mode">GENERAL ASSISTANT</span>
      </div>

      <textarea
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        placeholder={placeholder}
        rows={2}
                onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }
        }}
      />

      <div className="composer-footer">
        <div className="composer-tools">
          <button
            type="button"
            className="composer-tool"
            onClick={() => handleNavigation('My Workspace')}
          >
            <Plus size={17} />
            <span>Add context</span>
          </button>

                    <button
            type="button"
            className="composer-tool"
                        onClick={() => {
              speech.stopSpeaking()
              toggleListening()
            }}
            aria-pressed={isListening}
          >
            <Mic size={17} />
            <span>{isListening ? 'Listening... click to stop' : 'Voice'}</span>
          </button>
        </div>

        <button
          type="submit"
          className="send-button"
          disabled={!prompt.trim() || isSending || isListening}
          aria-label="Send message"
        >
          <Send size={18} />
        </button>
            </div>
                  <VoiceControls speech={speech} />
      {speechError && <p role="alert">{speechError}</p>}
    </form>
  )

  return (
    <div className="app-shell">
      {/* SIDEBAR */}
            <JarvisScene
        aiState={sceneState}
        nodes={[
          { name: 'ACTIONS', hint: 'GO TO COMMAND CENTRE' },
          { name: 'VOICE', hint: 'CLICK TO START / STOP MIC' },
          { name: 'GIT', hint: 'CLICK TO PREPARE /git' },
          { name: 'MEMORY', hint: 'CLICK TO PREPARE /memories' },
        ]}
        onNodeClick={(index) => {
          if (index === 1) {
            speech.stopSpeaking()
            toggleListening()
          } else if (index === 2) {
            setPrompt('/git')
            setActivePage('Ask JARVIS')
          } else if (index === 3) {
            setPrompt('/memories')
            setActivePage('Ask JARVIS')
          } else {
            setActivePage('Command Centre')
          }
        }}
      />
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Command size={23} strokeWidth={1.8} />
          </div>
          <div className="brand-name">
            <span>JARVIS</span>
            <small>PERSONAL INTELLIGENCE</small>
          </div>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">M</div>
          <div className="workspace-info">
            <strong>My Workspace</strong>
            <span>Personal environment</span>
          </div>
          <ChevronDown size={15} />
        </div>

        <div className="nav-section">
          <span className="nav-heading">WORKSPACE</span>

          {navigation.map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.label}
                className={`nav-item ${activePage === item.label ? 'active' : ''}`}
                onClick={() => handleNavigation(item.label)}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.label === 'Tasks' && <span className="nav-count">{openTasks}</span>}
              </button>
            )
          })}
        </div>

        <div className="nav-section system-section">
          <span className="nav-heading">SYSTEM</span>

          {systemNavigation.map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.label}
                className={`nav-item ${activePage === item.label ? 'active' : ''}`}
                onClick={() => handleNavigation(item.label)}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon">
              <Zap size={17} />
            </div>
            <strong>Your AI command center</strong>
            <p>Your personal workspace is ready to grow.</p>
          </div>

          <div className="profile">
            <div className="profile-avatar">M</div>
            <div className="profile-info">
              <strong>My Account</strong>
              <span>Personal user</span>
            </div>
            <Settings size={17} />
          </div>
        </div>
      </aside>

      {/* MAIN APPLICATION */}
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>JARVIS</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            <div className="system-status">
              <span
                className="status-dot"
                style={{
                  backgroundColor:
                    backendStatus === 'online'
                      ? '#22c55e'
                      : backendStatus === 'offline'
                        ? '#ef4444'
                        : '#f59e0b',
                }}
              />
              {backendStatus === 'online'
                ? 'Backend online'
                : backendStatus === 'offline'
                  ? 'Backend offline'
                  : 'Connecting...'}
            </div>

            <button className="icon-button" aria-label="Search">
              <Search size={19} />
            </button>
            <button className="icon-button" aria-label="Notifications">
              <Bell size={19} />
            </button>
            <div className="top-avatar">M</div>
          </div>
        </header>

        <div className="page-content">
          {/* COMMAND CENTRE */}
          {activePage === 'Command Centre' && (
            <>
              <section className="welcome-section">
                <div className="welcome-text">
                  <div className="eyebrow">
                    <Sparkles size={14} />
                    YOUR PERSONAL AI ASSISTANT
                  </div>

                  <h1>
                    Good to see you.
                    <br />
                    <span>What shall we work on?</span>
                  </h1>

                  <p>
                    Your workspace is ready. Think, create, organize
                    and build with JARVIS.
                  </p>
                </div>

                <div className="core-visual">
                  <div className="core-ring ring-one" />
                  <div className="core-ring ring-two" />
                  <div className="core-ring ring-three" />
                  <div className="core-center">
                    <Command size={36} strokeWidth={1.4} />
                  </div>
                  <span className="core-label">J.A.R.V.I.S.</span>
                </div>
              </section>

              <section className="composer-section">
                {renderComposer('Tell JARVIS what you want to do...')}

                <p className="composer-disclaimer">
                  Connected to Gemini · Responses are generated by AI.
                </p>
              </section>

              <section className="quick-section">
                <div className="section-heading">
                  <div>
                    <h2>Quick actions</h2>
                    <p>Jump straight into your next task.</p>
                  </div>
                  <span className="section-label">YOUR WORKSPACE</span>
                </div>

                <div className="quick-grid">
                  {quickActions.map((action) => {
                    const Icon = action.icon

                    return (
                      <button
                        className="quick-card"
                        key={action.title}
                        onClick={() => handleAction(action.title)}
                      >
                        <div className={`quick-icon ${action.color}`}>
                          <Icon size={21} />
                        </div>
                        <div className="quick-card-content">
                          <strong>{action.title}</strong>
                          <span>{action.description}</span>
                        </div>
                        <ArrowUpRight className="quick-arrow" size={17} />
                      </button>
                    )
                  })}
                </div>
              </section>

              <section className="dashboard-grid">
                <div className="dashboard-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Today's overview</h2>
                      <p>Your personal productivity snapshot.</p>
                    </div>
                    <Clock3 size={19} />
                  </div>

                  <div className="overview-content">
                    <div className="overview-stat">
                      <span>Active tasks</span>
                                            <strong>{openTasks}</strong>
                      <small>{openTasks === 0 ? 'No open tasks' : 'Still to do'}</small>
                    </div>
                    <div className="overview-stat">
                      <span>Completed</span>
                                            <strong>{doneTasks}</strong>
                      <small>{doneTasks === 0 ? 'Nothing completed yet' : 'Nice work'}</small>
                    </div>
                    <div className="overview-stat">
                      <span>Projects</span>
                      <strong>0</strong>
                      <small>No projects connected</small>
                    </div>
                  </div>

                  <button
                    className="panel-link"
                    onClick={() => handleNavigation('Tasks')}
                  >
                    Open task manager
                    <ArrowRight size={15} />
                  </button>
                </div>

                <div className="dashboard-panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent activity</h2>
                      <p>What's happening in your workspace.</p>
                    </div>
                    <Activity size={19} />
                  </div>

                  {selectedAction ? (
                    <div className="activity-entry">
                      <div className="activity-icon">
                        <CheckCircle2 size={18} />
                      </div>
                      <div>
                        <strong>Local interaction recorded</strong>
                        <p>{selectedAction}</p>
                        <small>Frontend prototype only</small>
                      </div>
                    </div>
                  ) : (
                    <div className="empty-activity">
                      <div className="empty-icon">
                        <Activity size={23} />
                      </div>
                      <strong>It's quiet here.</strong>
                      <p>
                        Your activity will appear here as you start
                        working with JARVIS.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              <footer className="dashboard-footer">
                <span>JARVIS · PERSONAL INTELLIGENCE</span>
                <span>Foundation build · v0.1.0</span>
              </footer>
            </>
          )}

          {/* ASK JARVIS */}
          {activePage === 'Ask JARVIS' && (
            <section className="assistant-workspace">
              <aside className="conversation-sidebar">
                <div className="conversation-sidebar-heading">
                  <div>
                    <span className="eyebrow">YOUR ASSISTANT</span>
                    <h2>Conversations</h2>
                  </div>
                  <button
                    className="icon-button"
                    onClick={() => setShowHistory(false)}
                    aria-label="Close conversation panel"
                  >
                    <PanelLeftClose size={18} />
                  </button>
                </div>

                <button className="new-chat-button" onClick={() => { handleNewChat(); setShowHistory(false) }}>
                  <Plus size={18} />
                  New conversation
                </button>

                <div className="conversation-list">
                  <span className="conversation-list-label">RECENT</span>

                  {conversations.length === 0 ? (
                    <div className="conversation-empty">
                      Your conversations will appear here.
                    </div>
                  ) : (
                                        conversations.map((conversation) => (
                      <div key={conversation.id} className="conversation-row">
                        <button
                          className={`conversation-item ${
                            activeConversationId === conversation.id ? 'active' : ''
                          }`}
                          onClick={() => { handleSelectConversation(conversation.id); setShowHistory(false) }}
                        >
                          <MessageSquare size={16} />
                          <span>{conversation.title}</span>
                        </button>
                        <button
                          className="conversation-delete"
                          onClick={() => handleDeleteConversation(conversation.id)}
                          aria-label={`Delete conversation ${conversation.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))
                    
                  )}
                </div>
              </aside>

              <div className="assistant-chat-area">
                <div className="assistant-chat-heading">
                  <div>
                    <span className="eyebrow">JARVIS INTELLIGENCE</span>
                    <h2>{activeConversation?.title ?? 'Ask JARVIS'}</h2>
                  </div>
                                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <span className="chat-provider-label">GEMINI</span>
                    <button
                      onClick={() => setShowHistory((open) => !open)}
                      style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid rgba(255, 255, 255, 0.3)',
                        borderRadius: 8,
                        color: 'white',
                        padding: '4px 12px',
                        cursor: 'pointer',
                      }}
                    >
                                            History
                    </button>
                  </div>
                </div>

                <div className="assistant-messages">
                  {chatMessages.length === 0 ? (
                    <div className="assistant-welcome">
                      <div className="assistant-welcome-icon">
                        <Command size={32} />
                      </div>
                      <h1>What can I help you with?</h1>
                      <p>
                        Start a conversation. Your messages will be sent
                        to the JARVIS backend.
                      </p>
                      <div className="assistant-suggestions">
                        <button onClick={() => setPrompt('Help me plan my day')}>
                          <Clock3 size={16} />
                          Help me plan my day
                        </button>
                        <button onClick={() => setPrompt('Explain a programming concept')}>
                          <Code2 size={16} />
                          Explain a programming concept
                        </button>
                      </div>
                    </div>
                  ) : (
                    chatMessages.map((message, index) => (
                      <div
                        key={`${activeConversationId}-${index}`}
                        className={`assistant-message-row ${message.role}`}
                      >
                        <div className="assistant-message-avatar">
                          {message.role === 'assistant' ? (
                            <Command size={17} />
                          ) : (
                            <span>M</span>
                          )}
                        </div>

                        <div className="assistant-message-content">
                          <div className="assistant-message-meta">
                            <strong>
                              {message.role === 'user' ? 'You' : 'JARVIS'}
                            </strong>
                            <span>{formatTime(message.timestamp)}</span>
                          </div>
                          <p><FormattedText text={message.content} /></p>
                        </div>
                      </div>
                    ))
                  )}

                  {isSending && (
                    <div className="assistant-message-row assistant">
                      <div className="assistant-message-avatar">
                        <Command size={17} />
                      </div>
                      <div className="assistant-message-content">
                        <div className="assistant-message-meta">
                          <strong>JARVIS</strong>
                          <span>Now</span>
                        </div>
                        <p className="typing-indicator">Processing your message...</p>
                      </div>
                    </div>
                  )}

                  {chatError && (
                    <div className="chat-error">{chatError}</div>
                  )}
                </div>

                <div className="assistant-composer-area">
                  {renderComposer('Message JARVIS...')}
                  <p className="composer-disclaimer">
                    JARVIS v2.1 · Powered by Google Gemini. Do not share sensitive information.
                  </p>
                </div>
              </div>
            </section>
          )}

                    {activePage === 'Tasks' && <TasksPage
              onCount={(open, done) => {
                setOpenTasks(open)
                setDoneTasks(done)
              }}
            />}
                              {activePage === 'Settings' && <SettingsPage />}
                              {activePage === 'Activity' && <ActivityPage />}
                              {activePage === 'AI Models' && <ModelsPage />}
                              {activePage === 'Memory' && <MemoryPage conversationId={activeConversationId} />}
                              {activePage === 'Coding Agent' && <CodingPage />}
                              {activePage === 'My Workspace' && <WorkspacePage />}
                              {activePage === 'Voice Assistant' && (
            <VoicePage
              isListening={isListening}
              isSending={isSending}
              speechError={speechError || clapError || debugNote}
              chatError={chatError}
              toggleListening={toggleListening}
              speech={speech}
              prompt={prompt}
              setPrompt={setPrompt}
              onSend={() => handleSubmit()}
              lastReply={[...chatMessages].reverse().find((item) => item.role === 'assistant')?.content ?? ''}
            />
          )}

          {/* OTHER MODULES */}
          {activePage !== 'Command Centre' && activePage !== 'Ask JARVIS' && activePage !== 'Tasks' && activePage !== 'Voice Assistant' && activePage !== 'My Workspace' && activePage !== 'Coding Agent' && activePage !== 'Memory' && activePage !== 'AI Models' && activePage !== 'Activity' && activePage !== 'Settings' && (
            <section className="placeholder-page">
              <div className="placeholder-icon">
                {activePage === 'Coding Agent' ? (
                  <Code2 size={30} />
                ) : activePage === 'Voice Assistant' ? (
                  <Mic size={30} />
                ) : activePage === 'Tasks' ? (
                  <ListTodo size={30} />
                ) : activePage === 'Memory' ? (
                  <Brain size={30} />
                ) : activePage === 'AI Models' ? (
                  <Cpu size={30} />
                ) : activePage === 'Activity' ? (
                  <Activity size={30} />
                ) : activePage === 'My Workspace' ? (
                  <FolderKanban size={30} />
                ) : (
                  <MessageSquare size={30} />
                )}
              </div>

              <div className="eyebrow">
                <Sparkles size={14} />
                JARVIS WORKSPACE
              </div>

              <h1>{activePage}</h1>
              <p>
                This module is part of the JARVIS development roadmap.
                Its functionality will be implemented and tested in
                its respective milestone.
              </p>

              {selectedAction && (
                <div className="selected-workflow">
                  <strong>Selected workflow</strong>
                  <span>{selectedAction}</span>
                </div>
              )}

              <button
                className="return-button"
                onClick={() => handleNavigation('Command Centre')}
              >
                Return to Command Centre
                <ArrowRight size={17} />
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

export default App