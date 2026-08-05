import { computed, nextTick, ref, shallowReactive, watch, type ComputedRef } from "vue"

type TableRef<T> = {
  clearSelection?: () => void
  toggleRowSelection?: (row: T, selected?: boolean) => void
}

export function useCrossPageTableSelection<T>(options: {
  tableRef: { value: TableRef<T> | null | undefined }
  rowKey: string | ((row: T) => string | number)
  pageData: ComputedRef<T[]>
  watchSources?: Array<() => any>
}) {
  const { tableRef, rowKey, pageData, watchSources = [] } = options

  const syncing = ref(false)
  const selectedRowMap = shallowReactive(new Map<string, T>())

  const getKey = (row: T) => {
    const key = typeof rowKey === "function" ? rowKey(row) : (row as any)?.[rowKey]
    return String(key ?? "")
  }

  const selectedRows = computed(() => Array.from(selectedRowMap.values()))
  const selectedKeys = computed(() => Array.from(selectedRowMap.keys()))
  const selectedCount = computed(() => selectedRowMap.size)

  const clearSelection = () => {
    selectedRowMap.clear()
    tableRef.value?.clearSelection?.()
  }

  const syncSelection = async () => {
    syncing.value = true
    await nextTick()
    tableRef.value?.clearSelection?.()
    pageData.value.forEach((row) => {
      const key = getKey(row)
      selectedRowMap.has(key) && tableRef.value?.toggleRowSelection?.(row, true)
    })
    syncing.value = false
  }

  const handleSelectionChange = (selection: T[]) => {
    if (syncing.value) return
    const selectedKeySet = new Set(selection.map(getKey))
    pageData.value.forEach((row) => {
      const key = getKey(row)
      selectedKeySet.has(key) ? selectedRowMap.set(key, row) : selectedRowMap.delete(key)
    })
  }

  const removeKeys = (keys: Array<string | number>) => {
    keys.forEach((k) => selectedRowMap.delete(String(k)))
  }

  watch(watchSources, syncSelection)

  return {
    syncing,
    selectedRowMap,
    selectedRows,
    selectedKeys,
    selectedCount,
    getKey,
    clearSelection,
    syncSelection,
    handleSelectionChange,
    removeKeys
  }
}
