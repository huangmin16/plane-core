<script setup lang="ts">
import { ref, reactive, nextTick } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns } from "./config"
import dayjs from "dayjs"

defineOptions({
  name: "RoleManagement"
})

interface RoleItem {
  id: number
  roleName: string
  organization: string
  creator: string
  updateTime: string
  createTime: string
  description: string
  menuPermissions?: number[]
}

// Search Form
const searchForm = ref({
  roleName: "",
  organization: ""
})

const searchFormItems: any[] = [
  { type: "input", label: "角色名称", prop: "roleName" },
  { type: "input", label: "机构名称", prop: "organization" }
]

// Table Data
const tableData = ref<RoleItem[]>([
  {
    id: 1,
    roleName: "超级管理员",
    organization: "集团总部",
    creator: "admin",
    updateTime: "2023-10-01 10:00:00",
    createTime: "2023-01-01 09:00:00",
    description: "拥有系统所有权限"
  },
  {
    id: 2,
    roleName: "机构负责人",
    organization: "集团总部",
    creator: "admin",
    updateTime: "2023-10-02 11:30:00",
    createTime: "2023-02-15 14:20:00",
    description: "负责本机构角色与权限管理"
  }
])

// Pagination
const paginationData = reactive({
  total: tableData.value.length,
  currentPage: 1,
  pageSize: 10
})

const handleSearch = () => {
  // ElMessage.success("执行查询")
}

const handleReset = () => {
  searchForm.value = {
    roleName: "",
    organization: ""
  }
  handleSearch()
}

const handleSizeChange = (val: number) => {
  paginationData.pageSize = val
}

const handleCurrentChange = (val: number) => {
  paginationData.currentPage = val
}

// Actions
const defaultMenuCheckedKeys = [1, 11, 2, 21, 211]

const addDialogVisible = ref(false)
const addMenuTreeRef = ref()
const addForm = reactive({
  roleName: "",
  organization: "",
  description: ""
})

const handleAdd = () => {
  addForm.roleName = ""
  addForm.organization = ""
  addForm.description = ""
  addDialogVisible.value = true
  nextTick(() => {
    addMenuTreeRef.value?.setCheckedKeys([])
  })
}

// const handleMenuAuth = () => {
//   ElMessage.info("点击了菜单授权")
// }

// Edit Dialog (Menu & Button Permissions)
const editDialogVisible = ref(false)
const currentRole = ref<RoleItem | null>(null)
const menuTreeRef = ref()

// Mock menu and button data
const menuData = ref([
  {
    id: 1,
    label: "首页",
    children: [{ id: 11, label: "查看面板" }]
  },
  {
    id: 2,
    label: "对账管理",
    children: [
      {
        id: 21,
        label: "结算批次管理",
        children: [
          { id: 211, label: "查看批次订单" },
          { id: 212, label: "重新对账" },
          { id: 213, label: "申请开票" },
          { id: 214, label: "提交" }
        ]
      },
      {
        id: 22,
        label: "订单账单管理",
        children: [
          { id: 221, label: "查看" },
          { id: 222, label: "重新核对" },
          { id: 223, label: "移出结算批次" }
        ]
      },
      {
        id: 23,
        label: "订单发票管理",
        children: [
          { id: 231, label: "查看" },
          { id: 232, label: "重新核对" },
          { id: 233, label: "移出结算批次" }
        ]
      }
    ]
  },
  {
    id: 3,
    label: "发票管理",
    children: [
      {
        id: 31,
        label: "服务费发票管理",
        children: [
          { id: 311, label: "申请开票" },
          { id: 312, label: "重新开票" }
        ]
      },
      { id: 32, label: "发票抬头管理", children: [{ id: 321, label: "编辑" }] }
    ]
  },
  {
    id: 4,
    label: "系统管理",
    children: [
      { id: 41, label: "用户管理", children: [{ id: 411, label: "角色授权" }] },
      {
        id: 42,
        label: "角色管理",
        children: [
          { id: 421, label: "角色新增" },
          { id: 422, label: "菜单授权" },
          { id: 423, label: "编辑" },
          { id: 424, label: "删除" }
        ]
      },
      { id: 43, label: "菜单管理" },
      { id: 44, label: "操作日志" }
    ]
  }
])

// 递归获取所有子节点ID
const getAllChildIds = (nodeData: any): number[] => {
  const ids: number[] = []
  if (nodeData.children && nodeData.children.length > 0) {
    nodeData.children.forEach((child: any) => {
      ids.push(child.id)
      ids.push(...getAllChildIds(child))
    })
  }
  return ids
}

// 自定义复选框点击事件（半联动逻辑）
// 勾选父节点时，同时勾选所有子节点；
// 取消勾选父节点时，同时取消所有子节点；
// 勾选或取消子节点时，不自动联动父节点（保留独立性）。
const handleTreeCheck = (nodeData: any, treeStatus: any, treeRef: any) => {
  const isChecked = treeStatus.checkedKeys.includes(nodeData.id)
  const childIds = getAllChildIds(nodeData)

  if (childIds.length > 0) {
    childIds.forEach((childId) => {
      treeRef.value?.setChecked(childId, isChecked, false)
    })
  }
}

const handleEditTreeCheck = (data: any, status: any) => {
  handleTreeCheck(data, status, menuTreeRef)
}

const handleAddTreeCheck = (data: any, status: any) => {
  handleTreeCheck(data, status, addMenuTreeRef)
}

const handleEdit = (row: any) => {
  currentRole.value = { ...row }
  editDialogVisible.value = true
  nextTick(() => {
    menuTreeRef.value?.setCheckedKeys(row.menuPermissions?.length ? row.menuPermissions : defaultMenuCheckedKeys)
  })
}

const saveEdit = () => {
  if (!currentRole.value?.roleName?.trim()) {
    ElMessage.warning("请输入角色名称")
    return
  }
  const checkedKeys: number[] = menuTreeRef.value?.getCheckedKeys?.() || []
  const halfCheckedKeys: number[] = menuTreeRef.value?.getHalfCheckedKeys?.() || []
  const menuPermissions = Array.from(new Set([...checkedKeys, ...halfCheckedKeys]))
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss")
  tableData.value = tableData.value.map((item) =>
    item.id === currentRole.value?.id
      ? {
          ...item,
          roleName: currentRole.value.roleName.trim(),
          description: currentRole.value.description?.trim() || "",
          menuPermissions,
          updateTime: now
        }
      : item
  )
  ElMessage.success("保存成功")
  editDialogVisible.value = false
}

const saveAdd = () => {
  if (!addForm.roleName.trim()) {
    ElMessage.warning("请输入角色名称")
    return
  }

  if (!addForm.organization.trim()) {
    ElMessage.warning("请输入机构名称")
    return
  }

  const checkedKeys: number[] = addMenuTreeRef.value?.getCheckedKeys?.() || []
  const halfCheckedKeys: number[] = addMenuTreeRef.value?.getHalfCheckedKeys?.() || []
  const menuPermissions = Array.from(new Set([...checkedKeys, ...halfCheckedKeys]))

  const nextId = Math.max(0, ...tableData.value.map((item) => item.id || 0)) + 1
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss")

  tableData.value.unshift({
    id: nextId,
    roleName: addForm.roleName.trim(),
    organization: addForm.organization.trim(),
    creator: "admin",
    updateTime: now,
    createTime: now,
    description: addForm.description.trim(),
    menuPermissions
  })

  paginationData.total = tableData.value.length
  addDialogVisible.value = false
  ElMessage.success("新增成功")
}

const handleDelete = (row: any) => {
  ElMessageBox.confirm(`确定要删除角色 "${row.roleName}" 吗？`, "提示", {
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "warning"
  })
    .then(() => {
      tableData.value = tableData.value.filter((item) => item.id !== row.id)
      paginationData.total = tableData.value.length
      ElMessage.success("删除成功")
    })
    .catch(() => {
      // cancelled
    })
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
          :width="col.width"
          :show-overflow-tooltip="col.showOverflowTooltip"
        />
        <el-table-column label="操作" fixed="right" width="100" align="center">
          <template #default="scope">
            <el-button type="primary" link @click="handleEdit(scope.row)">编辑</el-button>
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

    <el-dialog v-model="editDialogVisible" title="编辑角色" width="700px">
      <el-form label-width="90px">
        <el-form-item label="角色名称">
          <el-input v-model="currentRole!.roleName" placeholder="请输入角色名称" clearable />
        </el-form-item>
        <el-form-item label="角色描述">
          <el-input v-model="currentRole!.description" placeholder="请输入角色描述" clearable />
        </el-form-item>
        <el-form-item label="菜单权限">
          <div class="tree-container" style="width: 100%">
            <el-tree
              ref="menuTreeRef"
              :data="menuData"
              show-checkbox
              check-strictly
              node-key="id"
              default-expand-all
              :props="{ children: 'children', label: 'label' }"
              @check="handleEditTreeCheck"
            />
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="editDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="saveEdit">确定</el-button>
        </span>
      </template>
    </el-dialog>

    <el-dialog v-model="addDialogVisible" title="角色新增" width="700px">
      <el-form label-width="90px">
        <el-form-item label="角色名称">
          <el-input v-model="addForm.roleName" placeholder="请输入角色名称" clearable />
        </el-form-item>
        <el-form-item label="机构名称">
          <el-input v-model="addForm.organization" placeholder="请输入机构名称" clearable />
        </el-form-item>
        <el-form-item label="角色描述">
          <el-input v-model="addForm.description" placeholder="请输入角色描述" clearable />
        </el-form-item>
        <el-form-item label="菜单权限">
          <div class="tree-container" style="width: 100%">
            <el-tree
              ref="addMenuTreeRef"
              :data="menuData"
              show-checkbox
              check-strictly
              node-key="id"
              default-expand-all
              :props="{ children: 'children', label: 'label' }"
              @check="handleAddTreeCheck"
            />
          </div>
        </el-form-item>
      </el-form>

      <template #footer>
        <span class="dialog-footer">
          <el-button @click="addDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="saveAdd">确定</el-button>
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
  .toolbar {
    margin-bottom: 20px;
  }
  .pagination-container {
    display: flex;
    justify-content: flex-end;
    margin-top: 20px;
  }
}

.tree-container {
  height: 400px;
  overflow-y: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  padding: 10px;
}
</style>
