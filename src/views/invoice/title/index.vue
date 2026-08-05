<script lang="ts" setup>
import { ref, reactive } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import SearchForm from "@/components/SearchForm/index.vue"
import OrgTreeSelect from "@/components/OrgTreeSelect/index.vue"
import { getOrganizationTreeLevelApi } from "@/api/common/organization"
import { tableColumns } from "./config"
import EditInvoiceTitleDialog from "./components/EditInvoiceTitleDialog.vue"

defineOptions({
  name: "InvoiceTitleManagement"
})

// 搜索表单
const searchForm = ref({
  titleName: "",
  taxNumber: "",
  orgName: ""
})

// 搜索栏配置
const searchFormItems: any[] = [
  { type: "input", label: "抬头名称", prop: "titleName" },
  { type: "input", label: "纳税人识别号", prop: "taxNumber" },
  {
    type: "component",
    label: "所属机构",
    prop: "orgName",
    component: OrgTreeSelect,
    componentProps: {
      request: getOrganizationTreeLevelApi,
      placeholder: "请选择机构",
      searchPlaceholder: "搜索机构"
    }
  }
]

// 表格数据
const tableData = ref([
  {
    orgCode: "ORG-001",
    orgName: "集团总部",
    taxNumber: "91110000XXXXXXXXXX",
    titleName: "某某集团有限公司",
    bankName: "中国工商银行北京分行",
    bankAccount: "0200000000000000000",
    addressInfo: "北京市朝阳区中关村大街1号",
    mailProvince: "北京市",
    mailCity: "北京市",
    // 展开内容
    zipCode: "100000",
    receiveEmail: "invoice@group.com",
    contactPerson: "张三",
    phone: "13800138000",
    detailAddress: "北京市朝阳区中关村大街1号科技大厦10层"
  },
  {
    orgCode: "ORG-002",
    orgName: "上海分公司",
    taxNumber: "91110000YYYYYYYYYY",
    titleName: "某某科技发展有限公司",
    bankName: "招商银行上海分行",
    bankAccount: "1234567890123456",
    addressInfo: "上海市浦东新区张江高科技园区",
    mailProvince: "上海市",
    mailCity: "上海市",
    // 展开内容
    zipCode: "200000",
    receiveEmail: "sh_invoice@group.com",
    contactPerson: "李四",
    phone: "13912345678",
    detailAddress: "上海市浦东新区张江高科技园区创新路88号"
  }
])

// Pagination
const paginationData = reactive({
  total: tableData.value.length,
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

const handleSearch = () => {
  // ElMessage.success("执行查询")
}

const handleReset = () => {
  searchForm.value = {
    titleName: "",
    taxNumber: "",
    orgName: ""
  }
}

// ================= 编辑弹窗相关逻辑 =================
const editDialogRef = ref<InstanceType<typeof EditInvoiceTitleDialog> | null>(null)

// 操作方法 - 点击编辑
const handleEdit = (row: any) => {
  const index = tableData.value.findIndex((item) => item.orgCode === row.orgCode)
  editDialogRef.value?.open(row, index)
}

// 操作方法 - 点击新增
const handleAdd = () => {
  editDialogRef.value?.open()
}

const handleSaveData = (data: any, index: number) => {
  if (index !== -1) {
    Object.assign(tableData.value[index], data)
    ElMessage.success("修改成功")
  } else {
    tableData.value.push(data as any)
    ElMessage.success("新增成功")
  }
}

// 操作方法 - 点击删除
const handleDelete = (row: any) => {
  ElMessageBox.confirm(`确定要删除发票抬头【${row.titleName}】吗？`, "删除确认", {
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "warning"
  })
    .then(() => {
      const index = tableData.value.findIndex((item) => item.orgCode === row.orgCode)
      if (index !== -1) {
        tableData.value.splice(index, 1)
        ElMessage.success("删除成功")
      }
    })
    .catch(() => {})
}
</script>

<template>
  <div class="app-container">
    <!-- 搜索表单 -->
    <el-card shadow="never" class="search-wrapper">
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <!-- 数据表格 -->
    <el-card shadow="never">
      <div class="table-toolbar">
        <el-button type="primary" icon="Plus" @click="handleAdd">新增</el-button>
      </div>
      <el-table :data="tableData" border stripe style="width: 100%">
        <template v-for="col in tableColumns" :key="col.prop || col.type">
          <el-table-column v-if="col.type === 'expand'" :type="col.type">
            <template #default="{ row }">
              <div class="expand-wrapper">
                <el-descriptions :column="3" border>
                  <el-descriptions-item label="邮编">{{ row.zipCode }}</el-descriptions-item>
                  <el-descriptions-item label="接收邮箱">{{ row.receiveEmail }}</el-descriptions-item>
                  <el-descriptions-item label="联系人">{{ row.contactPerson }}</el-descriptions-item>
                  <el-descriptions-item label="电话">{{ row.phone }}</el-descriptions-item>
                  <el-descriptions-item label="详细地址" :span="2">{{ row.detailAddress }}</el-descriptions-item>
                </el-descriptions>
              </div>
            </template>
          </el-table-column>
          <el-table-column
            v-else
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
            :align="col.align"
            :show-overflow-tooltip="col.showOverflowTooltip"
          />
        </template>
        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button size="small" type="primary" link @click="handleEdit(row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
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

    <!-- 编辑/新增弹窗 -->
    <EditInvoiceTitleDialog ref="editDialogRef" @save="handleSaveData" />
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
.table-toolbar {
  margin-bottom: 16px;
}
.expand-wrapper {
  padding: 20px;
  background-color: #f8f9fa;
}
.pagination-container {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
