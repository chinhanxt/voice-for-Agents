import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'

export type UIContextType =
  | 'selection_click'
  | 'text_highlight'
  | 'field_focus'
  | 'hover'
  | null

export interface ActiveContext {
  type: UIContextType
  timestamp: number
  // For selection_click
  entity?: string
  id?: string | number
  label?: string
  raw_data?: any
  clicked_column?: string
  clicked_value?: string
  // For text_highlight
  text?: string
  source_element?: string
  // For field_focus
  field_name?: string
  current_value?: string
  related_entity?: any
  // For hover
  confidence?: 'low' | 'medium' | 'high'
}

export interface UIContextState {
  current_page: string
  active_context: ActiveContext | null
}

interface UIContextProviderProps {
  children: React.ReactNode
}

interface UIContextValue {
  contextState: UIContextState
  updateContext: (context: Partial<ActiveContext>) => void
  clearContext: () => void
  setCurrentPage: (page: string) => void
}

const UIContext = createContext<UIContextValue | undefined>(undefined)

const CONTEXT_EXPIRY_MS = 30000 // 30 seconds

export function UIContextProvider({ children }: UIContextProviderProps) {
  const [contextState, setContextState] = useState<UIContextState>({
    current_page: window.location.pathname,
    active_context: null
  })

  const expiryTimerRef = useRef<number | null>(null)

  // Clear expired context
  const clearExpiredContext = useCallback(() => {
    setContextState(prev => {
      if (prev.active_context && Date.now() - prev.active_context.timestamp > CONTEXT_EXPIRY_MS) {
        console.log('🧹 Context expired, clearing...')
        return { ...prev, active_context: null }
      }
      return prev
    })
  }, [])

  // Set up expiry timer
  useEffect(() => {
    if (contextState.active_context) {
      if (expiryTimerRef.current) {
        clearTimeout(expiryTimerRef.current)
      }

      expiryTimerRef.current = window.setTimeout(() => {
        clearExpiredContext()
      }, CONTEXT_EXPIRY_MS)
    }

    return () => {
      if (expiryTimerRef.current) {
        clearTimeout(expiryTimerRef.current)
      }
    }
  }, [contextState.active_context, clearExpiredContext])

  const updateContext = useCallback((context: Partial<ActiveContext>) => {
    const newContext: ActiveContext = {
      type: context.type || null,
      timestamp: Date.now(),
      ...context
    }

    console.log('🎯 Context updated:', newContext)

    setContextState(prev => ({
      ...prev,
      active_context: newContext
    }))
  }, [])

  const clearContext = useCallback(() => {
    console.log('🧹 Manually clearing context')
    setContextState(prev => ({ ...prev, active_context: null }))
  }, [])

  const setCurrentPage = useCallback((page: string) => {
    console.log('📄 Page changed:', page)
    setContextState(prev => ({ ...prev, current_page: page }))
  }, [])

  // Track route changes
  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPage(window.location.pathname)
    }

    window.addEventListener('popstate', handleLocationChange)
    return () => window.removeEventListener('popstate', handleLocationChange)
  }, [setCurrentPage])

  // Track text selection globally
  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection()
      if (!selection) return

      const selectedText = selection.toString().trim()

      if (selectedText && selectedText.length > 3) {
        // Find the source element
        const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null
        const sourceElement = range?.commonAncestorContainer?.parentElement
        const sourceInfo = sourceElement?.closest('[data-context-source]')?.getAttribute('data-context-source')
          || sourceElement?.closest('[class*="admin"]')?.className
          || 'unknown'

        updateContext({
          type: 'text_highlight',
          text: selectedText,
          source_element: sourceInfo
        })
      } else if (selectedText.length === 0 && contextState.active_context?.type === 'text_highlight') {
        // Text was deselected
        clearContext()
      }
    }

    document.addEventListener('selectionchange', handleSelectionChange)
    return () => document.removeEventListener('selectionchange', handleSelectionChange)
  }, [updateContext, clearContext, contextState.active_context])

  const value: UIContextValue = {
    contextState,
    updateContext,
    clearContext,
    setCurrentPage
  }

  return (
    <UIContext.Provider value={value}>
      {children}
    </UIContext.Provider>
  )
}

export function useUIContext() {
  const context = useContext(UIContext)
  if (!context) {
    throw new Error('useUIContext must be used within UIContextProvider')
  }
  return context
}

// Helper to format context for AI prompt
export function formatContextForAI(contextState: UIContextState): string {
  const lines: string[] = []

  lines.push('[Ngữ cảnh hệ thống — không đọc to phần này khi trả lời]')
  lines.push(`Trang hiện tại: ${contextState.current_page}`)

  if (contextState.active_context) {
    const ctx = contextState.active_context

    switch (ctx.type) {
      case 'selection_click':
        if (ctx.entity && ctx.label) {
          const details = ctx.raw_data
            ? Object.entries(ctx.raw_data)
                .filter(([k]) => !['id', 'created_at', 'updated_at'].includes(k))
                .map(([k, v]) => `${k}: ${v}`)
                .join(', ')
            : ''
          lines.push(`Người dùng đang chọn: ${ctx.entity} "${ctx.label}" (ID: ${ctx.id})${details ? ` - ${details}` : ''}`)
          if (ctx.clicked_column && ctx.clicked_value) {
            lines.push(`Người dùng click cụ thể vào cột "${ctx.clicked_column}" với giá trị là "${ctx.clicked_value}"`)
          }
        }
        break

      case 'text_highlight':
        if (ctx.text) {
          lines.push(`Người dùng đã bôi đen text: "${ctx.text.substring(0, 200)}${ctx.text.length > 200 ? '...' : ''}"`)
          if (ctx.source_element) {
            lines.push(`Nguồn: ${ctx.source_element}`)
          }
        }
        break

      case 'field_focus':
        if (ctx.field_name) {
          lines.push(`Người dùng đang focus vào field: ${ctx.field_name}${ctx.current_value ? ` (giá trị hiện tại: ${ctx.current_value})` : ''}`)
          if (ctx.related_entity) {
            lines.push(`Liên quan tới: ${JSON.stringify(ctx.related_entity)}`)
          }
        }
        break

      case 'hover':
        if (ctx.entity && ctx.label) {
          lines.push(`Người dùng đang hover qua: ${ctx.entity} "${ctx.label}" (độ tin cậy: ${ctx.confidence || 'low'})`)
        }
        break
    }
  }

  lines.push('[Hết ngữ cảnh]\n')

  return lines.join('\n')
}
