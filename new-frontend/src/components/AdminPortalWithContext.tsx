import { useEffect } from 'react'
import { useUIContext } from '../contexts/UIContextProvider'
import AdminPortalBase from '../AdminPortal'

/**
 * Wrapper for AdminPortal that adds UI context tracking
 * This component intercepts clicks and focus events to update the global UI context
 */
export default function AdminPortalWithContext() {
  const { updateContext } = useUIContext()

  useEffect(() => {
    // Add global click handler for table rows
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement

      // Check if click is on a table row
      const row = target.closest('tr[data-entity]')
      if (row) {
        const entity = row.getAttribute('data-entity')
        const id = row.getAttribute('data-id')
        const label = row.getAttribute('data-label')

        if (entity && id && label) {
          // Extract all data attributes as raw_data
          const rawData: Record<string, any> = {}
          Array.from(row.attributes).forEach(attr => {
            if (attr.name.startsWith('data-') && !['data-entity', 'data-id', 'data-label'].includes(attr.name)) {
              const key = attr.name.replace('data-', '').replace(/-/g, '_')
              rawData[key] = attr.value
            }
          })

          // Find clicked cell info
          const td = target.closest('td')
          let clickedColumn: string | undefined = undefined
          let clickedValue: string | undefined = undefined

          if (td) {
            const table = target.closest('table')
            if (table) {
              const headers = Array.from(table.querySelectorAll('thead th'))
              const colIndex = Array.from(td.parentNode?.children || []).indexOf(td)
              if (colIndex !== -1 && headers[colIndex]) {
                clickedColumn = headers[colIndex].textContent?.trim() || undefined
              }
            }
            clickedValue = td.textContent?.trim() || undefined
          }

          updateContext({
            type: 'selection_click',
            entity,
            id,
            label,
            raw_data: Object.keys(rawData).length > 0 ? rawData : undefined,
            clicked_column: clickedColumn,
            clicked_value: clickedValue
          })

          console.log(`🎯 Selected ${entity}: ${label} (${id}) - Clicked Cell: [${clickedColumn}: ${clickedValue}]`)
        }
      }
    }

    // Add global focus handler for input fields
    const handleFocus = (e: FocusEvent) => {
      const target = e.target as HTMLElement

      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        const fieldName = target.getAttribute('name') || target.getAttribute('id') || 'unknown'
        const currentValue = (target as HTMLInputElement).value

        // Try to find related entity context
        const relatedRow = target.closest('tr[data-entity]')
        let relatedEntity: any = undefined

        if (relatedRow) {
          const rawData: Record<string, any> = {}
          Array.from(relatedRow.attributes).forEach(attr => {
            if (attr.name.startsWith('data-') && !['data-entity', 'data-id', 'data-label'].includes(attr.name)) {
              const key = attr.name.replace('data-', '').replace(/-/g, '_')
              rawData[key] = attr.value
            }
          })

          relatedEntity = {
            entity: relatedRow.getAttribute('data-entity'),
            id: relatedRow.getAttribute('data-id'),
            label: relatedRow.getAttribute('data-label'),
            ...rawData
          }
        }

        updateContext({
          type: 'field_focus',
          field_name: fieldName,
          current_value: currentValue,
          related_entity: relatedEntity
        })

        console.log(`🎯 Focused on field: ${fieldName} = "${currentValue}"`)
      }
    }

    // Attach listeners
    document.addEventListener('click', handleClick, true) // Use capture phase
    document.addEventListener('focusin', handleFocus, true)

    return () => {
      document.removeEventListener('click', handleClick, true)
      document.removeEventListener('focusin', handleFocus, true)
    }
  }, [updateContext])

  return <AdminPortalBase />
}
