<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns, getDaysInMonth, orgOptions, formatParamValue } from "./config"
import type { ParamItem } from "./config"
import dayjs from "dayjs"

defineOptions({
  name: "ParamManagement"
})

const paramTypeOptions = [
  { label: "开关控制", value: "switch" },
  { label: "日期选择", value: "month_date" },
  { label: "下拉多选", value: "multi_select" },
  { label: "文本输入", value: "text" },
  { label: "JSON输入", value: "json" }
]

const searchForm = ref({
  paramName: "",
  paramType: ""
})

const searchFormItems: any[] = [
  { type: "input", label: "参数名称", prop: "paramName" },
  { type: "select", label: "参数类型", prop: "paramType", options: paramTypeOptions }
]

const currentMonth = new Date().getMonth() + 1

const tableData = ref<ParamItem[]>([
  {
    id: 1,
    paramCode: "TAXI_ORG_ENABLE",
    paramName: "核算主体打车配置",
    paramType: "multi_select",
    paramValue: { orgList: ["ORG001", "ORG002", "ORG004"] },
    description: "配置哪些核算主体可以使用打车服务",
    updateTime: "2024-01-15 10:00:00",
    updater: "admin"
  },
  {
    id: 2,
    paramCode: "MOBILE_TRAIN_ENABLE",
    paramName: "移动端火车放开",
    paramType: "switch",
    paramValue: { enabled: false },
    description: "控制移动端是否可以使用火车服务",
    updateTime: "2024-01-14 15:30:00",
    updater: "admin"
  },
  {
    id: 3,
    paramCode: "RECONCILIATION_DEADLINE",
    paramName: "对账截止日期",
    paramType: "month_date",
    paramValue: { month: currentMonth, day: 31 },
    description: "配置当前对账周期的截止日期",
    updateTime: "2024-01-16 09:00:00",
    updater: "admin"
  }
])

const filteredData = computed(() => {
  let result = tableData.value
  if (searchForm.value.paramName) {
    result = result.filter((item) => item.paramName.includes(searchForm.value.paramName))
  }
  if (searchForm.value.paramType) {
    result = result.filter((item) => item.paramType === searchForm.value.paramType)
  }
  return result
})

const paginationData = reactive({
  total: tableData.value.length,
  currentPage: 1,
  pageSize: 10
})

const handleSearch = () => {}
const handleReset = () => {
  searchForm.value = { paramName: "", paramType: "" }
  handleSearch()
}

const handleSizeChange = (val: number) => {
  paginationData.pageSize = val
}
const handleCurrentChange = (val: number) => {
  paginationData.currentPage = val
}

const editDialogVisible = ref(false)
const dialogMode = ref<"add" | "edit">("add")
const currentParam = ref<ParamItem | null>(null)
const tempParamValueStr = ref("{}")
const tempParamValueValid = computed(() => {
  try {
    JSON.parse(tempParamValueStr.value)
    return true
  } catch {
    return false
  }
})

const formData = ref<Record<string, any>>({})
const currentYear = new Date().getFullYear()

const paramTypeLabels: Record<string, string> = {
  switch: "开关控制",
  month_date: "日期选择",
  multi_select: "下拉多选",
  text: "文本输入",
  json: "JSON输入"
}

const nextId = ref(4)

const handleAdd = () => {
  dialogMode.value = "add"
  currentParam.value = {
    id: 0,
    paramCode: "",
    paramName: "",
    paramType: "switch",
    paramValue: {},
    description: "",
    updateTime: "",
    updater: ""
  }
  formData.value = { enabled: false }
  tempParamValueStr.value = "{}"
  editDialogVisible.value = true
}

const handleParamTypeChange = (val: string) => {
  if (!currentParam.value) return
  if (val === "switch") {
    formData.value = { enabled: false }
  } else if (val === "month_date") {
    formData.value = { month: currentMonth, day: getDaysInMonth(currentYear, currentMonth) }
  } else if (val === "multi_select") {
    formData.value = { orgList: [] }
  } else if (val === "text") {
    formData.value = { text: "" }
  } else {
    formData.value = {}
  }
  tempParamValueStr.value = "{}"
}

watch(
  () => currentParam.value?.paramType,
  (newType) => {
    if (!currentParam.value) return
    if (newType === "switch") {
      formData.value = { enabled: currentParam.value.paramValue.enabled ?? false }
    } else if (newType === "month_date") {
      formData.value = {
        month: currentParam.value.paramValue.month ?? 1,
        day: currentParam.value.paramValue.day ?? 31
      }
    } else if (newType === "multi_select") {
      formData.value = { orgList: [...(currentParam.value.paramValue.orgList ?? [])] }
    } else if (newType === "text") {
      formData.value = { text: currentParam.value.paramValue.text ?? "" }
    } else {
      formData.value = {}
    }
  },
  { immediate: true }
)

const handleEdit = (row: ParamItem) => {
  dialogMode.value = "edit"
  currentParam.value = { ...row }
  tempParamValueStr.value = JSON.stringify(row.paramValue, null, 2)
  editDialogVisible.value = true
}

const handleDelete = (row: ParamItem) => {
  ElMessageBox.confirm(`确认删除参数「${row.paramName}」？`, "提示", {
    type: "warning"
  }).then(() => {
    tableData.value = tableData.value.filter((item) => item.id !== row.id)
    ElMessage.success("删除成功")
  })
}

const saveParam = () => {
  if (!currentParam.value) return

  let parsedValue: Record<string, any>

  if (dialogMode.value === "add") {
    if (currentParam.value.paramType === "switch") {
      parsedValue = { enabled: formData.value.enabled }
    } else if (currentParam.value.paramType === "month_date") {
      parsedValue = { month: formData.value.month, day: formData.value.day }
    } else if (currentParam.value.paramType === "multi_select") {
      parsedValue = { orgList: [...(formData.value.orgList ?? [])] }
    } else if (currentParam.value.paramType === "text") {
      parsedValue = { text: formData.value.text ?? "" }
    } else {
      try {
        parsedValue = JSON.parse(tempParamValueStr.value)
      } catch {
        ElMessage.error("参数值JSON格式不正确")
        return
      }
    }
    if (!currentParam.value.paramCode?.trim()) {
      ElMessage.error("参数编码不能为空")
      return
    }
    if (!currentParam.value.paramName?.trim()) {
      ElMessage.error("参数名称不能为空")
      return
    }
    const now = dayjs().format("YYYY-MM-DD HH:mm:ss")
    tableData.value.push({
      ...currentParam.value,
      id: nextId.value++,
      paramValue: parsedValue,
      description: currentParam.value.description?.trim() || "",
      updateTime: now,
      updater: "admin"
    })
  } else {
    if (currentParam.value.paramType === "switch") {
      parsedValue = { enabled: formData.value.enabled }
    } else if (currentParam.value.paramType === "month_date") {
      parsedValue = { month: formData.value.month, day: formData.value.day }
    } else if (currentParam.value.paramType === "multi_select") {
      parsedValue = { orgList: [...formData.value.orgList] }
    } else if (currentParam.value.paramType === "text") {
      parsedValue = { text: formData.value.text ?? "" }
    } else {
      try {
        parsedValue = JSON.parse(tempParamValueStr.value)
      } catch {
        ElMessage.error("参数值JSON格式不正确")
        return
      }
    }
    const now = dayjs().format("YYYY-MM-DD HH:mm:ss")
    tableData.value = tableData.value.map((item) =>
      item.id === currentParam.value?.id
        ? {
            ...item,
            paramValue: parsedValue,
            description: currentParam.value.description?.trim() || "",
            updateTime: now,
            updater: "admin"
          }
        : item
    )
  }

  ElMessage.success("保存成功")
  editDialogVisible.value = false
}
</script>

<template>
  <div class="app-container">
    <el-card shadow="never" class="search-wrapper">
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <el-card shadow="never" class="table-wrapper">
      <div style="margin-bottom: 16px">
        <el-button type="primary" @click="handleAdd">新增</el-button>
      </div>
      <el-table :data="filteredData" border stripe>
        <el-table-column
          v-for="col in tableColumns"
          :key="col.prop"
          :prop="col.prop"
          :label="col.label"
          :align="col.align"
          :width="col.width"
          :show-overflow-tooltip="col.showOverflowTooltip"
        >
          <template v-if="col.prop === 'paramType'" #default="scope">
            {{ paramTypeLabels[scope.row.paramType] ?? scope.row.paramType }}
          </template>
        </el-table-column>
        <el-table-column label="参数值" align="left" min-width="300">
          <template #default="scope">
            <span>{{ formatParamValue(scope.row.paramType, scope.row.paramValue) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="150" align="center">
          <template #default="scope">
            <el-button type="primary" link @click="handleEdit(scope.row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(scope.row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-container">
        <el-pagination
          v-model:current-page="paginationData.currentPage"
          v-model:page-size="paginationData.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="paginationData.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </el-card>

    <el-dialog v-model="editDialogVisible" :title="dialogMode === 'add' ? '新增参数' : '编辑参数'" width="700px">
      <el-form v-if="currentParam" label-width="140px">
        <el-form-item label="参数编码">
          <el-input v-model="currentParam.paramCode" :disabled="dialogMode === 'edit'" placeholder="请输入参数编码" />
        </el-form-item>
        <el-form-item label="参数名称">
          <el-input v-model="currentParam.paramName" :disabled="dialogMode === 'edit'" placeholder="请输入参数名称" />
        </el-form-item>
        <el-form-item label="参数类型">
          <el-select
            v-model="currentParam.paramType"
            :disabled="dialogMode === 'edit'"
            placeholder="请选择参数类型"
            @change="handleParamTypeChange"
          >
            <el-option v-for="item in paramTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>

        <el-form-item label="参数值">
          <div v-if="currentParam.paramType === 'switch'" class="switch-wrapper">
            <el-switch v-model="formData.enabled" active-text="开启" inactive-text="关闭" />
            <span class="switch-status">{{ formData.enabled ? "已开启" : "已关闭" }}</span>
          </div>

          <div v-else-if="currentParam.paramType === 'month_date'">
            <el-select v-model="formData.day" style="width: 120px">
              <el-option
                v-for="d in getDaysInMonth(currentYear, currentMonth)"
                :key="d"
                :label="`${d}日`"
                :value="d"
                :disabled="d < 20"
              />
            </el-select>
          </div>

          <div v-else-if="currentParam.paramType === 'multi_select'" style="width: 100%">
            <el-select
              v-model="formData.orgList"
              multiple
              collapse-tags
              collapse-tags-tooltip
              placeholder="请选择核算主体"
              style="width: 100%"
            >
              <el-option v-for="item in orgOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </div>

          <div v-else-if="currentParam.paramType === 'text'" style="width: 100%">
            <el-input v-model="formData.text" placeholder="请输入文本内容" />
          </div>

          <div v-else style="width: 100%">
            <el-input
              v-model="tempParamValueStr"
              type="textarea"
              :rows="8"
              placeholder="请输入JSON格式的参数值"
              :class="{ 'is-invalid': !tempParamValueValid }"
            />
            <div v-if="!tempParamValueValid" class="json-error">JSON格式不正确</div>
          </div>
        </el-form-item>

        <el-form-item label="说明">
          <el-input v-model="currentParam.description" type="textarea" :rows="3" placeholder="请输入说明" />
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="editDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="saveParam">确定</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.search-wrapper {
  margin-bottom: 20px;
  :deep(.el-card__body) {
    padding-bottom: 2px;
  }
}

.table-wrapper {
  .pagination-container {
    display: flex;
    justify-content: flex-end;
    margin-top: 20px;
  }
}

:deep(.el-textarea__inner.is-invalid) {
  border-color: var(--el-color-danger);
}

.json-error {
  color: var(--el-color-danger);
  font-size: 12px;
  margin-top: 4px;
}

.switch-wrapper {
  display: flex;
  align-items: center;
  gap: 12px;
}

.switch-status {
  color: var(--el-text-color-secondary);
  font-size: 14px;
}
</style>
