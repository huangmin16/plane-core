<script lang="ts" setup>
import { computed } from "vue"

interface OptionItem {
  label: string
  value: string | number
  disabled?: boolean
}

interface Props {
  modelValue: string | number | null
  options: OptionItem[]
  placeholder?: string
  width?: string
  clearable?: boolean
  filterable?: boolean
  disabled?: boolean
  showValueTooltip?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: "请选择",
  width: "180px",
  clearable: true,
  filterable: true,
  disabled: false,
  showValueTooltip: true
})

const emit = defineEmits<{
  (e: "update:modelValue", value: string | number | null): void
  (e: "change", value: string | number | null): void
}>()

const selectedLabel = computed(() => {
  const v = props.modelValue
  if (v === null || v === undefined || v === "") return ""
  return props.options.find((o) => o.value === v)?.label || String(v)
})
</script>

<template>
  <el-tooltip
    :disabled="!props.showValueTooltip || !selectedLabel"
    :content="selectedLabel"
    placement="top"
    popper-class="org-select-v2__tooltip"
  >
    <span class="org-select-v2__ref" :style="{ width: props.width }">
      <el-select-v2
        :model-value="props.modelValue"
        :options="props.options"
        :placeholder="props.placeholder"
        :clearable="props.clearable"
        :filterable="props.filterable"
        :disabled="props.disabled"
        style="width: 100%"
        popper-class="org-select-v2__popper"
        :fit-input-width="false"
        @update:model-value="
          (val) => {
            emit('update:modelValue', val)
            emit('change', val)
          }
        "
      />
    </span>
  </el-tooltip>
</template>

<style lang="scss">
.org-select-v2__ref {
  display: inline-block;
}

.org-select-v2__popper.el-select-dropdown {
  width: auto !important;
  min-width: max-content !important;
  max-width: calc(100vw - 40px);
}

.org-select-v2__popper .el-select-dropdown__wrap,
.org-select-v2__popper .el-scrollbar__view,
.org-select-v2__popper .el-select-dropdown__list {
  width: max-content;
  min-width: 100%;
}

.org-select-v2__popper .el-select-dropdown__item {
  width: max-content;
  min-width: 100%;
  overflow: visible;
  text-overflow: clip;
  white-space: nowrap;
}

.org-select-v2__popper .el-select-dropdown__item > span {
  overflow: visible;
  text-overflow: clip;
}

.org-select-v2__tooltip {
  width: max-content;
  max-width: calc(100vw - 40px);
  white-space: normal;
  word-break: break-word;
}
</style>
