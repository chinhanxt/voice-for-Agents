/**
 * Custom Hook: useAudioRecorder
 *
 * Quản lý ghi âm từ microphone sử dụng MediaRecorder API
 * Hỗ trợ:
 * - Ghi âm realtime với volume detection
 * - Xử lý permission
 * - Error handling
 */

import { useState, useRef, useCallback } from 'react'

export interface AudioRecorderState {
  isRecording: boolean
  isPaused: boolean
  recordingTime: number // giây
  volume: number // 0-100
  error: string | null
}

export interface UseAudioRecorderReturn {
  state: AudioRecorderState
  startRecording: () => Promise<void>
  stopRecording: () => Promise<Blob | null>
  pauseRecording: () => void
  resumeRecording: () => void
  cancelRecording: () => void
}

/**
 * Hook để ghi âm từ microphone
 */
export function useAudioRecorder(): UseAudioRecorderReturn {
  const [state, setState] = useState<AudioRecorderState>({
    isRecording: false,
    isPaused: false,
    recordingTime: 0,
    volume: 0,
    error: null
  })

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const volumeIntervalRef = useRef<number | null>(null)
  const timerIntervalRef = useRef<number | null>(null)

  /**
   * Bắt đầu ghi âm
   */
  const startRecording = useCallback(async () => {
    try {
      // Reset error
      setState(prev => ({ ...prev, error: null }))

      // Yêu cầu quyền truy cập microphone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })

      streamRef.current = stream

      // Khởi tạo MediaRecorder
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4'

      const mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      // Lưu audio chunks khi có data
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      // Setup volume monitoring với Web Audio API
      const audioContext = new AudioContext()
      audioContextRef.current = audioContext

      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.8

      source.connect(analyser)
      analyserRef.current = analyser

      // Monitor volume realtime
      const dataArray = new Uint8Array(analyser.frequencyBinCount)
      volumeIntervalRef.current = window.setInterval(() => {
        analyser.getByteFrequencyData(dataArray)

        // Tính trung bình volume
        const sum = dataArray.reduce((a, b) => a + b, 0)
        const average = sum / dataArray.length
        const volume = Math.min(100, Math.round((average / 255) * 100))

        setState(prev => ({ ...prev, volume }))
      }, 100)

      // Timer để đếm thời gian ghi âm
      timerIntervalRef.current = window.setInterval(() => {
        setState(prev => ({ ...prev, recordingTime: prev.recordingTime + 1 }))
      }, 1000)

      // Bắt đầu ghi
      mediaRecorder.start()

      setState(prev => ({
        ...prev,
        isRecording: true,
        isPaused: false,
        recordingTime: 0,
        volume: 0
      }))

    } catch (error: any) {
      console.error('Lỗi khi bắt đầu ghi âm:', error)

      let errorMessage = 'Không thể truy cập microphone'

      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage = 'Bạn đã từ chối quyền truy cập microphone. Vui lòng cho phép trong cài đặt trình duyệt.'
      } else if (error.name === 'NotFoundError') {
        errorMessage = 'Không tìm thấy microphone. Vui lòng kết nối microphone và thử lại.'
      }

      setState(prev => ({ ...prev, error: errorMessage, isRecording: false }))
      throw error
    }
  }, [])

  /**
   * Dừng ghi âm và trả về audio blob
   */
  const stopRecording = useCallback(async (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const mediaRecorder = mediaRecorderRef.current

      if (!mediaRecorder || mediaRecorder.state === 'inactive') {
        resolve(null)
        return
      }

      mediaRecorder.onstop = () => {
        // Tạo blob từ các chunks đã ghi
        const audioBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType
        })

        // Cleanup
        cleanup()

        setState(prev => ({
          ...prev,
          isRecording: false,
          isPaused: false,
          recordingTime: 0,
          volume: 0
        }))

        resolve(audioBlob)
      }

      mediaRecorder.stop()
    })
  }, [])

  /**
   * Tạm dừng ghi âm
   */
  const pauseRecording = useCallback(() => {
    const mediaRecorder = mediaRecorderRef.current
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.pause()
      setState(prev => ({ ...prev, isPaused: true }))
    }
  }, [])

  /**
   * Tiếp tục ghi âm sau khi tạm dừng
   */
  const resumeRecording = useCallback(() => {
    const mediaRecorder = mediaRecorderRef.current
    if (mediaRecorder && mediaRecorder.state === 'paused') {
      mediaRecorder.resume()
      setState(prev => ({ ...prev, isPaused: false }))
    }
  }, [])

  /**
   * Hủy ghi âm (không trả về audio)
   */
  const cancelRecording = useCallback(() => {
    const mediaRecorder = mediaRecorderRef.current

    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop()
    }

    cleanup()

    setState({
      isRecording: false,
      isPaused: false,
      recordingTime: 0,
      volume: 0,
      error: null
    })
  }, [])

  /**
   * Cleanup tất cả resources
   */
  const cleanup = () => {
    // Stop volume monitoring
    if (volumeIntervalRef.current) {
      clearInterval(volumeIntervalRef.current)
      volumeIntervalRef.current = null
    }

    // Stop timer
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }

    // Stop audio context
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }

    // Stop media stream tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }

    analyserRef.current = null
    audioChunksRef.current = []
  }

  return {
    state,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    cancelRecording
  }
}
