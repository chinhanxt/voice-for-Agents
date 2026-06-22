import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useVoiceAssistant } from '../hooks/useVoiceAssistant'
import { useUIContext } from '../contexts/UIContextProvider'

interface FloatingChatWidgetProps {
  apiKey: string
  apiBaseUrl: string
}

export default function FloatingChatWidget({ apiKey, apiBaseUrl }: FloatingChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false)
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

  const {
    currentResponse,
    status,
    isListening,
    startListening,
    sendMessage,
    recognition,
    action,
    executeAction
  } = useVoiceAssistant({
    apiKey,
    apiBaseUrl,
    contextState // Pass UI context to voice assistant
  })

  // Auto-scroll subtitle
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

  // Format context display
  const getContextDisplay = () => {
    if (!contextState.active_context) return null

    const ctx = contextState.active_context
    switch (ctx.type) {
      case 'selection_click': {
        const base = `Đang chọn: ${ctx.label || 'N/A'} (${ctx.entity || 'item'})`
        if (ctx.clicked_column && ctx.clicked_value) {
          return `${base} > ${ctx.clicked_column}: ${ctx.clicked_value}`
        }
        return base
      }
      case 'text_highlight':
        return `Text đã bôi: "${ctx.text?.substring(0, 40)}..."`
      case 'field_focus':
        return `Focus: ${ctx.field_name} = ${ctx.current_value || '...'}`
      default:
        return null
    }
  }

  // Helper to render visual preview of proposed changes
  const renderActionPreview = () => {
    if (!action) return null

    const method = action.method
    const body = action.body || {}

    // Map of fields to display labels
    const fieldMap: Record<string, string> = {
      subject_code: 'Mã môn',
      subject_name: 'Tên môn',
      credits: 'Số tín chỉ',
      student_code: 'Mã SV',
      full_name: 'Họ và tên',
      class_name: 'Lớp',
      email: 'Email',
      exam_date: 'Ngày thi',
      exam_shift: 'Ca thi',
      room: 'Phòng thi',
      score: 'Điểm số',
      note: 'Ghi chú'
    }

    // If it's a DELETE operation
    if (method === 'DELETE') {
      const entityLabel = contextState.active_context?.label || 'mục này'
      return (
        <div className="flex flex-col gap-1.5 p-2 bg-rose-50 border border-rose-100 rounded text-xs text-rose-800">
          <div className="font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
            Hành động: XÓA DỮ LIỆU
          </div>
          <div>Đối tượng: <span className="font-semibold text-rose-900">{entityLabel}</span></div>
        </div>
      )
    }

    // If it's a POST (create) operation
    if (method === 'POST') {
      return (
        <div className="flex flex-col gap-1 text-xs">
          <div className="font-bold text-emerald-800">Hành động: THÊM MỚI</div>
          <table className="w-full border-collapse bg-white rounded border border-slate-200 mt-1 overflow-hidden">
            <thead>
              <tr className="bg-slate-50 text-[10px] text-slate-500 font-bold border-b border-slate-200">
                <th className="px-2 py-1 text-left">Trường dữ liệu</th>
                <th className="px-2 py-1 text-left">Giá trị mới</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(body).map(([key, val]) => {
                const label = fieldMap[key] || key
                return (
                  <tr key={key} className="border-b border-slate-100 last:border-0">
                    <td className="px-2 py-1 font-semibold text-slate-600">{label}</td>
                    <td className="px-2 py-1 text-emerald-600 font-bold">{String(val)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )
    }

    // If it's a PUT (update) operation
    if (method === 'PUT') {
      return (
        <div className="flex flex-col gap-1 text-xs w-full">
          <div className="font-bold text-sky-850 mb-1">Thay đổi đề xuất:</div>
          <table className="w-full border-collapse bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <thead>
              <tr className="bg-slate-50 text-[10px] text-slate-550 font-bold border-b border-slate-200">
                <th className="px-2 py-1 text-left">Cột / Trường</th>
                <th className="px-2 py-1.5 text-center">Trước</th>
                <th className="px-1 py-1.5 text-center"></th>
                <th className="px-2 py-1.5 text-center">Sau</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(body).map(([key, val]) => {
                const label = fieldMap[key] || key

                // Determine old value if the key matches clicked column or fallback
                let oldValue = '-'
                const ctx = contextState.active_context
                if (ctx) {
                  const isClickedField =
                    ctx.clicked_column === label ||
                    (key === 'subject_code' && ctx.clicked_column === 'Mã môn') ||
                    (key === 'subject_name' && ctx.clicked_column === 'Tên môn') ||
                    (key === 'credits' && ctx.clicked_column === 'Số tín chỉ') ||
                    (key === 'student_code' && ctx.clicked_column === 'Mã SV') ||
                    (key === 'full_name' && ctx.clicked_column === 'Họ và tên') ||
                    (key === 'class_name' && ctx.clicked_column === 'Lớp') ||
                    (key === 'email' && ctx.clicked_column === 'Email') ||
                    (key === 'exam_date' && ctx.clicked_column === 'Ngày thi') ||
                    (key === 'exam_shift' && ctx.clicked_column === 'Ca thi') ||
                    (key === 'room' && ctx.clicked_column === 'Phòng thi') ||
                    (key === 'score' && ctx.clicked_column === 'Điểm số') ||
                    (key === 'note' && ctx.clicked_column === 'Ghi chú')

                  if (isClickedField && ctx.clicked_value !== undefined) {
                    oldValue = String(ctx.clicked_value)
                  }
                }

                return (
                  <tr key={key} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td className="px-2 py-1.5 font-semibold text-slate-600">{label}</td>
                    <td className="px-2 py-1.5 text-center text-rose-500 line-through font-medium bg-rose-50/10">{oldValue}</td>
                    <td className="px-1 py-1.5 text-center text-slate-400">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-3 h-3 inline-block">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                      </svg>
                    </td>
                    <td className="px-2 py-1.5 text-center text-emerald-600 font-bold bg-emerald-50/10">{String(val)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )
    }

    return null
  }

  const contextDisplay = getContextDisplay()

  if (!isOpen) {
    // Collapsed floating button
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-sky-600 hover:bg-sky-500 text-white shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center z-[9999] cursor-pointer border-2 border-sky-700 animate-float-avatar"
        aria-label="Open chat assistant"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
        </svg>
      </button>
    )
  }

  // Expanded floating panel
  return (
    <div className="fixed bottom-6 right-6 w-96 bg-white rounded-2xl shadow-2xl z-[9999] border border-slate-300 flex flex-col overflow-hidden animate-scale-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-sky-600 to-sky-500 text-white border-b border-sky-700">
        <div className="flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
          </svg>
          <span className="font-semibold text-sm">Voice Assistant</span>
          <div className={`w-2 h-2 rounded-full ${status === 'idle' ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`} />
        </div>

        {/* TTS Selector */}
        <div className="flex items-center gap-1 bg-white/10 p-0.5 rounded text-xs select-none">
          <button 
            type="button"
            onClick={() => setTtsEngine('openwebui')}
            className={`px-1 py-0.5 rounded text-[9px] font-bold transition-all cursor-pointer ${ttsEngine === 'openwebui' ? 'bg-white text-sky-600 shadow-sm' : 'text-white/80 hover:text-white'}`}
          >
            WebUI
          </button>
          <button 
            type="button"
            onClick={() => setTtsEngine('coqui')}
            className={`px-1 py-0.5 rounded text-[9px] font-bold transition-all cursor-pointer ${ttsEngine === 'coqui' ? 'bg-white text-sky-600 shadow-sm' : 'text-white/80 hover:text-white'}`}
          >
            XTTS
          </button>
        </div>

        <button
          onClick={() => setIsOpen(false)}
          className="text-white/80 hover:text-white transition-colors cursor-pointer"
          aria-label="Close chat"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Context Display */}
      {contextDisplay && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 flex-shrink-0">
            <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
          </svg>
          <span className="truncate">{contextDisplay}</span>
        </div>
      )}

      {/* Response Area */}
      <div ref={subtitleRef} className="flex-1 overflow-y-auto p-4 bg-slate-50 min-h-[200px] max-h-[300px]">
        {status === 'listening' && !currentResponse && (
          <div className="flex items-center gap-2 text-emerald-600 text-sm bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="w-1 h-4 bg-emerald-500 rounded-full animate-wave-bar"
                  style={{ animationDelay: `${i * 120}ms` }}
                />
              ))}
            </div>
            <span className="font-mono text-xs">Đang lắng nghe...</span>
          </div>
        )}

        {status === 'thinking' && !currentResponse && (
          <div className="flex items-center gap-2 text-amber-600 text-sm bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <div className="flex gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="font-mono text-xs">Đang xử lý...</span>
          </div>
        )}

        {!currentResponse && status === 'idle' && (
          <div className="text-slate-400 text-sm italic text-center py-8">
            Nhấn mic để nói hoặc gõ câu hỏi bên dưới
          </div>
        )}

        {currentResponse && (
          <div className="text-slate-800 text-sm leading-relaxed bg-white border border-slate-200 rounded-lg p-3">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{currentResponse}</ReactMarkdown>
          </div>
        )}

        {action && (
          <div className="mt-3 p-3 bg-sky-50 border border-sky-200 rounded-lg flex flex-col gap-2 animate-scale-in">
            <div className="flex items-start gap-2 text-xs text-sky-850 w-full">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-sky-600 shrink-0 mt-0.5 animate-pulse">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 21m0 0-.813-5.096M9 21h3.375c.621 0 1.125-.504 1.125-1.125V18M8.25 18h1.5M9 5.25h.008v.008H9V5.25Zm0 2.25h.008v.008H9V7.5Zm0 2.25h.008v.008H9V9.75ZM9 12h.008v.008H9V12Zm0 2.25h.008v.008H9v-.008Z" />
              </svg>
              <div className="flex-1 w-full overflow-hidden">
                {renderActionPreview()}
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

      {/* Input Area */}
      <div className="border-t border-slate-200 p-3 bg-white">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={startListening}
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              disabled={status === 'thinking'}
              className={`p-2 rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                isListening
                  ? 'bg-red-50 text-red-600 border border-red-300 ring-2 ring-red-400/50'
                  : status === 'speaking'
                  ? 'bg-sky-50 text-sky-600 border border-sky-300 ring-2 ring-sky-400/50'
                  : 'text-slate-500 hover:bg-slate-50 border border-slate-200 bg-white'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
              </svg>
            </button>

            {showTooltip && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-white text-xs rounded whitespace-nowrap z-10 pointer-events-none">
                {status === 'speaking' ? 'Dừng' : isListening ? 'Dừng' : recognition ? 'Nói' : 'N/A'}
              </div>
            )}
          </div>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={status === 'thinking'}
            placeholder="Nhập câu hỏi..."
            className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 placeholder-slate-400 outline-none focus:ring-2 focus:ring-sky-400/50 disabled:opacity-50 disabled:cursor-not-allowed"
          />

          <button
            type="submit"
            disabled={!inputText.trim() || status === 'thinking' || isSendingRef.current}
            className="p-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-all disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  )
}
