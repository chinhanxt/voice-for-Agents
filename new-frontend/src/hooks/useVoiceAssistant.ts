import { useState, useEffect, useRef, useCallback } from 'react'
import type { UIContextState } from '../contexts/UIContextProvider'
import { formatContextForAI } from '../contexts/UIContextProvider'
import { synthesizeSpeech } from '../services/audioService'

type MessageRole = 'user' | 'assistant' | 'system'

interface ChatMessage {
  role: MessageRole
  content: string
}

interface KnowledgeSource {
  id: string
  name: string
  type: 'file' | 'collection'
}

type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking'

interface UseVoiceAssistantOptions {
  apiKey: string
  apiBaseUrl: string
  onStatusChange?: (status: AvatarState) => void
  contextState?: UIContextState // UI context to inject
  disableActions?: boolean // Disable database action suggestions
}

export function useVoiceAssistant(options: UseVoiceAssistantOptions) {
  const { apiKey, apiBaseUrl, onStatusChange, contextState, disableActions = false } = options

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [currentResponse, setCurrentResponse] = useState<string>('')
  const [status, setStatus] = useState<AvatarState>('idle')
  const [stats, setStats] = useState<{ model: string; duration?: string; tokens?: number } | null>(null)
  const [action, setAction] = useState<{ method: string; url: string; body?: any } | null>(null)

  // Web Speech Recognition
  const [recognition, setRecognition] = useState<any>(null)
  const [isListening, setIsListening] = useState(false)
  const recognitionTimeoutRef = useRef<number | null>(null)
  const isSendingRef = useRef(false)

  // TTS audio queue refs
  const audioQueueRef = useRef<string[]>([])
  const isPlayingAudioRef = useRef(false)
  const activeAudioRef = useRef<HTMLAudioElement | null>(null)
  const ttsProcessedIndexRef = useRef(0)

  // Helper to speak using browser Web Speech API with the best Vietnamese voice selection
  const speakBrowser = useCallback((text: string, onFinished: () => void) => {
    if (!window.speechSynthesis) {
      onFinished()
      return
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'vi-VN'
    utterance.rate = 1.1 // Slightly slower rate for clearer Vietnamese pronunciation
    utterance.pitch = 1.0

    // Select the best Vietnamese voice
    const voices = window.speechSynthesis.getVoices()
    const viVoices = voices.filter(v => v.lang.toLowerCase().replace('_', '-').includes('vi'))
    if (viVoices.length > 0) {
      const premiumVoice = viVoices.find(v => 
        v.name.toLowerCase().includes('google') || 
        v.name.toLowerCase().includes('natural') ||
        v.name.toLowerCase().includes('online') ||
        v.name.toLowerCase().includes('microsoft') ||
        v.name.toLowerCase().includes('linh') ||
        v.name.toLowerCase().includes('hoaimy') ||
        v.name.toLowerCase().includes('namminh') ||
        v.name.toLowerCase().includes('an')
      )
      utterance.voice = premiumVoice || viVoices[0]
      console.log('Selected browser voice:', utterance.voice.name)
    }

    utterance.onend = () => {
      console.log('✅ Browser sentence finished')
      onFinished()
    }

    utterance.onerror = (event) => {
      console.error('Browser TTS error:', event.error)
      onFinished()
    }

    window.speechSynthesis.speak(utterance)
  }, [])

  // Define playNextInQueue as a stable callback using useCallback
  const playNextInQueue = useCallback(async () => {
    if (audioQueueRef.current.length === 0) {
      isPlayingAudioRef.current = false
      setStatus('idle')
      return
    }

    if (isPlayingAudioRef.current) return // Already playing

    isPlayingAudioRef.current = true
    setStatus('speaking')
    const sentence = audioQueueRef.current.shift()!

    console.log('🔊 Playing sentence:', sentence.substring(0, 50) + '...')

    try {
      // 1. Try server-side TTS first (usually OpenAI TTS, ElevenLabs, etc. configured on the server)
      const { audio, isBrowser } = await synthesizeSpeech(sentence, true, apiKey, apiBaseUrl)

      if (!isBrowser && audio) {
        console.log('🎙️ Using server-side TTS')
        const audioUrl = URL.createObjectURL(audio)
        const player = new Audio(audioUrl)
        activeAudioRef.current = player

        player.onended = () => {
          URL.revokeObjectURL(audioUrl)
          activeAudioRef.current = null
          isPlayingAudioRef.current = false
          setTimeout(() => playNextInQueue(), 0)
        }

        player.onerror = (e) => {
          console.error('Server TTS playback error:', e)
          URL.revokeObjectURL(audioUrl)
          activeAudioRef.current = null
          // Fallback to browser TTS for this sentence
          speakBrowser(sentence, () => {
            isPlayingAudioRef.current = false
            setTimeout(() => playNextInQueue(), 0)
          })
        }

        await player.play()
      } else {
        // 2. Fallback to browser Web Speech API
        speakBrowser(sentence, () => {
          isPlayingAudioRef.current = false
          setTimeout(() => playNextInQueue(), 0)
        })
      }
    } catch (error) {
      console.warn('TTS execution error, fallback to browser:', error)
      speakBrowser(sentence, () => {
        isPlayingAudioRef.current = false
        setTimeout(() => playNextInQueue(), 0)
      })
    }
  }, [apiKey, apiBaseUrl, speakBrowser])

  // Sources and system prompt (loaded externally)
  const [sources, setSources] = useState<KnowledgeSource[]>([])
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([])
  const [systemPrompt, setSystemPrompt] = useState<string>('')

  // Update parent when status changes
  useEffect(() => {
    if (onStatusChange) {
      onStatusChange(status)
    }
  }, [status, onStatusChange])

  // Clear recognition timeout helper
  const clearRecognitionTimeout = useCallback(() => {
    if (recognitionTimeoutRef.current) {
      clearTimeout(recognitionTimeoutRef.current)
      recognitionTimeoutRef.current = null
    }
  }, [])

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
      clearRecognitionTimeout()

      const transcript = event.results[0][0].transcript
      console.log('✅ Recognized:', transcript)

      if (transcript && transcript.trim()) {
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
      clearRecognitionTimeout()

      if (!isSendingRef.current) {
        setStatus('idle')
      }

      if (event.error === 'not-allowed') {
        alert('Cần quyền truy cập microphone. Vui lòng cho phép trong cài đặt trình duyệt.')
      } else if (event.error === 'no-speech') {
        setCurrentResponse('Không nghe thấy giọng nói. Vui lòng thử lại.')
        setStatus('idle')
      } else if (event.error !== 'aborted') {
        console.warn('Speech error:', event.error)
      }
    }

    rec.onend = () => {
      setIsListening(false)
      console.log('🛑 Stopped listening')
      clearRecognitionTimeout()
    }

    setRecognition(rec)

    return () => {
      clearRecognitionTimeout()
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
      if (activeAudioRef.current) {
        activeAudioRef.current.pause()
        activeAudioRef.current = null
      }
    }
  }, [clearRecognitionTimeout])

  // Load sources and system prompt
  const loadKnowledgeSources = useCallback(async () => {
    try {
      const [settingsResult, kbResult] = await Promise.allSettled([
        fetch(`${apiBaseUrl}/v1/users/user/settings`, {
          headers: { 'Authorization': `Bearer ${apiKey}` }
        }).then(res => res.ok ? res.json() : null),

        fetch(`${apiBaseUrl}/v1/knowledge/`, {
          headers: { 'Authorization': `Bearer ${apiKey}` }
        }).then(res => res.json())
      ])

      if (settingsResult.status === 'fulfilled' && settingsResult.value?.ui?.system) {
        setSystemPrompt(settingsResult.value.ui.system)
      }

      if (kbResult.status === 'fulfilled' && kbResult.value) {
        const kbList = (kbResult.value.items || []).map((item: any) => ({
          id: item.id,
          name: item.name,
          type: 'collection' as const
        }))

        setSources(kbList)

        const autoSelect = kbList.filter((s: any) => s.name === 'test').map((s: any) => s.id)
        if (autoSelect.length > 0) {
          setSelectedSourceIds(autoSelect)
        }
      }
    } catch (error) {
      console.error('Error loading knowledge sources:', error)
    }
  }, [apiKey, apiBaseUrl])

  useEffect(() => {
    loadKnowledgeSources()
  }, [loadKnowledgeSources])

  const executeAction = useCallback(async (actionToExecute?: typeof action) => {
    const act = actionToExecute || action
    if (!act) return

    try {
      setStatus('thinking')
      const backendBaseUrl = 'http://localhost:3001'
      const endpoint = `${backendBaseUrl}${act.url}`
      
      console.log(`🚀 Executing action: ${act.method} ${endpoint}`, act.body)
      
      const response = await fetch(endpoint, {
        method: act.method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: act.body ? JSON.stringify(act.body) : undefined,
      })

      if (!response.ok) {
        let errorMessage = `HTTP error ${response.status}`
        try {
          const errorData = await response.json()
          errorMessage = errorData.error || errorMessage
        } catch (_) {
          try {
            const errorText = await response.text()
            if (errorText) errorMessage = errorText
          } catch (_) {}
        }
        throw new Error(errorMessage)
      }

      console.log('✅ Action executed successfully')
      
      // Dispatch global event for AdminPortal to reload
      window.dispatchEvent(new CustomEvent('database-updated'))
      
      // Speak out confirmation
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
      if (activeAudioRef.current) {
        activeAudioRef.current.pause()
        activeAudioRef.current = null
      }
      speakBrowser("Đã thực hiện cập nhật dữ liệu thành công!", () => {})
      
      // Clear action and set response
      setAction(null)
      setCurrentResponse("Đã thực hiện cập nhật dữ liệu thành công!")
      setStatus('idle')
    } catch (error: any) {
      console.error('❌ Action execution failed:', error)
      alert(`Thực thi thất bại: ${error.message}`)
      setStatus('idle')
    }
  }, [action, speakBrowser])

  const sendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim()) return

    console.log('📤 Sending message:', messageText)

    const updatedMessages = [...messages, { role: 'user' as MessageRole, content: messageText.trim() }]
    setMessages(updatedMessages)

    setStatus('thinking')
    setCurrentResponse('')
    setStats(null)
    setAction(null) // Reset action

    const endpoint = `${apiBaseUrl}/chat/completions`

    const payloadFiles = selectedSourceIds.map(id => {
      const src = sources.find(s => s.id === id)
      return { id: id, type: src?.type || 'file' }
    })

    // Build request messages with UI context injection
    // Giới hạn lịch sử chat để tránh model nhỏ bị nhiễu bởi context cũ
    const MAX_HISTORY_TURNS = 2 // Chỉ giữ 2 lượt hội thoại gần nhất (4 messages)
    let requestMessages = updatedMessages.map(msg => ({ ...msg }))

    // Nếu có quá nhiều messages, chỉ lấy N lượt gần nhất
    if (requestMessages.length > MAX_HISTORY_TURNS * 2 + 1) {
      // Giữ lại N lượt cuối (mỗi lượt = 1 user + 1 assistant)
      requestMessages = requestMessages.slice(-(MAX_HISTORY_TURNS * 2))
    }

    // Inject UI context and reinforce action formatting directly in the user message
    const lastUserMessage = requestMessages[requestMessages.length - 1]
    if (lastUserMessage && lastUserMessage.role === 'user') {
      const contextPrompt = contextState ? formatContextForAI(contextState) : ''
      const actionRules = disableActions
        ? `[QUY TẮC BẮT BUỘC: Bạn đang trả lời câu hỏi và kiểm tra RAG thông thường cho người dùng. TUYỆT ĐỐI KHÔNG đề xuất bất kỳ hành động cập nhật, xóa, sửa đổi cơ sở dữ liệu nào. KHÔNG tạo block [ACTION: ...] dưới mọi hình thức.]`
        : `[QUY TẮC BẮT BUỘC: Nếu người dùng yêu cầu sửa đổi, cập nhật hoặc xóa dữ liệu (ví dụ: đổi phòng thi, sửa điểm, xóa sinh viên, thêm mới/sửa môn học...), bạn PHẢI tạo block hành động đặc biệt ở dòng cuối cùng của câu trả lời theo đúng định dạng:
[ACTION: {"method": "PUT"|"POST"|"DELETE", "url": "/api/{entity}/{id}", "body": {...}}]
Lưu ý ánh xạ trường: Cột "Mã môn" -> "subject_code", Cột "Tên môn" -> "subject_name", Cột "Số tín chỉ" -> "credits", Cột "Mã SV" -> "student_code", Cột "Họ và tên" -> "full_name", Cột "Ghi chú" -> "note".
Tránh gửi các trường ID liên kết như student_id, subject_id trong body của PUT trừ khi thay đổi môn/sinh viên. Trả lời bằng tiếng Việt tự nhiên và KHÔNG được đề cập chi tiết kỹ thuật như URL hoặc JSON trong phản hồi nói/viết.]`
      
      lastUserMessage.content = `${contextPrompt}\n${actionRules}\nCâu hỏi của người dùng: "${lastUserMessage.content}"`
    }

    // Add system prompt with clear instructions for context handling
    const enhancedSystemPrompt = disableActions
      ? `Bạn là trợ lý thông tin thân thiện.
Nhiệm vụ của bạn là trả lời câu hỏi của người dùng một cách chính xác, thân thiện bằng tiếng Việt.
TUYỆT ĐỐI KHÔNG đề xuất bất kỳ hành động cập nhật, thêm mới, xóa, hay sửa đổi cơ sở dữ liệu nào. KHÔNG tạo block [ACTION: ...] dưới bất kỳ hình thức nào.

${systemPrompt || ''}`
      : `Bạn là trợ lý quản trị thi cử thông minh.

QUAN TRỌNG - Hiểu ngữ cảnh và Click của người dùng:
- Khi người dùng nói "cái này", "dòng này", "điểm này", "thằng này", "sinh viên này" - đó là dữ liệu trong phần [Ngữ cảnh hệ thống] được cung cấp bên dưới.
- Nếu có thông tin "Người dùng click cụ thể vào cột [Tên Cột] với giá trị là [Giá trị]", hãy hiểu rằng mọi yêu cầu thay đổi (ví dụ: "sửa số này thành 5", "đổi giá trị này thành...") chính là nhắm trực tiếp vào cột đó của thực thể đang được chọn:
  + Cột "Mã môn" tương ứng với trường "subject_code" của môn học (subject)
  + Cột "Tên môn" tương ứng với trường "subject_name" của môn học (subject)
  + Cột "Số tín chỉ" tương ứng với trường "credits" của môn học (subject)
  + Cột "Mã SV" tương ứng với trường "student_code" của sinh viên (student)
  + Cột "Họ và tên" tương ứng với trường "full_name" của sinh viên (student)
  + Cột "Lớp" tương ứng với trường "class_name" của sinh viên (student)
  + Cột "Email" tương ứng với trường "email" của sinh viên (student)
  + Cột "Ngày thi" tương ứng với trường "exam_date" của lịch thi (exam)
  + Cột "Ca thi" tương ứng với trường "exam_shift" của lịch thi (exam)
  + Cột "Phòng thi" tương ứng với trường "room" của lịch thi (exam)
  + Cột "Điểm số" tương ứng với trường "score" của điểm thi (score)
  + Cột "Ghi chú" tương ứng với trường "note" của điểm thi (score)
- KHÔNG suy diễn sang nghĩa khác như "tìm-thay thế text", "công thức Excel", hay bất kỳ giải thích kỹ thuật nào.
- Nếu được yêu cầu sửa/cập nhật dữ liệu, chỉ trả lời xác nhận ngắn gọn về thao tác cần làm, KHÔNG giải thích cách dùng công cụ bên ngoài.

Nhiệm vụ của bạn:
1. Đọc kỹ [Ngữ cảnh hệ thống] để biết người dùng đang làm việc với dữ liệu gì và vị trí click cụ thể của họ.
2. Trả lời NGẮN GỌN, TẬP TRUNG vào nghiệp vụ quản lý sinh viên/điểm thi
3. Tuyệt đối KHÔNG được đề cập đến các chi tiết kỹ thuật như URL endpoint API, phương thức HTTP (GET, PUT, POST, DELETE), hoặc cấu trúc JSON trong phản hồi tự nhiên. Hãy nói bằng tiếng Việt tự nhiên và thân thiện, chỉ thông báo hành động nghiệp vụ đang thực hiện (ví dụ: 'Tôi sẽ cập nhật số tín chỉ môn Lap trinh C/C++ thành 5 nhé').
4. KHÔNG đọc to phần [Ngữ cảnh hệ thống] khi trả lời bằng giọng nói

QUAN TRỌNG - THỰC THI THAO TÁC TRÊN DATABASE:
Nếu người dùng yêu cầu thực hiện sửa đổi dữ liệu (ví dụ: đổi phòng thi, sửa điểm, xóa sinh viên, thêm mới môn học...), bạn CẦN trả về một block hành động đặc biệt ở dòng cuối cùng của câu trả lời theo đúng định dạng:
[ACTION: {"method": "PUT"|"POST"|"DELETE", "url": "/api/{entity}/{id}", "body": {...}}]

Ví dụ:
- Sửa phòng thi của lịch thi ID 1 thành B-03.09:
[ACTION: {"method": "PUT", "url": "/api/exams/1", "body": {"subject_id": 2, "exam_date": "2026-06-26", "exam_shift": "Chieu", "room": "B-03.09"}}]

- Sửa điểm của bản ghi ID 5 thành 8.0:
[ACTION: {"method": "PUT", "url": "/api/scores/5", "body": {"score": 8.0}}]

Lưu ý quan trọng:
- Giá trị url PHẢI bắt đầu bằng /api/... (không bao gồm http://localhost:3001)
- Đối với PUT, body CHỈ nên chứa các trường cần thay đổi (ví dụ: chỉ gửi {"score": 8.0} nếu chỉ sửa điểm). Tránh gửi lại các trường ID liên kết như student_id, subject_id để tránh xung đột dữ liệu trừ khi đổi môn/sinh viên.
- Nếu gửi các ID trong request, bạn PHẢI trích xuất chính xác giá trị của student_id, subject_id từ ngữ cảnh hệ thống hiện tại, TUYỆT ĐỐI không tự ý suy đoán hoặc dùng lại các số từ câu ví dụ.
- Dòng chứa [ACTION: ...] phải nằm ở dòng cuối cùng của phản hồi.

${systemPrompt || ''}`

    const hasSystem = requestMessages.some(m => m.role === 'system')
    if (!hasSystem) {
      requestMessages.unshift({ role: 'system', content: enhancedSystemPrompt })
    } else {
      // Replace existing system prompt
      const sysIdx = requestMessages.findIndex(m => m.role === 'system')
      if (sysIdx >= 0) {
        requestMessages[sysIdx].content = enhancedSystemPrompt
      }
    }

    // DEBUG: Log toàn bộ prompt và context để kiểm tra
    console.log('🔍 DEBUG - Current UI Context:', contextState)
    console.log('🔍 DEBUG - Request Messages:', JSON.stringify(requestMessages, null, 2))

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

      // Reset audio queue and index tracking
      audioQueueRef.current = []
      isPlayingAudioRef.current = false
      ttsProcessedIndexRef.current = 0

      const processSentence = (currentFullText: string) => {
        const actionIndex = currentFullText.indexOf('[ACTION:')
        const textToProcess = actionIndex !== -1 ? currentFullText.substring(0, actionIndex) : currentFullText

        const sentenceEnders = /[.!?\n]/g
        sentenceEnders.lastIndex = ttsProcessedIndexRef.current
        let match
        while ((match = sentenceEnders.exec(textToProcess)) !== null) {
          const endIdx = match.index
          const sentence = textToProcess.substring(ttsProcessedIndexRef.current, endIdx).trim()
          if (sentence.length > 0) {
            audioQueueRef.current.push(sentence)
            if (!isPlayingAudioRef.current) {
              playNextInQueue()
            }
          }
          ttsProcessedIndexRef.current = endIdx + 1
        }
      }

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

              if (content) {
                fullText += content
                
                // Strip the [ACTION: ...] tag from UI display as it streams
                let textToDisplay = fullText
                const actionIndex = fullText.indexOf('[ACTION:')
                if (actionIndex !== -1) {
                  textToDisplay = fullText.substring(0, actionIndex).trim()
                }
                setCurrentResponse(textToDisplay) // Update UI immediately

                // Process for TTS sentence chunking
                processSentence(fullText)
              }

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

      // Process remaining text as a sentence if any
      const finalActionIndex = fullText.indexOf('[ACTION:')
      const finalTextToProcess = finalActionIndex !== -1 ? fullText.substring(0, finalActionIndex) : fullText
      if (finalTextToProcess.length > ttsProcessedIndexRef.current) {
        const remaining = finalTextToProcess.substring(ttsProcessedIndexRef.current).trim()
        if (remaining.length > 0) {
          audioQueueRef.current.push(remaining)
          if (!isPlayingAudioRef.current) {
            playNextInQueue()
          }
        }
      }

      // Extract [ACTION: ...] from fullText
      const actionMatch = !disableActions ? fullText.match(/\[ACTION:\s*({.*?})\]/s) : null
      let cleanTextToShow = fullText
      if (actionMatch) {
        cleanTextToShow = fullText.replace(/\[ACTION:\s*({.*?})\]/gs, '').trim()
        try {
          const actionObj = JSON.parse(actionMatch[1])
          setAction(actionObj)
        } catch (e) {
          console.error('Failed to parse action JSON:', e)
        }
      } else {
        setAction(null)
      }

      console.log('✅ AI response received:', cleanTextToShow.substring(0, 50) + '...')
      setMessages(prev => [...prev, { role: 'assistant', content: cleanTextToShow }])

    } catch (error: any) {
      console.error('❌ Send message error:', error)
      setCurrentResponse(`Lỗi kết nối: ${error.message || 'Không thể kết nối Open WebUI'}`)
      setStatus('idle')

      // Clear audio queue on error
      audioQueueRef.current = []
      isPlayingAudioRef.current = false
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
      if (activeAudioRef.current) {
        activeAudioRef.current.pause()
        activeAudioRef.current = null
      }
    }
  }, [messages, apiBaseUrl, apiKey, selectedSourceIds, sources, systemPrompt, contextState, playNextInQueue])

  const startListening = useCallback(() => {
    if (!recognition) {
      alert('Trình duyệt không hỗ trợ nhận diện giọng nói. Vui lòng dùng Chrome hoặc Edge.')
      return
    }

    // If speaking, stop TTS and clear queue
    if (status === 'speaking') {
      console.log('User stopped TTS - clearing audio queue')
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
      if (activeAudioRef.current) {
        activeAudioRef.current.pause()
        activeAudioRef.current = null
      }
      audioQueueRef.current = [] // Clear remaining sentences
      isPlayingAudioRef.current = false
      setStatus('idle')
      return
    }

    if (isListening) {
      console.log('User manually stopping recognition')
      try {
        recognition.stop()
      } catch (e) {
        console.error('Error stopping:', e)
      }
    } else {
      try {
        recognition.start()
      } catch (error: any) {
        if (error.name === 'InvalidStateError') {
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
  }, [recognition, status, isListening])

  const stopSpeaking = useCallback(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause()
      activeAudioRef.current = null
    }
    audioQueueRef.current = [] // Clear remaining sentences
    isPlayingAudioRef.current = false
    setStatus('idle')
  }, [])

  return {
    // State
    messages,
    currentResponse,
    status,
    stats,
    isListening,
    sources,
    selectedSourceIds,
    action,

    // Actions
    sendMessage,
    startListening,
    stopSpeaking,
    setSelectedSourceIds,
    executeAction,

    // Helpers
    recognition: !!recognition
  }
}
