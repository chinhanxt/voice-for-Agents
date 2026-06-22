/**
 * Audio Service - Xử lý STT (Speech-to-Text) và TTS (Text-to-Speech)
 *
 * Hỗ trợ 2 chế độ:
 * 1. Server-side: Gọi API Open WebUI (ưu tiên)
 * 2. Browser-based: Fallback khi server không khả dụng
 */

const API_KEY = import.meta.env.VITE_OPEN_WEBUI_API_KEY || 'sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f'
const API_BASE_URL = import.meta.env.VITE_OPEN_WEBUI_API_BASE_URL || 'http://localhost:3000/api'

export type AudioEngine = 'server' | 'browser' | 'unavailable'

export interface AudioConfig {
  sttEngine: AudioEngine
  ttsEngine: AudioEngine
  serverConfig?: {
    stt?: string
    tts?: string
  }
}

/**
 * Kiểm tra audio config từ Open WebUI backend
 */
export async function checkAudioConfig(): Promise<AudioConfig> {
  try {
    const response = await fetch(`${API_BASE_URL}/audio/config`, {
      headers: { 'Authorization': `Bearer ${API_KEY}` }
    })

    if (response.ok) {
      const data = await response.json()
      return {
        sttEngine: data.stt?.engine === 'web' ? 'browser' : 'server',
        ttsEngine: data.tts?.engine === 'web' ? 'browser' : 'server',
        serverConfig: {
          stt: data.stt?.engine,
          tts: data.tts?.engine
        }
      }
    }
  } catch (error) {
    console.warn('Không thể kết nối tới audio config endpoint:', error)
  }

  // Fallback: thử test trực tiếp STT/TTS endpoints
  const hasStt = await testSTTEndpoint()
  const hasTts = await testTTSEndpoint()

  return {
    sttEngine: hasStt ? 'server' : 'browser',
    ttsEngine: hasTts ? 'server' : 'browser'
  }
}

/**
 * Test xem STT endpoint có hoạt động không
 */
async function testSTTEndpoint(): Promise<boolean> {
  try {
    // Tạo một audio blob rỗng nhỏ để test
    const emptyBlob = new Blob([new Uint8Array(44)], { type: 'audio/wav' })
    const formData = new FormData()
    formData.append('file', emptyBlob, 'test.wav')

    const response = await fetch(`${API_BASE_URL}/v1/audio/transcriptions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${API_KEY}` },
      body: formData
    })

    // Nếu không lỗi 404 hoặc 401, coi như endpoint tồn tại
    return response.status !== 404 && response.status !== 401
  } catch {
    return false
  }
}

/**
 * Test xem TTS endpoint có hoạt động không
 */
async function testTTSEndpoint(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/v1/audio/speech`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ input: 'test' })
    })

    return response.status !== 404 && response.status !== 401
  } catch {
    return false
  }
}

/**
 * Speech-to-Text: Server-side (ưu tiên)
 * Gọi Open WebUI STT API với audio blob
 */
export async function transcribeAudioServer(audioBlob: Blob): Promise<string> {
  const formData = new FormData()

  // Quan trọng: phải set đúng type cho file trong multipart form
  // Open WebUI cần biết chính xác định dạng audio
  const fileType = audioBlob.type || 'audio/webm'
  formData.append('file', audioBlob, `recording.${fileType.split('/')[1] || 'webm'}`)

  const response = await fetch(`${API_BASE_URL}/v1/audio/transcriptions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`
      // Không set Content-Type, để browser tự set với boundary cho multipart
    },
    body: formData
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`STT API failed: ${response.status} - ${errorText}`)
  }

  const data = await response.json()
  return data.text || ''
}

/**
 * Speech-to-Text: Browser-based fallback (Web Speech API)
 */
export async function transcribeAudioBrowser(_audioBlob: Blob): Promise<string> {
  // Web Speech API không cần audio blob, nó trực tiếp lắng nghe mic
  // Hàm này chỉ để đồng nhất interface
  // Logic thực tế nằm ở AudioRecorder component
  throw new Error('Browser STT should be handled by Web Speech Recognition API in component')
}

/**
 * Text-to-Speech: Server-side (ưu tiên)
 * Gọi Open WebUI TTS API, nhận về audio blob
 */
export async function synthesizeSpeechServer(
  text: string,
  customApiKey?: string,
  customApiBaseUrl?: string
): Promise<Blob> {
  const baseUrl = customApiBaseUrl || API_BASE_URL
  const key = customApiKey || API_KEY
  const response = await fetch(`${baseUrl}/v1/audio/speech`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ input: text })
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`TTS API failed: ${response.status} - ${errorText}`)
  }

  return await response.blob()
}

/**
 * Text-to-Speech: Browser-based fallback (Web Speech Synthesis API)
 */
export async function synthesizeSpeechBrowser(text: string): Promise<void> {
  if (!window.speechSynthesis) {
    throw new Error('Browser không hỗ trợ Web Speech Synthesis API')
  }

  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'vi-VN'
    utterance.rate = 1.0
    utterance.pitch = 1.0

    // Chọn giọng đọc tiếng Việt chất lượng tốt nếu có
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
    }

    utterance.onend = () => resolve()
    utterance.onerror = (event) => reject(new Error(`TTS browser error: ${event.error}`))

    window.speechSynthesis.speak(utterance)
  })
}

/**
 * Wrapper thông minh: tự động chọn server hoặc browser
 */
export async function transcribeAudio(audioBlob: Blob, preferServer: boolean = true): Promise<string> {
  if (preferServer) {
    try {
      return await transcribeAudioServer(audioBlob)
    } catch (error) {
      console.warn('Server STT failed, fallback to browser:', error)
      // Không có fallback thực sự vì browser STT hoạt động khác
      throw error
    }
  } else {
    return await transcribeAudioBrowser(audioBlob)
  }
}

/**
 * Wrapper thông minh cho TTS
 */
export async function synthesizeSpeech(
  text: string,
  preferServer: boolean = true,
  customApiKey?: string,
  customApiBaseUrl?: string
): Promise<{ audio?: Blob, isBrowser: boolean }> {
  // Check the selected TTS engine from localStorage
  const ttsEngine = typeof window !== 'undefined' ? localStorage.getItem('tts_engine') || 'openwebui' : 'openwebui';

  if (ttsEngine === 'coqui') {
    try {
      // Direct request to the local Coqui XTTS service
      const audio = await synthesizeSpeechServer(text, 'coqui-dummy-key', 'http://localhost:8020');
      return { audio, isBrowser: false };
    } catch (error) {
      console.warn('Coqui XTTS synthesis failed, fallback to browser TTS:', error);
      return { isBrowser: true };
    }
  }

  if (preferServer) {
    try {
      const audio = await synthesizeSpeechServer(text, customApiKey, customApiBaseUrl)
      return { audio, isBrowser: false }
    } catch (error) {
      console.warn('Server TTS failed, fallback to browser:', error)
      return { isBrowser: true }
    }
  } else {
    return { isBrowser: true }
  }
}
