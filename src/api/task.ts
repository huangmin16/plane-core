import { ElMessage } from "element-plus"

// 任务类型
export const TaskType = {
  BILL_PULL: "BILL_PULL",
  SYNC_ORDER: "SYNC_ORDER",
  SYNC_USER: "SYNC_USER",
  SYNC_COST: "SYNC_COST"
} as const

// 执行状态
export const ExecuteStatus = {
  SUCCESS: "SUCCESS",
  FAIL: "FAIL"
} as const

// 供应商选项
export const supplierOptions = [
  { label: "梓如", value: "ziru" },
  { label: "差壹", value: "chaiyi" }
]

// 机构选项
export const orgOptions = [
  { label: "全部机构", value: "all" },
  { label: "北京分公司", value: "beijing" },
  { label: "上海分公司", value: "shanghai" },
  { label: "广州分公司", value: "guangzhou" },
  { label: "深圳分公司", value: "shenzhen" }
]

// 账单类型选项
export const billTypeOptions = [
  { label: "机票", value: "flight" },
  { label: "火车", value: "train" },
  { label: "酒店", value: "hotel" },
  { label: "打车", value: "taxi" }
]

// 任务列表数据
const mockTaskList = [
  {
    id: 1,
    taskType: "BILL_PULL",
    name: "拉取账单",
    description: "定时拉取供应商账单",
    createTime: "2025-05-01 10:00:00",
    executeTime: "2025-06-01 08:00:00",
    status: "SUCCESS",
    nextExecuteTime: "2025-06-02 08:00:00",
    cron: "0 0 8 * * ?",
    requestUrl: "http://example.com/api/bill/pull",
    requestBody: '{"supplier":"ziru"}'
  },
  {
    id: 2,
    taskType: "SYNC_ORDER",
    name: "同步订单",
    description: "同步订单数据",
    createTime: "2025-05-01 10:00:00",
    executeTime: "2025-06-01 09:00:00",
    status: "FAIL",
    nextExecuteTime: "2025-06-02 09:00:00",
    cron: "0 0 9 * * ?",
    requestUrl: "http://example.com/api/order/sync",
    requestBody: "{}"
  },
  {
    id: 3,
    taskType: "SYNC_USER",
    name: "同步用户",
    description: "同步用户信息",
    createTime: "2025-05-01 11:00:00",
    executeTime: "2025-06-01 10:00:00",
    status: "SUCCESS",
    nextExecuteTime: "2025-06-02 10:00:00",
    cron: "0 0 10 * * ?",
    requestUrl: "http://example.com/api/user/sync",
    requestBody: ""
  },
  {
    id: 4,
    taskType: "SYNC_COST",
    name: "同步费用",
    description: "同步费用数据",
    createTime: "2025-05-01 12:00:00",
    executeTime: "2025-06-01 11:00:00",
    status: "SUCCESS",
    nextExecuteTime: "2025-06-02 11:00:00",
    cron: "0 0 11 * * ?",
    requestUrl: "http://example.com/api/cost/sync",
    requestBody: ""
  }
]

// 历史记录数据
const mockHistoryList = [
  {
    id: 1,
    startTime: "2025-06-01 08:00:00",
    endTime: "2025-06-01 08:02:00",
    duration: "120秒",
    status: "SUCCESS",
    exceptionMessage: "",
    responseCode: "200",
    responseResult: "执行成功"
  },
  {
    id: 2,
    startTime: "2025-05-31 08:00:00",
    endTime: "2025-05-31 08:01:00",
    duration: "60秒",
    status: "FAIL",
    exceptionMessage: "接口调用超时，请检查网络连接或稍后重试",
    responseCode: "500",
    responseResult: "执行失败，超时错误"
  }
]

// 获取任务列表
export const getTaskList = (params: { pageNum: number; pageSize: number; name?: string }) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      let list = [...mockTaskList]
      if (params.name) {
        list = list.filter((item) => item.name.includes(params.name!))
      }
      resolve({
        data: {
          list: list,
          total: list.length
        }
      })
    }, 500)
  })
}

// 获取历史记录
export const getTaskHistory = (params: { pageNum: number; pageSize: number; taskId: number }) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        data: {
          list: mockHistoryList,
          total: mockHistoryList.length
        }
      })
    }, 500)
  })
}

// 新增任务
export const addTask = (taskData: any) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const newTask = {
        id: Date.now(),
        ...taskData,
        taskType: "BILL_PULL",
        createTime: new Date().toLocaleString(),
        executeTime: "-",
        status: "SUCCESS",
        nextExecuteTime: "待执行"
      }
      mockTaskList.unshift(newTask)
      ElMessage.success("新增任务成功")
      resolve({ success: true })
    }, 500)
  })
}

// 编辑任务
export const updateTask = (taskId: number, taskData: any) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const index = mockTaskList.findIndex((item) => item.id === taskId)
      if (index !== -1) {
        mockTaskList[index] = { ...mockTaskList[index], ...taskData }
      }
      ElMessage.success("编辑任务成功")
      resolve({ success: true })
    }, 500)
  })
}

// 执行任务
export const executeTask = (taskId: number, params?: any) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      ElMessage.success("任务已开始执行")
      resolve({ success: true })
    }, 500)
  })
}

// 更新任务执行状态
export const updateTaskExecuteStatus = (taskId: number, status: string) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const index = mockTaskList.findIndex((item) => item.id === taskId)
      if (index !== -1) {
        mockTaskList[index].status = status
      }
      ElMessage.success("执行状态更新成功")
      resolve({ success: true })
    }, 300)
  })
}
