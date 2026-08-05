<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import { Search, Plus, Edit, QuestionFilled } from "@element-plus/icons-vue"
import {
  getTaskList,
  getTaskHistory,
  executeTask,
  addTask,
  updateTask,
  updateTaskExecuteStatus,
  TaskType,
  ExecuteStatus
} from "@/api/task"

// 搜索表单
const searchForm = ref({
  name: ""
})

// 任务列表
const taskList = ref<any[]>([])
const taskLoading = ref(false)

// 任务列表分页
const taskPagination = reactive({
  pageNum: 1,
  pageSize: 10,
  total: 0
})

// 历史记录
const historyList = ref<any[]>([])
const historyLoading = ref(false)

// 历史记录分页
const historyPagination = reactive({
  pageNum: 1,
  pageSize: 10,
  total: 0
})

// 弹窗状态
const historyDialogVisible = ref(false)
const taskDialogVisible = ref(false)

// 当前操作的任务
const currentTask = ref<any>(null)

// 任务表单
const taskFormRef = ref()
const taskForm = reactive({
  name: "",
  description: "",
  cron: "",
  requestUrl: "",
  requestBody: ""
})

const taskRules = {
  name: [{ required: true, message: "请输入名称", trigger: "blur" }],
  cron: [{ required: true, message: "请输入执行规则", trigger: "blur" }],
  requestUrl: [{ required: true, message: "请输入请求地址", trigger: "blur" }]
}

// 是否编辑模式
const isEditMode = ref(false)

// 获取任务列表
const fetchTaskList = async () => {
  taskLoading.value = true
  try {
    const res: any = await getTaskList({
      pageNum: taskPagination.pageNum,
      pageSize: taskPagination.pageSize,
      name: searchForm.value.name
    })
    taskList.value = res.data.list
    taskPagination.total = res.data.total
  } catch (error) {
    console.error("获取任务列表失败:", error)
  } finally {
    taskLoading.value = false
  }
}

// 获取历史记录
const fetchHistoryList = async () => {
  if (!currentTask.value) return
  historyLoading.value = true
  try {
    const res: any = await getTaskHistory({
      pageNum: historyPagination.pageNum,
      pageSize: historyPagination.pageSize,
      taskId: currentTask.value.id
    })
    historyList.value = res.data.list
    historyPagination.total = res.data.total
  } catch (error) {
    console.error("获取历史记录失败:", error)
  } finally {
    historyLoading.value = false
  }
}

// 查询
const handleSearch = () => {
  taskPagination.pageNum = 1
  fetchTaskList()
}

// 重置
const handleReset = () => {
  searchForm.value.name = ""
  taskPagination.pageNum = 1
  fetchTaskList()
}

// 立即执行
const handleExecute = async (row: any) => {
  currentTask.value = row
  await executeTask(row.id)
}

// 新增任务
const handleAdd = () => {
  isEditMode.value = false
  taskForm.name = ""
  taskForm.description = ""
  taskForm.cron = ""
  taskForm.requestUrl = ""
  taskForm.requestBody = ""
  taskDialogVisible.value = true
}

// 编辑任务
const handleEdit = (row: any) => {
  isEditMode.value = true
  currentTask.value = row
  taskForm.name = row.name
  taskForm.description = row.description
  taskForm.cron = row.cron
  taskForm.requestUrl = row.requestUrl
  taskForm.requestBody = row.requestBody
  taskDialogVisible.value = true
}

// 提交任务
const handleSubmitTask = async () => {
  await taskFormRef.value?.validate()
  if (isEditMode.value) {
    await updateTask(currentTask.value.id, taskForm)
  } else {
    await addTask(taskForm)
  }
  taskDialogVisible.value = false
  fetchTaskList()
}

// 查看历史任务
const handleViewHistory = (row: any) => {
  currentTask.value = row
  historyPagination.pageNum = 1
  historyDialogVisible.value = true
  fetchHistoryList()
}

// 任务列表分页切换
const handleTaskPageChange = (pageNum: number) => {
  taskPagination.pageNum = pageNum
  fetchTaskList()
}

const handleTaskSizeChange = (pageSize: number) => {
  taskPagination.pageSize = pageSize
  taskPagination.pageNum = 1
  fetchTaskList()
}

// 历史记录分页切换
const handleHistoryPageChange = (pageNum: number) => {
  historyPagination.pageNum = pageNum
  fetchHistoryList()
}

const handleHistorySizeChange = (pageSize: number) => {
  historyPagination.pageSize = pageSize
  historyPagination.pageNum = 1
  fetchHistoryList()
}

// 获取状态标签类型
const getStatusTagType = (status: string) => {
  return status === ExecuteStatus.SUCCESS ? "success" : "danger"
}

// 获取状态文本
const getStatusText = (status: string) => {
  return status === ExecuteStatus.SUCCESS ? "成功" : "失败"
}

// 切换执行状态
const handleStatusChange = async (row: any, value: boolean) => {
  const newStatus = value ? ExecuteStatus.SUCCESS : ExecuteStatus.FAIL
  await updateTaskExecuteStatus(row.id, newStatus)
  row.status = newStatus
}

onMounted(() => {
  fetchTaskList()
})
</script>

<template>
  <div class="app-container">
    <!-- 搜索区域 -->
    <el-card shadow="never" class="search-card">
      <el-form :model="searchForm" inline label-width="80px">
        <el-form-item label="任务名称">
          <el-input v-model="searchForm.name" placeholder="请输入任务名称" clearable />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 任务列表 -->
    <el-card shadow="never" style="margin-top: 16px">
      <template #header>
        <el-button type="primary" :icon="Plus" @click="handleAdd">新增任务</el-button>
      </template>
      <el-table :data="taskList" stripe style="width: 100%" v-loading="taskLoading">
        <el-table-column prop="name" label="名称" width="150" />
        <el-table-column prop="description" label="描述" min-width="200" />
        <el-table-column prop="createTime" label="创建时间" width="180" />
        <el-table-column prop="executeTime" label="最近执行时间" width="180" />
        <el-table-column prop="status" label="执行状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusTagType(row.status)">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="任务状态" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              v-model="row.status"
              :active-value="ExecuteStatus.SUCCESS"
              :inactive-value="ExecuteStatus.FAIL"
              active-text="开启"
              inactive-text="关闭"
              inline-prompt
              @change="(val: string | number | boolean) => handleStatusChange(row, val as boolean)"
            />
          </template>
        </el-table-column>
        <el-table-column prop="nextExecuteTime" label="下次执行时间" width="180" />
        <el-table-column label="操作" width="280" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleExecute(row)"> 立即执行 </el-button>
            <el-button type="primary" link :icon="Edit" @click="handleEdit(row)"> 编辑 </el-button>
            <el-button type="primary" link @click="handleViewHistory(row)"> 查看历史任务 </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 任务列表分页 -->
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="taskPagination.pageNum"
          v-model:page-size="taskPagination.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="taskPagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleTaskSizeChange"
          @current-change="handleTaskPageChange"
        />
      </div>
    </el-card>

    <!-- 历史记录弹窗 -->
    <el-dialog title="任务执行历史" v-model="historyDialogVisible" width="1200px" :close-on-click-modal="false">
      <el-table :data="historyList" stripe style="width: 100%" v-loading="historyLoading">
        <el-table-column prop="startTime" label="开始时间" width="180" />
        <el-table-column prop="endTime" label="结束时间" width="180" />
        <el-table-column prop="duration" label="执行耗时" width="100" />
        <el-table-column prop="status" label="执行状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusTagType(row.status)">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="exceptionMessage" label="异常信息" min-width="200" show-overflow-tooltip />
        <el-table-column prop="responseCode" label="响应码" width="100" />
        <el-table-column prop="responseResult" label="响应结果" min-width="200">
          <template #default="{ row }">
            <div class="response-result">{{ row.responseResult }}</div>
          </template>
        </el-table-column>
      </el-table>

      <!-- 历史记录分页 -->
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="historyPagination.pageNum"
          v-model:page-size="historyPagination.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="historyPagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleHistorySizeChange"
          @current-change="handleHistoryPageChange"
        />
      </div>
    </el-dialog>

    <!-- 新增/编辑任务弹窗 -->
    <el-dialog
      :title="isEditMode ? '编辑任务' : '新增任务'"
      v-model="taskDialogVisible"
      width="600px"
      :close-on-click-modal="false"
    >
      <el-form ref="taskFormRef" :model="taskForm" :rules="taskRules" label-width="100px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="taskForm.name" placeholder="请输入名称" />
        </el-form-item>
        <el-form-item label="任务描述" prop="description">
          <el-input v-model="taskForm.description" type="textarea" :rows="3" placeholder="请输入任务描述" />
        </el-form-item>
        <el-form-item label="执行规则" prop="cron">
          <div style="display: flex; align-items: center; gap: 8px">
            <el-input v-model="taskForm.cron" placeholder="请输入Cron执行规则，如：0 0 8 * * ?" />
            <el-tooltip placement="top">
              <template #content>
                <div style="text-align: left; line-height: 1.8">
                  <div><strong>Cron表达式格式：</strong></div>
                  <div>秒 分 时 日 月 周</div>
                  <div style="margin-top: 8px"><strong>示例：</strong></div>
                  <div>• 0 0 8 * * ? 每天8点执行</div>
                  <div>• 0 30 9 * * ? 每天9点30分执行</div>
                  <div>• 0 0 12 * * ? 每天12点执行</div>
                </div>
              </template>
              <el-icon style="cursor: pointer; color: #909399">
                <QuestionFilled />
              </el-icon>
            </el-tooltip>
          </div>
        </el-form-item>
        <el-form-item label="请求地址" prop="requestUrl">
          <el-input v-model="taskForm.requestUrl" placeholder="请输入请求地址" />
        </el-form-item>
        <el-form-item label="请求体" prop="requestBody">
          <el-input v-model="taskForm.requestBody" type="textarea" :rows="6" placeholder="请输入JSON格式的请求体" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="taskDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmitTask">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.app-container {
  padding: 16px;
}

.search-card {
  :deep(.el-card__body) {
    padding-bottom: 0;
  }
}

.pagination-container {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}

.response-result {
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.5;
}
</style>
