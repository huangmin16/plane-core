<script setup lang="ts">
import { ref, reactive } from "vue"
import { ElMessage } from "element-plus"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns } from "./config"

defineOptions({
  name: "UserManagement"
})

// 搜索表单
const searchForm = ref({
  tellerNo: "",
  tellerName: "",
  role: "",
  staffStatus: "",
  employmentStatus: ""
})

const searchFormItems: any[] = [
  { type: "input", label: "用户ID", prop: "tellerNo" },
  { type: "input", label: "用户名称", prop: "tellerName" },
  { type: "input", label: "角色", prop: "role" }
]

// Table Data
const tableData = ref([
  {
    id: 1,
    tellerNo: "T001",
    tellerName: "张三",
    role: "财务专员",
    staffStatus: "正常",
    employmentStatus: "在职",
    organization: "集团总部财务部"
  },
  {
    id: 2,
    tellerNo: "T002",
    tellerName: "李四",
    role: "系统管理员",
    staffStatus: "正常",
    employmentStatus: "在职",
    organization: "信息技术部"
  },
  {
    id: 3,
    tellerNo: "T003",
    tellerName: "王五",
    role: "业务审核员",
    staffStatus: "停用",
    employmentStatus: "离职",
    organization: "华东大区业务部"
  }
])

// Pagination
const paginationData = reactive({
  total: 3,
  currentPage: 1,
  pageSize: 10
})

const handleSearch = () => {
  ElMessage.success("查询成功")
}

const handleReset = () => {
  searchForm.value = {
    tellerNo: "",
    tellerName: "",
    role: "",
    staffStatus: "",
    employmentStatus: ""
  }
  handleSearch()
}

const handleSizeChange = (val: number) => {
  paginationData.pageSize = val
}

const handleCurrentChange = (val: number) => {
  paginationData.currentPage = val
}

// Role Authorization Modal
const roleDialogVisible = ref(false)
const roleFormRef = ref()
const roleForm = reactive({
  tellerNo: "",
  tellerName: "",
  organization: "",
  roles: [] as string[]
})
const availableRoles = ref([
  { label: "系统管理员", value: "admin" },
  { label: "财务专员", value: "finance" },
  { label: "业务审核员", value: "auditor" },
  { label: "普通用户", value: "user" }
])

const handleAuth = (row: any) => {
  roleForm.tellerNo = row.tellerNo
  roleForm.tellerName = row.tellerName
  roleForm.organization = row.organization
  // Map existing role string to value if possible, or just empty
  roleForm.roles = []
  if (row.role === "财务专员") roleForm.roles.push("finance")
  else if (row.role === "系统管理员") roleForm.roles.push("admin")
  else if (row.role === "业务审核员") roleForm.roles.push("auditor")
  roleDialogVisible.value = true
}

const saveRoleAuth = () => {
  ElMessage.success("授权成功")
  roleDialogVisible.value = false
}
</script>

<template>
  <div class="app-container">
    <el-card shadow="never" class="search-wrapper">
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <el-card shadow="never" class="table-wrapper">
      <el-table :data="tableData" border stripe>
        <el-table-column
          v-for="col in tableColumns"
          :key="col.prop"
          :prop="col.prop"
          :label="col.label"
          :align="col.align"
        />
        <el-table-column label="操作" fixed="right" width="150" align="center">
          <template #default="scope">
            <el-button type="primary" link @click="handleAuth(scope.row)">角色授权</el-button>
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

    <!-- Role Authorization Dialog -->
    <el-dialog v-model="roleDialogVisible" title="角色授权" width="500px">
      <el-form ref="roleFormRef" :model="roleForm" label-width="100px">
        <el-form-item label="用户ID">
          <el-input v-model="roleForm.tellerNo" disabled />
        </el-form-item>
        <el-form-item label="用户名称">
          <el-input v-model="roleForm.tellerName" disabled />
        </el-form-item>
        <el-form-item label="所属机构">
          <el-input v-model="roleForm.organization" disabled />
        </el-form-item>
        <el-form-item label="配置角色" prop="roles">
          <el-select v-model="roleForm.roles" multiple placeholder="请选择角色" style="width: 100%">
            <el-option v-for="item in availableRoles" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="roleDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="saveRoleAuth">确定</el-button>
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
</style>
