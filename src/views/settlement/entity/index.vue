<script setup lang="ts">
import { ref, reactive, computed, onMounted } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns, supplierOptions } from "./config"
import type { SettlementEntity } from "./config"
import EntityDialog from "./components/EntityDialog.vue"
import DataProcessDialog from "./components/DataProcessDialog.vue"

defineOptions({
  name: "SettlementEntityManagement"
})

const searchForm = ref({
  code: "",
  name: "",
  status: ""
})

const searchFormItems: any[] = [
  { type: "input", label: "主体编码", prop: "code" },
  { type: "input", label: "主体名称", prop: "name" },
  {
    type: "select",
    label: "状态",
    prop: "status",
    options: [
      { label: "全部", value: "" },
      { label: "启用", value: "active" },
      { label: "停用", value: "inactive" }
    ]
  }
]

const originalTableData = ref<SettlementEntity[]>([
  {
    id: 1,
    code: "ORG001",
    name: "集团总部",
    status: "active",
    suppliers: ["chaiyi", "ziru"],
    description: "集团总部结算主体",
    createTime: "2026-01-01 10:00:00",
    updateTime: "2026-01-15 14:30:00",
    creator: "admin",
    updater: "admin"
  },
  {
    id: 2,
    code: "ORG002",
    name: "北京分公司",
    status: "active",
    suppliers: ["chaiyi"],
    description: "北京分公司结算主体",
    createTime: "2026-01-02 09:00:00",
    updateTime: "2026-01-10 11:20:00",
    creator: "admin",
    updater: "admin"
  },
  {
    id: 3,
    code: "ORG003",
    name: "上海分公司",
    status: "active",
    suppliers: ["ziru"],
    description: "上海分公司结算主体",
    createTime: "2026-01-03 08:30:00",
    updateTime: "2026-01-12 16:45:00",
    creator: "admin",
    updater: "admin"
  }
])

const tableData = ref<SettlementEntity[]>([])

const paginationData = reactive({
  total: 0,
  currentPage: 1,
  pageSize: 10
})

const selectedRows = ref<SettlementEntity[]>([])

const entityDialogVisible = ref(false)
const entityDialogMode = ref<"add" | "edit">("add")
const currentEntity = ref<SettlementEntity | null>(null)

const dataProcessDialogVisible = ref(false)

const filteredData = computed(() => {
  let result = originalTableData.value
  if (searchForm.value.code) {
    result = result.filter((item) => item.code.includes(searchForm.value.code))
  }
  if (searchForm.value.name) {
    result = result.filter((item) => item.name.includes(searchForm.value.name))
  }
  if (searchForm.value.status) {
    result = result.filter((item) => item.status === searchForm.value.status)
  }
  return result
})

const paginatedData = computed(() => {
  const start = (paginationData.currentPage - 1) * paginationData.pageSize
  const end = start + paginationData.pageSize
  return filteredData.value.slice(start, end)
})

const handleSearch = () => {
  paginationData.currentPage = 1
  paginationData.total = filteredData.value.length
}

const handleReset = () => {
  searchForm.value = { code: "", name: "", status: "" }
  handleSearch()
}

const handleSizeChange = (val: number) => {
  paginationData.pageSize = val
  handleSearch()
}

const handleCurrentChange = (val: number) => {
  paginationData.currentPage = val
}

const handleSelectionChange = (rows: SettlementEntity[]) => {
  selectedRows.value = rows
}

const handleAdd = () => {
  entityDialogMode.value = "add"
  currentEntity.value = null
  entityDialogVisible.value = true
}

const handleEdit = (row: SettlementEntity) => {
  entityDialogMode.value = "edit"
  currentEntity.value = { ...row }
  entityDialogVisible.value = true
}

const handleDelete = (row: SettlementEntity) => {
  ElMessageBox.confirm(`确认删除结算主体「${row.name}」？`, "提示", {
    type: "warning"
  }).then(() => {
    originalTableData.value = originalTableData.value.filter((item) => item.id !== row.id)
    ElMessage.success("删除成功")
    handleSearch()
  })
}

const handleEntitySaved = () => {
  entityDialogVisible.value = false
  handleSearch()
}

const handleDataProcess = () => {
  if (selectedRows.value.length === 0) {
    ElMessage.warning("请先选择结算主体")
    return
  }
  dataProcessDialogVisible.value = true
}

const handleDataProcessSaved = () => {
  dataProcessDialogVisible.value = false
}

const getSupplierLabel = (value: string) => {
  const supplier = supplierOptions.find((item) => item.value === value)
  return supplier ? supplier.label : value
}

onMounted(() => {
  paginationData.total = filteredData.value.length
})
</script>

<template>
  <div class="app-container">
    <el-card shadow="never" class="search-wrapper">
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <el-card shadow="never" class="table-wrapper">
      <div class="table-toolbar" style="margin-bottom: 16px">
        <el-button type="primary" @click="handleAdd">新增</el-button>
        <el-button type="success" @click="handleDataProcess">数据回溯</el-button>
      </div>
      <el-table :data="paginatedData" border stripe style="width: 100%" @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="55" align="center" />
        <template v-for="col in tableColumns" :key="col.prop">
          <el-table-column
            v-if="col.slot"
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="(col as any).minWidth"
            :align="col.align"
          >
            <template #default="{ row }">
              <template v-if="col.slot === 'status'">
                <el-tag :type="row.status === 'active' ? 'success' : 'info'">
                  {{ row.status === "active" ? "启用" : "停用" }}
                </el-tag>
              </template>
              <template v-else-if="col.slot === 'suppliers'">
                <el-tag v-for="supplier in row.suppliers" :key="supplier" style="margin-right: 4px">
                  {{ getSupplierLabel(supplier) }}
                </el-tag>
              </template>
            </template>
          </el-table-column>
          <el-table-column
            v-else
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="(col as any).minWidth"
            :align="col.align"
          />
        </template>
        <el-table-column label="操作" width="180" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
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

    <EntityDialog
      v-model:visible="entityDialogVisible"
      :mode="entityDialogMode"
      :entity="currentEntity"
      @saved="handleEntitySaved"
    />

    <DataProcessDialog
      v-model:visible="dataProcessDialogVisible"
      :selected-entities="selectedRows"
      @saved="handleDataProcessSaved"
    />
  </div>
</template>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}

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
</style>
