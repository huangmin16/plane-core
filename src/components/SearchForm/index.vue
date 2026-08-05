<script lang="ts" setup>
import { ref, watch } from "vue"
import dayjs from "dayjs"
import { cloneDeep } from "lodash-es"
import { Refresh, Search } from "@element-plus/icons-vue"

interface FormItem {
  type: "input" | "select" | "date-picker" | "component"
  label: string
  prop: string
  placeholder?: string
  options?: { label: string; value: string | number }[]
  dateType?: "year" | "month" | "date" | "dates" | "week" | "datetime" | "datetimerange" | "daterange" | "monthrange"
  width?: string
  component?: any
  componentProps?: Record<string, any>
}

interface Props {
  modelValue: Record<string, any>
  formItems: FormItem[]
  hideReset?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  hideReset: false
})

const emit = defineEmits<{
  (e: "update:modelValue", value: Record<string, any>): void
  (e: "search", value: Record<string, any>): void
  (e: "reset", value: Record<string, any>): void
}>()

const formRef = ref()

const tempModel = ref<Record<string, any>>(cloneDeep(props.modelValue))

watch(
  () => props.modelValue,
  (val) => {
    tempModel.value = cloneDeep(val)
  },
  { deep: true }
)

const disableFutureMonth = (time: Date) => dayjs(time).isAfter(dayjs(), "month")

const handleSearch = () => {
  const nextModel = cloneDeep(tempModel.value)
  emit("update:modelValue", nextModel)
  emit("search", nextModel)
}

const handleReset = () => {
  const nextModel: Record<string, any> = {}
  props.formItems.forEach((item) => {
    if (item.type === "date-picker") {
      const isArrayValue = item.dateType === "dates" || (item.dateType && item.dateType.endsWith("range"))
      nextModel[item.prop] = isArrayValue ? [] : ""
      return
    }
    nextModel[item.prop] = ""
  })

  tempModel.value = cloneDeep(nextModel)
  emit("update:modelValue", cloneDeep(nextModel))
  emit("reset", cloneDeep(nextModel))
}
</script>

<template>
  <el-form ref="formRef" :model="tempModel" :inline="true">
    <el-form-item v-for="item in formItems" :key="item.prop" :label="item.label" :prop="item.prop">
      <!-- Input -->
      <el-input
        v-if="item.type === 'input'"
        v-model="tempModel[item.prop]"
        :placeholder="item.placeholder || `请输入${item.label}`"
        clearable
        :style="{ width: item.width || '180px' }"
      />

      <!-- Select -->
      <el-select
        v-else-if="item.type === 'select'"
        v-model="tempModel[item.prop]"
        :placeholder="item.placeholder || '请选择'"
        clearable
        :style="{ width: item.width || '180px' }"
      >
        <el-option v-for="opt in item.options" :key="opt.value" :label="opt.label" :value="opt.value" />
      </el-select>

      <!-- DatePicker -->
      <el-date-picker
        v-else-if="item.type === 'date-picker'"
        v-model="tempModel[item.prop]"
        :type="item.dateType || 'date'"
        :disabled-date="item.dateType === 'month' || item.dateType === 'monthrange' ? disableFutureMonth : undefined"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        :format="item.dateType === 'month' || item.dateType === 'monthrange' ? 'YYYY-MM' : 'YYYY-MM-DD'"
        :value-format="item.dateType === 'month' || item.dateType === 'monthrange' ? 'YYYY-MM' : 'YYYY-MM-DD'"
        clearable
        :style="{ width: item.width || '250px' }"
      />

      <component
        v-else-if="item.type === 'component'"
        :is="item.component"
        v-model="tempModel[item.prop]"
        v-bind="item.componentProps"
      />
    </el-form-item>

    <el-form-item>
      <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
      <el-button v-if="!hideReset" :icon="Refresh" @click="handleReset">重置</el-button>
    </el-form-item>
  </el-form>
</template>

<style lang="scss" scoped>
.el-form-item {
  margin-bottom: 18px;
}
</style>
