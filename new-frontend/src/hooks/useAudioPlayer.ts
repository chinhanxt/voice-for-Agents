/**
 * Custom Hook: useAudioPlayer
 *
 * Quản lý phát audio với các features:
 * - Play/Pause/Stop audio
 * - Volume control
 * - Playback progress tracking
 * - Event callbacks (onPlay, onPause, onEnd)
 */

import { useState, useRef, useCallback, useEffect } from 'react'

export interface AudioPlayerState {
  isPlaying: boolean
  isPaused: boolean
  duration: number // seconds
  currentTime: number // seconds
  volume: number // 0-1
  error: string | null
}

export interface UseAudioPlayerReturn {
  state: AudioPlayerState
  playAudio: (audioBlob: Blob) => Promise<void>
  playAudioUrl: (url: string) => Promise<void>
  pause: () => void
  resume: () => void
  stop: () => void
  setVolume: (volume: number) => void
  seek: (time: number) => void
}

export interface UseAudioPlayerOptions {
  onPlay?: () => void
  onPause?: () => void
  onEnd?: () => void
  onError?: (error: Error) => void
  autoPlay?: boolean
}

/**
 * Hook để phát audio (TTS output)
 */
export function useAudioPlayer(options: UseAudioPlayerOptions = {}): UseAudioPlayerReturn {
  const {
    onPlay,
    onPause,
    onEnd,
    onError,
    autoPlay = true
  } = options

  const [state, setState] = useState<AudioPlayerState>({
    isPlaying: false,
    isPaused: false,
    duration: 0,
    currentTime: 0,
    volume: 1.0,
    error: null
  })

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const progressIntervalRef = useRef<number | null>(null)

  /**
   * Cleanup audio element và object URL
   */
  const cleanup = useCallback(() => {
    // Clear progress interval
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current)
      progressIntervalRef.current = null
    }

    // Stop and cleanup audio
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current.src = ''
      audioRef.current = null
    }

    // Revoke object URL để giải phóng memory
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }, [])

  /**
   * Setup audio element với các event handlers
   */
  const setupAudio = useCallback((audio: HTMLAudioElement) => {
    audio.volume = state.volume

    // Event: có thể play (metadata đã load)
    audio.oncanplay = () => {
      setState(prev => ({
        ...prev,
        duration: audio.duration || 0,
        error: null
      }))
    }

    // Event: bắt đầu play
    audio.onplay = () => {
      setState(prev => ({ ...prev, isPlaying: true, isPaused: false }))

      // Track progress
      progressIntervalRef.current = window.setInterval(() => {
        if (audioRef.current) {
          setState(prev => ({
            ...prev,
            currentTime: audioRef.current?.currentTime || 0
          }))
        }
      }, 100)

      onPlay?.()
    }

    // Event: pause
    audio.onpause = () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
        progressIntervalRef.current = null
      }
      setState(prev => ({ ...prev, isPlaying: false, isPaused: true }))
      onPause?.()
    }

    // Event: kết thúc phát
    audio.onended = () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
        progressIntervalRef.current = null
      }
      setState(prev => ({
        ...prev,
        isPlaying: false,
        isPaused: false,
        currentTime: 0
      }))
      onEnd?.()
    }

    // Event: lỗi
    audio.onerror = () => {
      const error = new Error(audio.error?.message || 'Audio playback error')
      setState(prev => ({
        ...prev,
        isPlaying: false,
        error: error.message
      }))
      onError?.(error)
    }
  }, [state.volume, onPlay, onPause, onEnd, onError])

  /**
   * Play audio từ Blob (server TTS response)
   */
  const playAudio = useCallback(async (audioBlob: Blob) => {
    try {
      // Cleanup audio cũ nếu có
      cleanup()

      // Tạo object URL từ blob
      const objectUrl = URL.createObjectURL(audioBlob)
      objectUrlRef.current = objectUrl

      // Tạo audio element mới
      const audio = new Audio(objectUrl)
      audioRef.current = audio

      setupAudio(audio)

      // Auto play nếu được bật
      if (autoPlay) {
        try {
          await audio.play()
        } catch (error: any) {
          // Browser có thể block autoplay, cần user interaction trước
          if (error.name === 'NotAllowedError') {
            console.warn('Autoplay bị chặn bởi browser. Cần user interaction để phát audio.')
            setState(prev => ({
              ...prev,
              error: 'Nhấn vào đây để nghe'
            }))
          } else {
            throw error
          }
        }
      }

    } catch (error: any) {
      console.error('Lỗi khi phát audio:', error)
      setState(prev => ({
        ...prev,
        error: error.message || 'Không thể phát audio'
      }))
      onError?.(error)
    }
  }, [autoPlay, cleanup, setupAudio, onError])

  /**
   * Play audio từ URL
   */
  const playAudioUrl = useCallback(async (url: string) => {
    try {
      cleanup()

      const audio = new Audio(url)
      audioRef.current = audio

      setupAudio(audio)

      if (autoPlay) {
        await audio.play()
      }

    } catch (error: any) {
      console.error('Lỗi khi phát audio từ URL:', error)
      setState(prev => ({
        ...prev,
        error: error.message || 'Không thể phát audio'
      }))
      onError?.(error)
    }
  }, [autoPlay, cleanup, setupAudio, onError])

  /**
   * Pause audio
   */
  const pause = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause()
    }
  }, [])

  /**
   * Resume audio sau khi pause
   */
  const resume = useCallback(async () => {
    if (audioRef.current && audioRef.current.paused) {
      try {
        await audioRef.current.play()
      } catch (error: any) {
        console.error('Lỗi khi resume audio:', error)
        setState(prev => ({
          ...prev,
          error: error.message
        }))
      }
    }
  }, [])

  /**
   * Stop audio hoàn toàn
   */
  const stop = useCallback(() => {
    cleanup()
    setState(prev => ({
      ...prev,
      isPlaying: false,
      isPaused: false,
      currentTime: 0,
      duration: 0
    }))
  }, [cleanup])

  /**
   * Set volume (0.0 - 1.0)
   */
  const setVolume = useCallback((volume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, volume))
    setState(prev => ({ ...prev, volume: clampedVolume }))

    if (audioRef.current) {
      audioRef.current.volume = clampedVolume
    }
  }, [])

  /**
   * Seek tới vị trí cụ thể (seconds)
   */
  const seek = useCallback((time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.max(0, Math.min(time, audioRef.current.duration))
    }
  }, [])

  /**
   * Cleanup khi component unmount
   */
  useEffect(() => {
    return () => {
      cleanup()
    }
  }, [cleanup])

  return {
    state,
    playAudio,
    playAudioUrl,
    pause,
    resume,
    stop,
    setVolume,
    seek
  }
}
