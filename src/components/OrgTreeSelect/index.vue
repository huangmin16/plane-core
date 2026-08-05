<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue"
import AsyncSearchTree from "@/components/AsyncSearchTree/index.vue"
import type { AsyncTreeKey, AsyncTreeRequest } from "@/components/AsyncSearchTree/types"

type AnyRecord = Record<string, any>

interface Props<TNode extends AnyRecord = AnyRecord> {
  modelValue: string
  request: AsyncTreeRequest<TNode>
  rootParentId?: AsyncTreeKey | null
  placeholder?: string
  valueKey?: string
  labelKey?: string
  searchPlaceholder?: string
  width?: string
  clearable?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  rootParentId: null,
  placeholder: "请选择",
  valueKey: "label",
  labelKey: "label",
  searchPlaceholder: "搜索机构",
  width: "180px",
  clearable: true,
  disabled: false
})

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void
  (e: "change", value: string, node: AnyRecord): void
}>()

const visible = ref(false)
const inputRef = ref<any>(null)
const contentRef = ref<HTMLElement | null>(null)
const popoverWidth = ref<number>(320)
let resizeObserver: ResizeObserver | null = null
const maxHeight = ref<number>(Math.max(240, window.innerHeight - 32))

const updatePopoverWidth = () => {
  const margin = 16
  const minWidth = 320
  const viewport = window.innerWidth
  const maxAllowed = Math.max(minWidth, viewport - margin * 2)

  const el = contentRef.value
  if (!el) {
    popoverWidth.value = Math.min(maxAllowed, minWidth)
    return
  }

  const next = Math.ceil(el.scrollWidth) + 24
  popoverWidth.value = Math.max(minWidth, Math.min(maxAllowed, next))
}

const updateMaxHeight = () => {
  const margin = 16
  const minHeight = 240
  const viewport = window.innerHeight
  const maxAllowed = Math.max(minHeight, viewport - margin * 2)

  const el = inputRef.value?.$el as HTMLElement | undefined
  if (!el) {
    maxHeight.value = maxAllowed
    return
  }

  const rect = el.getBoundingClientRect()
  const available = viewport - rect.bottom - margin
  const next = Math.max(minHeight, Math.min(maxAllowed, Math.floor(available)))
  maxHeight.value = next
}

const handleResize = () => {
  if (!visible.value) return
  updateMaxHeight()
  updatePopoverWidth()
}

watch(visible, async (val) => {
  if (!val) {
    window.removeEventListener("resize", handleResize)
    resizeObserver?.disconnect()
    return
  }
  await nextTick()
  updateMaxHeight()
  updatePopoverWidth()
  window.addEventListener("resize", handleResize)
  if (!resizeObserver && typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => updatePopoverWidth())
  }
  contentRef.value && resizeObserver?.observe(contentRef.value)
})

onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize)
  resizeObserver?.disconnect()
})

const displayValue = computed(() => props.modelValue)

const handleClear = () => {
  emit("update:modelValue", "")
}

const handleNodeClick = (node: AnyRecord) => {
  const nextValue = String(node?.[props.valueKey] ?? "")
  emit("update:modelValue", nextValue)
  emit("change", nextValue, node)
  visible.value = false
}
</script>

<template>
  <el-popover
    v-model:visible="visible"
    placement="bottom-start"
    trigger="click"
    :width="popoverWidth"
    popper-class="org-tree-select__popper"
    :disabled="disabled"
  >
    <el-scrollbar :max-height="maxHeight" style="padding: 12px">
      <div ref="contentRef" style="display: inline-block">
        <AsyncSearchTree
          :request="request"
          :root-parent-id="rootParentId"
          :search-placeholder="searchPlaceholder"
          :load-on-click="true"
          @node-click="handleNodeClick"
        />
      </div>
    </el-scrollbar>
    <template #reference>
      <el-input
        ref="inputRef"
        :model-value="displayValue"
        readonly
        :placeholder="placeholder"
        :clearable="clearable"
        :disabled="disabled"
        :style="{ width }"
        @clear="handleClear"
      />
    </template>
  </el-popover>
</template>

<style lang="scss">
.org-tree-select__popper {
  padding: 0;
}
</style>
