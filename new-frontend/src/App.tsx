import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import AdminPortalWithContext from './components/AdminPortalWithContext'
import FloatingChatWidget from './components/FloatingChatWidget'
import { useVoiceAssistant } from './hooks/useVoiceAssistant'
import { useUIContext } from './contexts/UIContextProvider'

// API configuration
const API_KEY = import.meta.env.VITE_OPEN_WEBUI_API_KEY || 'sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f'
const API_BASE_URL = import.meta.env.VITE_OPEN_WEBUI_API_BASE_URL || 'http://localhost:3000/api'

function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname)
  const [inputText, setInputText] = useState('')
  const [showTooltip, setShowTooltip] = useState(false)
  const subtitleRef = useRef<HTMLDivElement>(null)
  const isSendingRef = useRef(false)

  const [ttsEngine, setTtsEngineState] = useState(() => {
    return typeof window !== 'undefined' ? localStorage.getItem('tts_engine') || 'openwebui' : 'openwebui'
  })

  const setTtsEngine = (engine: 'openwebui' | 'coqui') => {
    localStorage.setItem('tts_engine', engine)
    setTtsEngineState(engine)
  }

  const { contextState } = useUIContext()

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname)
    }
    window.addEventListener('popstate', handleLocationChange)
    return () => {
      window.removeEventListener('popstate', handleLocationChange)
    }
  }, [])

  const {
    currentResponse,
    status,
    stats,
    isListening,
    sources,
    selectedSourceIds,
    startListening,
    sendMessage,
    setSelectedSourceIds,
    recognition,
    action,
    executeAction
  } = useVoiceAssistant({
    apiKey: API_KEY,
    apiBaseUrl: API_BASE_URL,
    contextState, // Pass UI context to voice assistant
    disableActions: true
  })

  useEffect(() => {
    if (subtitleRef.current) {
      subtitleRef.current.scrollTop = subtitleRef.current.scrollHeight
    }
  }, [currentResponse])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim() || status === 'thinking' || isSendingRef.current) return

    const userMessage = inputText.trim()
    setInputText('')

    isSendingRef.current = true
    try {
      await sendMessage(userMessage)
    } finally {
      isSendingRef.current = false
    }
  }

  if (currentPath === '/admin') {
    return (
      <>
        <AdminPortalWithContext />
        <FloatingChatWidget apiKey={API_KEY} apiBaseUrl={API_BASE_URL} />
      </>
    )
  }

  return (
    <>
      <div className="relative min-h-screen bg-transparent text-slate-800 flex flex-col justify-between overflow-hidden p-6 select-none font-sans">

        {/* Header */}
        <header className="w-full flex justify-between items-center z-10 border border-slate-300 bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-2 border border-slate-200 bg-slate-50 px-2.5 py-1 rounded font-mono text-xs text-slate-650 font-bold">
            <div className={`w-2.5 h-2.5 rounded-full ${status === 'idle' ? 'bg-emerald-500' : 'bg-amber-500'} animate-pulse`} />
            <span>
              {status === 'idle' ? 'READY' : status.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {/* TTS Engine selector */}
            <div className="flex items-center gap-1 border border-slate-200 bg-slate-50 px-2 py-0.5 rounded text-xs">
              <span className="text-[10px] font-mono text-slate-500 font-bold mr-1">GIỌNG:</span>
              <button 
                onClick={() => setTtsEngine('openwebui')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${ttsEngine === 'openwebui' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                Open WebUI
              </button>
              <button 
                onClick={() => setTtsEngine('coqui')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${ttsEngine === 'coqui' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                Coqui XTTS
              </button>
            </div>
            <span className="text-xs font-mono text-slate-600 border border-slate-200 bg-slate-50 px-2 py-0.5 rounded">MODEL: gemma2:2b</span>
            <div className="px-2 py-0.5 rounded bg-sky-50 border border-sky-300 text-[10px] font-mono text-sky-700 font-bold">LOCAL</div>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault()
                window.history.pushState({}, '', '/admin')
                window.dispatchEvent(new PopStateEvent('popstate'))
              }}
              className="px-2.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 border border-sky-700 text-[10px] font-mono font-bold text-white shadow-sm transition-all cursor-pointer"
            >
              ADMIN PORTAL
            </a>
          </div>
        </header>

        {/* Avatar */}
        <main className="flex-1 flex flex-col items-center justify-center gap-8 my-4 z-10">
          <div className="relative w-80 h-80 flex items-center justify-center">

            {/* Wave Ripple Effects */}
            {status === 'listening' && (
              <>
                <div className="absolute w-56 h-56 rounded-full border-2 border-emerald-400/30 bg-emerald-50/10 animate-ripple-1 pointer-events-none" />
                <div className="absolute w-56 h-56 rounded-full border-2 border-emerald-300/20 bg-emerald-50/5 animate-ripple-2 pointer-events-none" />
                <div className="absolute w-56 h-56 rounded-full border-2 border-emerald-200/10 bg-emerald-50/5 animate-ripple-3 pointer-events-none" />
              </>
            )}
            {status === 'speaking' && (
              <>
                <div className="absolute w-56 h-56 rounded-full border-2 border-sky-400/30 bg-sky-50/10 animate-ripple-1 pointer-events-none" />
                <div className="absolute w-56 h-56 rounded-full border-2 border-sky-300/20 bg-sky-50/5 animate-ripple-2 pointer-events-none" />
                <div className="absolute w-56 h-56 rounded-full border-2 border-sky-200/10 bg-sky-50/5 animate-ripple-3 pointer-events-none" />
              </>
            )}
            {status === 'thinking' && (
              <>
                <div className="absolute w-48 h-48 rounded-full border border-dashed border-amber-300 animate-spin-slow pointer-events-none" />
              </>
            )}

            {/* Main Floating Circle */}
            <button
              onClick={startListening}
              disabled={status === 'thinking'}
              className={`w-40 h-40 rounded-full transition-all duration-500 flex items-center justify-center border-2 shadow-md animate-float-avatar cursor-pointer outline-none focus:ring-2 focus:ring-sky-400/50 ${
                status === 'listening' ? 'bg-emerald-50 border-emerald-400 scale-105' :
                status === 'thinking' ? 'bg-amber-50 border-amber-400 scale-95' :
                status === 'speaking' ? 'bg-sky-50 border-sky-400 scale-110' :
                'bg-white border-slate-350 hover:border-sky-400'
              }`}
            >
              <div className="w-32 h-32 rounded-full bg-white flex items-center justify-center border border-slate-200 shadow-inner relative overflow-hidden">
                {status === 'listening' ? (
                  <div className="flex items-end gap-1.5 h-12">
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <div
                        key={i}
                        className="w-1.5 bg-emerald-500 rounded-full animate-wave-bar"
                        style={{
                          height: '100%',
                          animationDelay: `${i * 120}ms`,
                          animationDuration: `${0.8 + (i % 3) * 0.2}s`
                        }}
                      />
                    ))}
                  </div>
                ) : status === 'thinking' ? (
                  <div className="flex gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-3 h-3 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-3 h-3 rounded-full bg-rose-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                ) : status === 'speaking' ? (
                  <div className="flex items-end gap-1.5 h-12">
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <div
                        key={i}
                        className="w-1.5 bg-sky-500 rounded-full animate-wave-bar"
                        style={{
                          height: '100%',
                          animationDelay: `${i * 100}ms`,
                          animationDuration: `${0.7 + (i % 2) * 0.3}s`
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 text-slate-400">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-sky-500/80 animate-pulse">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                    </svg>
                    <span className="text-[10px] font-mono tracking-widest font-bold text-slate-450">TAP TO SPEAK</span>
                  </div>
                )}
              </div>
            </button>
          </div>

          {/* Subtitle */}
          <div className="w-full max-w-2xl px-4">
            <div ref={subtitleRef} className="w-full min-h-[140px] max-h-[220px] overflow-y-auto bg-white/85 backdrop-blur-md border border-slate-350 rounded-xl p-6 shadow-sm transition-all">
              {status === 'listening' && !currentResponse && (
                <span className="text-emerald-650 font-mono text-sm animate-pulse border border-emerald-200 bg-emerald-50 px-2.5 py-1 rounded">Đang lắng nghe... (nói tiếng Việt)</span>
              )}
              {status === 'thinking' && !currentResponse && (
                <span className="text-amber-650 font-mono text-sm animate-pulse border border-amber-250 bg-amber-50 px-2.5 py-1 rounded">Đang xử lý...</span>
              )}
              {!currentResponse && status === 'idle' && (
                <span className="text-slate-400 text-sm italic border border-slate-150 bg-slate-50 px-2.5 py-1 rounded">Nhấn mic hoặc vòng tròn để nói, hoặc gõ câu hỏi bên dưới</span>
              )}
              {currentResponse && (
                <div className="text-slate-800 text-sm leading-relaxed border border-slate-200 bg-slate-50/50 p-3 rounded-lg">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{currentResponse}</ReactMarkdown>
                </div>
              )}
              {action && (
                <div className="mt-3 p-3 bg-sky-50 border border-sky-200 rounded-lg flex flex-col gap-2 animate-scale-in">
                  <div className="flex items-start gap-2 text-xs text-sky-850">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-sky-600 shrink-0 mt-0.5 animate-pulse">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 21m0 0-.813-5.096M9 21h3.375c.621 0 1.125-.504 1.125-1.125V18M8.25 18h1.5M9 5.25h.008v.008H9V5.25Zm0 2.25h.008v.008H9V7.5Zm0 2.25h.008v.008H9V9.75ZM9 12h.008v.008H9V12Zm0 2.25h.008v.008H9v-.008Z" />
                    </svg>
                    <div>
                      <span className="font-bold">Đề xuất thao tác dữ liệu:</span>
                      <p className="mt-1 font-mono text-[10px] text-slate-700 bg-white/90 p-1.5 rounded border border-sky-100 whitespace-pre-wrap break-all">
                        {action.method} {action.url}
                        {action.body && `\n${JSON.stringify(action.body, null, 2)}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => executeAction()}
                    className="w-full py-1.5 px-3 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                    Xác nhận thực hiện
                  </button>
                </div>
              )}
            </div>
            {stats && (
              <div className="mt-2 flex gap-4 text-[10px] font-mono text-slate-550 border border-slate-200 bg-white px-2 py-0.5 rounded w-fit">
                <span>TOKENS: {stats.tokens}</span>
              </div>
            )}
          </div>
        </main>

        {/* Input */}
        <footer className="w-full max-w-3xl mx-auto z-10 pb-4">
          {sources.length > 0 && (
            <div className="flex flex-col gap-1.5 mb-3 px-2">
              <span className="text-[10px] font-mono text-slate-500 tracking-wider uppercase border border-slate-200 bg-white px-2 py-0.5 rounded w-fit">TÀI LIỆU RAG:</span>
              <div className="flex flex-wrap gap-2">
                {sources.map((src) => (
                  <button
                    key={src.id}
                    onClick={() => setSelectedSourceIds(selectedSourceIds.includes(src.id) ? selectedSourceIds.filter(id => id !== src.id) : [...selectedSourceIds, src.id])}
                    className={`px-3 py-1 rounded-lg text-xs font-mono border transition-all ${selectedSourceIds.includes(src.id) ? 'bg-sky-100 text-sky-850 border-sky-400 font-bold' : 'bg-white text-slate-650 border-slate-300 hover:border-slate-400'}`}
                  >
                    {src.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <form onSubmit={handleSend} className="relative flex items-center bg-white/90 backdrop-blur-md border border-slate-350 rounded-xl p-2 shadow-sm transition-all hover:border-slate-400">
            <div className="relative">
              <button
                type="button"
                onClick={startListening}
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
                disabled={status === 'thinking'}
                className={`p-3 rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                  isListening
                    ? 'bg-red-50 text-red-650 border border-red-300 animate-pulse ring-2 ring-red-400/50'
                    : status === 'speaking'
                    ? 'bg-sky-50 text-sky-650 border border-sky-300 ring-2 ring-sky-400/50'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800 border border-slate-250 bg-white'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                </svg>
              </button>
              {showTooltip && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-3 py-1.5 bg-white border border-slate-350 text-xs text-slate-800 rounded-lg whitespace-nowrap shadow-md z-50 pointer-events-none">
                  {status === 'speaking' ? 'Nhấn để dừng' : isListening ? 'Nhấn để dừng' : recognition ? 'Nói tiếng Việt' : 'Không hỗ trợ'}
                </div>
              )}
            </div>
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={status === 'thinking'}
              placeholder="Nhập câu hỏi..."
              className="flex-1 bg-transparent px-4 py-3 text-slate-850 text-sm placeholder-slate-400 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || status === 'thinking' || isSendingRef.current}
              className="p-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white border border-sky-700 transition-all disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-250 disabled:cursor-not-allowed shadow-sm cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
              </svg>
            </button>
          </form>
        </footer>
      </div>

      {/* Floating Widget - chỉ hiện ở trang chat chính để demo, sẽ show ở admin */}
    </>
  )
}

export default App
