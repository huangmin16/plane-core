<script lang="ts" setup>
import { computed, onBeforeUnmount, ref } from "vue"
import { Search } from "@element-plus/icons-vue"
import { ElMessage } from "element-plus"
import { debounce } from "lodash-es"
import type { AsyncTreeKey, AsyncTreeRequest } from "./types"

type AnyRecord = Record<string, any>

interface Props<TNode extends AnyRecord = AnyRecord> {
  request: AsyncTreeRequest<TNode>
  rootParentId?: AsyncTreeKey | null
  nodeKey?: string
  labelKey?: string
  childrenKey?: string
  hasChildrenKey?: string
  showSearch?: boolean
  searchPlaceholder?: string
  debounceMs?: number
  expandOnClickNode?: boolean
  highlightCurrent?: boolean
  defaultExpandedKeys?: AsyncTreeKey[]
  loadOnClick?: boolean
  showErrorMessage?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  rootParentId: null,
  nodeKey: "id",
  labelKey: "label",
  childrenKey: "children",
  hasChildrenKey: "hasChildren",
  showSearch: true,
  searchPlaceholder: "请输入关键字搜索",
  debounceMs: 300,
  expandOnClickNode: false,
  highlightCurrent: true,
  defaultExpandedKeys: () => [],
  loadOnClick: true,
  showErrorMessage: true
})

const emit = defineEmits<{
  (e: "node-click", data: AnyRecord): void
  (e: "loaded", list: AnyRecord[]): void
}>()

const keyword = ref("")
const treeKey = ref(0)
const rootLoading = ref(false)

const prefetchChildrenMap = new Map<AsyncTreeKey, AnyRecord[]>()
const abortMap = new Map<string, AbortController>()

const getKey = (data: AnyRecord) => data?.[props.nodeKey] as AsyncTreeKey

const hasChildren = (data: AnyRecord) => {
  const key = getKey(data)
  const flag = data?.[props.hasChildrenKey]
  if (flag === false) return false
  if (flag === true) return true
  if (prefetchChildrenMap.has(key)) return true
  return true
}

const normalizeList = (list: AnyRecord[]) => {
  const next = list.map((item) => {
    const key = item?.[props.nodeKey] as AsyncTreeKey
    const children = item?.[props.childrenKey] as AnyRecord[] | undefined

    const cloned: AnyRecord = { ...item }
    if (Array.isArray(children)) {
      children.length > 0 && prefetchChildrenMap.set(key, children)
      if (!(props.hasChildrenKey in cloned)) {
        cloned[props.hasChildrenKey] = children.length > 0
      }
    } else if (!(props.hasChildrenKey in cloned)) {
      cloned[props.hasChildrenKey] = true
    }
    delete cloned[props.childrenKey]
    return cloned
  })

  emit("loaded", next)
  return next
}

const treeProps = computed(() => {
  return {
    label: props.labelKey,
    children: props.childrenKey,
    isLeaf: (data: AnyRecord) => !hasChildren(data)
  }
})

const reload = () => {
  abortMap.forEach((c) => c.abort())
  abortMap.clear()
  prefetchChildrenMap.clear()
  treeKey.value += 1
}

const triggerReload = debounce(reload, props.debounceMs)

const handleSearchInput = () => {
  triggerReload()
}

const loadNode = (node: any, resolve: (data: AnyRecord[]) => void) => {
  const isRoot = node.level === 0
  const parentId = isRoot ? props.rootParentId : (node.data?.[props.nodeKey] as AsyncTreeKey)
  const abortKey = String(parentId ?? "__root__")

  if (!isRoot) {
    const parentKey = node.data?.[props.nodeKey] as AsyncTreeKey
    const cached = prefetchChildrenMap.get(parentKey)
    if (cached) {
      prefetchChildrenMap.delete(parentKey)
      resolve(normalizeList(cached))
      return
    }
  }

  isRoot && (rootLoading.value = true)
  abortMap.get(abortKey)?.abort()
  const controller = new AbortController()
  abortMap.set(abortKey, controller)
  props
    .request({
      parentId,
      keyword: keyword.value || undefined,
      signal: controller.signal,
      cancelToken: controller.signal
    })
    .then((list) => {
      const normalized = normalizeList(list || [])
      if (!isRoot && normalized.length === 0) {
        node.data[props.hasChildrenKey] = false
      }
      resolve(normalized)
    })
    .catch(() => {
      props.showErrorMessage && ElMessage.error("加载失败")
      resolve([])
    })
    .finally(() => {
      abortMap.get(abortKey) === controller && abortMap.delete(abortKey)
      isRoot && (rootLoading.value = false)
    })
}

const handleNodeClick = (data: AnyRecord, node: any) => {
  emit("node-click", data)
  if (props.loadOnClick) {
    node?.expand?.()
  }
}

defineExpose({ reload })

onBeforeUnmount(() => {
  abortMap.forEach((c) => c.abort())
  abortMap.clear()
})
</script>

<template>
  <div class="async-search-tree">
    <el-input
      v-if="showSearch"
      v-model="keyword"
      clearable
      :prefix-icon="Search"
      :placeholder="searchPlaceholder"
      @input="handleSearchInput"
      @clear="reload"
    />

    <div class="tree" v-loading="rootLoading">
      <el-tree
        :key="treeKey"
        lazy
        :load="loadNode"
        :data="[]"
        :props="treeProps"
        :node-key="nodeKey"
        :expand-on-click-node="expandOnClickNode"
        :highlight-current="highlightCurrent"
        :default-expanded-keys="defaultExpandedKeys"
        @node-click="handleNodeClick"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.async-search-tree {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tree {
  min-height: 200px;
}
</style>
