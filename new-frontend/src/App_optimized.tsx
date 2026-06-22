import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useAudioPlayer } from './hooks/useAudioPlayer'
import { synthesizeSpeech } from './services/audioService'

type MessageRole = 'user' | 'assistant' | 'system'

interface ChatMessage {
  role: MessageRole;
  content: string;
}

interface KnowledgeSource {
  id: string;
  name: string;
  type: 'file' | 'collection';
}

type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking'

function App() {
  const [inputText, setInputText] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [currentResponse, setCurrentResponse] = useState<string>('')
  const [status, setStatus] = useState<AvatarState>('idle')
  const [stats, setStats] = useState<{ model: string; duration?: string; tokens?: number } | null>(null)
  const [showTooltip, setShowTooltip] = useState(false)
  const [sources, setSources] = useState<KnowledgeSource[]>([])
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([])
  const [systemPrompt, setSystemPrompt] = useState<string>('')

  // Web Speech Recognition
  const [recognition, setRecognition] = useState<any>(null)
  const [isListening, setIsListening] = useState(false)
  const recognitionTimeoutRef = useRef<number | null>(null)
  const isSendingRef = useRef(false) // Prevent double send

  const subtitleRef = useRef<HTMLDivElement>(null)

  const audioPlayer = useAudioPlayer({
    onPlay: () => {
      console.log('TTS started playing')
      setStatus('speaking')
    },
    onEnd: () => {
      console.log('TTS finished, back to idle')
      setStatus('idle')
    },
    onError: (error) => {
      console.error('TTS error:', error)
      setStatus('idle')
    }
  })

  useEffect(() => {
    if (subtitleRef.current) {
      subtitleRef.current.scrollTop = subtitleRef.current.scrollHeight
    }
  }, [currentResponse])

  // Setup Web Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      console.warn('Browser does not support Web Speech Recognition')
      return
    }

    const rec = new SpeechRecognition()
    rec.continuous = false
    rec.lang = 'vi-VN'
    rec.interimResults = false
    rec.maxAlternatives = 1

    rec.onstart = () => {
      setIsListening(true)
      setStatus('listening')
      console.log('🎤 Started listening...')

      // Auto-stop sau 8 giây (giảm từ 10s)
      recognitionTimeoutRef.current = window.setTimeout(() => {
        console.log('⏱️ Recognition timeout - auto stopping')
        try {
          rec.stop()
        } catch (e) {
          console.error('Error stopping recognition:', e)
        }
      }, 8000)
    }

    rec.onresult = async (event: any) => {
      // Clear timeout
      if (recognitionTimeoutRef.current) {
        clearTimeout(recognitionTimeoutRef.current)
        recognitionTimeoutRef.current = null
      }

      const transcript = event.results[0][0].transcript
      console.log('✅ Recognized:', transcript)

      if (transcript && transcript.trim()) {
        setInputText(transcript)

        // Prevent double send
        if (!isSendingRef.current) {
          isSendingRef.current = true
          setStatus('thinking')

          try {
            await sendMessage(transcript)
          } finally {
            isSendingRef.current = false
          }
        }
      } else {
        setCurrentResponse('Không nghe rõ, vui lòng nói lại.')
        setStatus('idle')
      }
    }

    rec.onerror = (event: any) => {
      console.error('❌ Speech recognition error:', event.error)
      setIsListening(false)

      if (recognitionTimeoutRef.current) {
        clearTimeout(recognitionTimeoutRef.current)
        recognitionTimeoutRef.current = null
      }

      // Chỉ set idle nếu không đang gửi message
      if (!isSendingRef.current) {
        setStatus('idle')
      }

      if (event.error === 'not-allowed') {
        alert('Cần quyền truy cập microphone. Vui lòng cho phép trong cài đặt trình duyệt.')
      } else if (event.error === 'no-speech') {
        setCurrentResponse('Không nghe thấy giọng nói. Vui lòng thử lại.')
        setStatus('idle')
      } else if (event.error !== 'aborted') {
        // Ignore aborted errors (user manually stopped)
        console.warn('Speech error:', event.error)
      }
    }

    rec.onend = () => {
      setIsListening(false)
      console.log('🛑 Stopped listening')

      if (recognitionTimeoutRef.current) {
        clearTimeout(recognitionTimeoutRef.current)
        recognitionTimeoutRef.current = null
      }
    }

    setRecognition(rec)

    // Cleanup on unmount
    return () => {
      if (recognitionTimeoutRef.current) {
        clearTimeout(recognitionTimeoutRef.current)
      }
    }
  }, [])

  // Load sources and system prompt
  useEffect(() => {
    const init = async () => {
      const apiKey = import.meta.env.VITE_OPEN_WEBUI_API_KEY || 'sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f'
      const apiBaseUrl = import.meta.env.VITE_OPEN_WEBUI_API_BASE_URL || 'http://localhost:3000/api'

      try {
        const settingsResponse = await fetch(`${apiBaseUrl}/v1/users/user/settings`, {
          headers: { 'Authorization': `Bearer ${apiKey}` }
        })
        if (settingsResponse.ok) {
          const settingsData = await settingsResponse.json()
          if (settingsData?.ui?.system) {
            setSystemPrompt(settingsData.ui.system)
          }
        }
      } catch (error) {
        console.error('Could not load system prompt:', error)
      }

      try {
        const kbResponse = await fetch(`${apiBaseUrl}/v1/knowledge/`, {
          headers: { 'Authorization': `Bearer ${apiKey}` }
        })
        const kbData = await kbResponse.json()
        const kbList = (kbData.items || []).map((item: any) => ({
          id: item.id,
          name: item.name,
          type: 'collection' as const
        }))

        setSources(kbList)

        const autoSelect = kbList.filter((s: any) => s.name === 'test').map((s: any) => s.id)
        if (autoSelect.length > 0) {
          setSelectedSourceIds(autoSelect)
        }
      } catch (error) {
        console.error('Could not load knowledge sources:', error)
      }
    }
    init()
  }, [])

  const handleVoiceInput = () => {
    if (!recognition) {
      alert('Trình duyệt không hỗ trợ nhận diện giọng nói. Vui lòng dùng Chrome hoặc Edge.')
      return
    }

    if (isListening) {
      // Đang listening → stop
      console.log('User manually stopping recognition')
      try {
        recognition.stop()
      } catch (e) {
        console.error('Error stopping:', e)
      }
    } else {
      // Start listening
      try {
        recognition.start()
      } catch (error: any) {
        if (error.name === 'InvalidStateError') {
          // Already started, stop then restart
          recognition.stop()
          setTimeout(() => {
            try {
              recognition.start()
            } catch (e) {
              console.error('Failed to restart:', e)
            }
          }, 100)
        } else {
          console.error('Failed to start recognition:', error)
        }
      }
    }
  }

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim()) return

    console.log('📤 Sending message:', messageText)

    const updatedMessages = [...messages, { role: 'user' as MessageRole, content: messageText.trim() }]
    setMessages(updatedMessages)

    setStatus('thinking')
    setCurrentResponse('')
    setStats(null)

    const apiKey = import.meta.env.VITE_OPEN_WEBUI_API_KEY || 'sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f'
    const apiBaseUrl = import.meta.env.VITE_OPEN_WEBUI_API_BASE_URL || 'http://localhost:3000/api'
    const endpoint = `${apiBaseUrl}/chat/completions`

    const payloadFiles = selectedSourceIds.map(id => {
      const src = sources.find(s => s.id === id)
      return { id: id, type: src?.type || 'file' }
    })

    const requestMessages = [...updatedMessages]
    if (systemPrompt) {
      const hasSystem = requestMessages.some(m => m.role === 'system')
      if (!hasSystem) {
        requestMessages.unshift({ role: 'system', content: systemPrompt })
      }
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gemma2:2b',
          messages: requestMessages,
          stream: true,
          files: payloadFiles.length > 0 ? payloadFiles : undefined
        })
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder('utf-8')
      let done = false
      let fullText = ''
      let buffer = ''

      if (!reader) throw new Error('Cannot initialize stream reader')

      while (!done) {
        const { value, done: readerDone } = await reader.read()
        done = readerDone
        if (value) {
          buffer += decoder.decode(value, { stream: !done })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const cleanLine = line.trim()
            if (!cleanLine || !cleanLine.startsWith('data:')) continue

            const dataStr = cleanLine.slice(5).trim()
            if (dataStr === '[DONE]') continue

            try {
              const parsed = JSON.parse(dataStr)
              const content = parsed.choices[0]?.delta?.content || ''
              fullText += content
              setCurrentResponse(fullText)

              if (parsed.usage) {
                setStats({
                  model: parsed.model || 'gemma2:2b',
                  tokens: parsed.usage.total_tokens,
                })
              }
            } catch (e) {
              // Ignore parse errors
            }
          }
        }
      }

      console.log('✅ AI response received:', fullText.substring(0, 50) + '...')
      setMessages(prev => [...prev, { role: 'assistant', content: fullText }])

      // TTS - với error handling tốt hơn
      try {
        console.log('🔊 Starting TTS...')
        const { audio, isBrowser } = await synthesizeSpeech(fullText, true)

        if (audio) {
          // Server TTS
          await audioPlayer.playAudio(audio)
        } else if (isBrowser) {
          // Browser TTS - set speaking state
          setStatus('speaking')

          // Estimate duration và auto back to idle
          const estimatedDuration = Math.max(2000, (fullText.length / 15) * 1000) // ~15 chars/second
          setTimeout(() => {
            console.log('🛑 TTS estimated to finish, back to idle')
            setStatus('idle')
          }, estimatedDuration)
        } else {
          // No TTS available
          console.warn('No TTS available')
          setStatus('idle')
        }
      } catch (ttsError) {
        console.error('TTS error:', ttsError)
        // TTS failed, but don't block the flow
        setStatus('idle')
      }

    } catch (error: any) {
      console.error('❌ Send message error:', error)
      setCurrentResponse(`Lỗi kết nối: ${error.message || 'Không thể kết nối Open WebUI'}`)
      setStatus('idle')
    }
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim() || status === 'thinking' || status === 'speaking' || isSendingRef.current) return

    const userMessage = inputText.trim()
    setInputText('')

    isSendingRef.current = true
    try {
      await sendMessage(userMessage)
    } finally {
      isSendingRef.current = false
    }
  }

  return (
    <div className="relative min-h-screen bg-slate-950 flex flex-col justify-between overflow-hidden p-6 select-none">
      {/* Background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-900/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-fuchsia-900/10 blur-[120px] pointer-events-none" />
      <div className="absolute top-[40%] left-[50%] -translate-x-1/2 w-[30%] h-[30%] rounded-full bg-cyan-900/10 blur-[100px] pointer-events-none" />

      {/* Header */}
      <header className="w-full flex justify-between items-center z-10">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${status === 'idle' ? 'bg-emerald-500' : 'bg-amber-500'} animate-pulse`} />
          <span className="text-xs font-mono text-slate-400 tracking-wider">
            {status === 'idle' ? 'READY' : status.toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-slate-500">MODEL: gemma2:2b</span>
          <div className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-cyan-400">LOCAL</div>
        </div>
      </header>

      {/* Avatar */}
      <main className="flex-1 flex flex-col items-center justify-center gap-8 my-4 z-10">
        <div className="relative w-72 h-72 flex items-center justify-center">
          <div className={`absolute inset-4 rounded-full bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 blur-2xl transition-opacity duration-500 ${
            status === 'listening' ? 'opacity-40 animate-pulse' :
            status === 'thinking' ? 'opacity-50 animate-pulse' :
            status === 'speaking' ? 'opacity-60 blur-3xl' : 'opacity-25'
          }`} />

          {(status === 'speaking' || status === 'listening') && (
            <>
              <div className="absolute w-52 h-52 rounded-full border border-cyan-400/30 animate-ping opacity-75" />
              <div className="absolute w-44 h-44 rounded-full border border-fuchsia-400/20 animate-ping opacity-50" style={{ animationDelay: '0.3s' }} />
            </>
          )}

          <div className={`w-36 h-36 rounded-full bg-gradient-to-br transition-all duration-500 flex items-center justify-center shadow-2xl ${
            status === 'listening' ? 'from-green-400 via-emerald-500 to-teal-400 shadow-[0_0_40px_10px_rgba(34,197,94,0.4)] scale-105' :
            status === 'thinking' ? 'from-amber-400 via-orange-500 to-rose-500 shadow-[0_0_40px_10px_rgba(249,115,22,0.4)] scale-95 animate-pulse' :
            status === 'speaking' ? 'from-cyan-400 via-violet-500 to-fuchsia-400 shadow-[0_0_50px_15px_rgba(168,85,247,0.5)] scale-110' :
            'from-violet-500 via-purple-600 to-cyan-400'
          }`}>
            <div className="w-16 h-16 rounded-full bg-slate-950/80 backdrop-blur-sm flex items-center justify-center border border-white/5">
              {status === 'listening' ? (
                <div className="flex items-center gap-0.5 h-6">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="w-0.75 bg-emerald-400 rounded-full animate-pulse"
                      style={{ height: `${2 + i}px`, animationDelay: `${i * 100}ms` }}
                    />
                  ))}
                </div>
              ) : status === 'thinking' ? (
                <div className="flex gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-rose-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              ) : status === 'speaking' ? (
                <div className="flex items-center gap-0.5 h-6">
                  <div className="w-0.75 bg-cyan-400 h-3 rounded-full animate-pulse" />
                  <div className="w-0.75 bg-cyan-300 h-5 rounded-full animate-pulse" style={{ animationDelay: '100ms' }} />
                  <div className="w-0.75 bg-violet-400 h-6 rounded-full animate-pulse" style={{ animationDelay: '200ms' }} />
                  <div className="w-0.75 bg-fuchsia-400 h-4 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
                  <div className="w-0.75 bg-cyan-400 h-2 rounded-full animate-pulse" style={{ animationDelay: '400ms' }} />
                </div>
              ) : (
                <div className="w-4 h-4 rounded-full border-2 border-violet-400/50 animate-pulse" />
              )}
            </div>
          </div>
        </div>

        {/* Subtitle */}
        <div className="w-full max-w-2xl px-4">
          <div ref={subtitleRef} className="w-full min-h-[140px] max-h-[220px] overflow-y-auto bg-slate-900/40 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 shadow-xl transition-all">
            {status === 'listening' && !currentResponse && (
              <span className="text-emerald-400 font-mono text-sm animate-pulse">Đang lắng nghe... (nói tiếng Việt)</span>
            )}
            {status === 'thinking' && !currentResponse && (
              <span className="text-amber-400 font-mono text-sm animate-pulse">Đang xử lý...</span>
            )}
            {!currentResponse && status === 'idle' && (
              <span className="text-slate-500 text-sm italic">Nhấn mic để nói hoặc gõ câu hỏi bên dưới</span>
            )}
            {currentResponse && (
              <div className="text-slate-200 text-sm leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{currentResponse}</ReactMarkdown>
              </div>
            )}
          </div>
          {stats && (
            <div className="mt-2 flex gap-4 text-[10px] font-mono text-slate-500">
              <span>TOKENS: {stats.tokens}</span>
            </div>
          )}
        </div>
      </main>

      {/* Input */}
      <footer className="w-full max-w-3xl mx-auto z-10 pb-4">
        {sources.length > 0 && (
          <div className="flex flex-col gap-1.5 mb-3 px-2">
            <span className="text-[10px] font-mono text-slate-500 tracking-wider uppercase">TÀI LIỆU RAG:</span>
            <div className="flex flex-wrap gap-2">
              {sources.map((src) => (
                <button
                  key={src.id}
                  onClick={() => setSelectedSourceIds(selectedSourceIds.includes(src.id) ? selectedSourceIds.filter(id => id !== src.id) : [...selectedSourceIds, src.id])}
                  className={`px-3 py-1 rounded-full text-xs font-mono border transition-all ${selectedSourceIds.includes(src.id) ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/40' : 'bg-slate-900/40 text-slate-400 border-slate-800/80 hover:border-slate-700'}`}
                >
                  {src.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={handleSend} className="relative flex items-center bg-slate-900/60 backdrop-blur-lg border border-slate-800/80 rounded-2xl p-2 shadow-2xl transition-all hover:border-slate-700/80">
          <div className="relative">
            <button
              type="button"
              onClick={handleVoiceInput}
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              disabled={status === 'thinking' || status === 'speaking'}
              className={`p-3 rounded-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed ${
                isListening
                  ? 'bg-red-500/20 text-red-400 animate-pulse ring-2 ring-red-500/50'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
              </svg>
            </button>
            {showTooltip && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-3 py-1.5 bg-slate-850 border border-slate-700 text-xs text-slate-200 rounded-lg whitespace-nowrap shadow-xl z-50 pointer-events-none">
                {isListening ? 'Nhấn để dừng' : recognition ? 'Nói tiếng Việt' : 'Không hỗ trợ'}
              </div>
            )}
          </div>
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={status === 'thinking' || status === 'speaking' || isListening}
            placeholder="Nhập câu hỏi..."
            className="flex-1 bg-transparent px-4 py-3 text-slate-100 text-sm placeholder-slate-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || status === 'thinking' || status === 'speaking' || isSendingRef.current}
            className="p-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white transition-all shadow-lg hover:shadow-violet-600/20 disabled:bg-slate-800 disabled:text-slate-600 disabled:shadow-none disabled:cursor-not-allowed"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
            </svg>
          </button>
        </form>
      </footer>
    </div>
  )
}

export default App
