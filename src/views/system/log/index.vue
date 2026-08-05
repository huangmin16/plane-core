<script lang="ts" setup>
import { ref, reactive } from "vue"
import { Timer, User } from "@element-plus/icons-vue"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns } from "./config"

defineOptions({
  name: "OperationLog"
})

// 搜索表单
const searchForm = ref({
  operator: "",
  operationType: "",
  timeRange: [] as string[]
})

// Pagination
const paginationData = reactive({
  total: 100,
  currentPage: 1,
  pageSize: 10
})

const handleSizeChange = (val: number) => {
  paginationData.pageSize = val
  // 触发请求
}

const handleCurrentChange = (val: number) => {
  paginationData.currentPage = val
  // 触发请求
}

// 操作类型选项
const operationTypeOptions = [
  { label: "登录系统", value: "login" },
  { label: "登出系统", value: "logout" },
  { label: "修改密码", value: "change_password" },
  { label: "确认结算", value: "confirm_settlement" },
  { label: "申请开票", value: "apply_invoice" },
  { label: "重新对账", value: "re_reconcile" },
  { label: "新增供应商", value: "add_supplier" },
  { label: "编辑供应商", value: "edit_supplier" }
]

const searchFormItems: any[] = [
  { type: "input", label: "操作人", prop: "operator", width: "200px" },
  { type: "select", label: "操作类型", prop: "operationType", options: operationTypeOptions, width: "200px" },
  { type: "date-picker", label: "时间范围", prop: "timeRange", dateType: "datetimerange", width: "350px" }
]

// 表格数据
const tableData = ref([
  {
    id: 1,
    operator: "张三 (admin)",
    operationType: "确认结算",
    detail: "确认了结算批次: SET202603001",
    time: "2026-03-18 10:25:30"
  },
  {
    id: 2,
    operator: "李四 (财务)",
    operationType: "申请开票",
    detail: "为订单 ORD20260301002 申请开票",
    time: "2026-03-18 09:15:22"
  },
  {
    id: 3,
    operator: "王五 (业务)",
    operationType: "重新对账",
    detail: "发起订单 ORD20260301003 的重新对账",
    time: "2026-03-17 16:40:15"
  },
  {
    id: 4,
    operator: "张三 (admin)",
    operationType: "登录系统",
    detail: "通过账号密码登录成功",
    time: "2026-03-17 08:30:00"
  },
  {
    id: 5,
    operator: "李四 (财务)",
    operationType: "编辑供应商",
    detail: "修改了供应商【差旅壹号】的联系人信息",
    time: "2026-03-16 14:20:45"
  }
])

const handleSearch = () => {
  // ElMessage.success("执行查询")
}

const handleReset = () => {
  searchForm.value = {
    operator: "",
    operationType: "",
    timeRange: []
  }
}

// 获取操作类型标签颜色
const getOperationTypeTag = (type: string) => {
  const successTypes = ["登录系统", "确认结算", "申请开票"]
  const warningTypes = ["修改密码", "重新对账", "编辑供应商"]
  const infoTypes = ["登出系统"]

  if (successTypes.includes(type)) return "success"
  if (warningTypes.includes(type)) return "warning"
  if (infoTypes.includes(type)) return "info"
  return "primary"
}
</script>

<template>
  <div class="app-container">
    <!-- 查询条件 -->
    <el-card shadow="never" class="search-wrapper">
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <!-- 数据表格 -->
    <el-card shadow="never">
      <el-table :data="tableData" border stripe style="width: 100%">
        <template v-for="col in tableColumns" :key="col.prop || col.type">
          <el-table-column
            v-if="col.slot"
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
            :align="col.align"
            :show-overflow-tooltip="col.showOverflowTooltip"
          >
            <template #default="{ row }">
              <template v-if="col.slot === 'operator'">
                <div class="operator-cell">
                  <el-icon class="mr-1"><User /></el-icon>
                  <span>{{ row.operator }}</span>
                </div>
              </template>
              <template v-else-if="col.slot === 'operationType'">
                <el-tag :type="getOperationTypeTag(row.operationType)">{{ row.operationType }}</el-tag>
              </template>
              <template v-else-if="col.slot === 'time'">
                <div class="time-cell">
                  <el-icon class="mr-1"><Timer /></el-icon>
                  <span>{{ row.time }}</span>
                </div>
              </template>
            </template>
          </el-table-column>
          <el-table-column
            v-else
            :type="col.type"
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
            :align="col.align"
            :show-overflow-tooltip="col.showOverflowTooltip"
          />
        </template>
      </el-table>

      <!-- 分页组件 -->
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
.operator-cell,
.time-cell {
  display: flex;
  align-items: center;
  justify-content: center;
}
.mr-1 {
  margin-right: 4px;
}
.pagination-container {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
