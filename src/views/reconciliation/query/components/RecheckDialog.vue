<script lang="ts" setup>
import { ref } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"

defineOptions({
  name: "RecheckDialog"
})

const visible = ref(false)

// 模拟多笔账单数据
const billList = ref<any[]>([])

// 记录弹窗打开时的初始系统数据用于比对
const initialSystemData = ref<any>({})

// 用于表单绑定的可编辑数据，避免直接修改外层表格数据
const editableSystemData = ref<any>({})

// 格式化金额
const formatAmount = (amount: number) => {
  return `¥ ${amount.toFixed(2)}`
}

// 辅助方法：判断账单是否有差异
const hasDiff = (bill: any) => {
  // 注意判断差异使用 initialSystemData（即系统原始数据）与供应商数据对比
  const sysData = initialSystemData.value[bill.id] || bill.systemData
  return (
    sysData.amount !== bill.supplierData.amount ||
    sysData.type !== bill.supplierData.type ||
    sysData.date !== bill.supplierData.date ||
    sysData.passenger !== bill.supplierData.passenger
  )
}

const open = (row: any) => {
  // 模拟接口返回该订单下多笔账单比对数据
  const mockData = [
    {
      id: 1,
      // 供应商数据（只读）
      supplierData: {
        billNo: "B202603001-1",
        amount: 800.0,
        type: "酒店",
        date: "2026-03-01",
        passenger: "李四"
      },
      // 报账系统数据（可编辑）
      systemData: {
        billNo: "B202603001-1",
        amount: row.orderAmount === 850.0 ? 850.0 : 800.0, // 模拟差异
        type: "酒店",
        date: "2026-03-01",
        passenger: "李四"
      }
    },
    {
      id: 2,
      supplierData: {
        billNo: "B202603001-2",
        amount: 300.0,
        type: "机票",
        date: "2026-03-02",
        passenger: "李四"
      },
      systemData: {
        billNo: "B202603001-2",
        amount: 300.0,
        type: "机票",
        date: "2026-03-02",
        passenger: "李四"
      }
    },
    {
      id: 3,
      supplierData: {
        billNo: "B202603001-3",
        amount: 1500.0,
        type: "火车票",
        date: "2026-03-05",
        passenger: "张三"
      },
      systemData: {
        billNo: "B202603001-3",
        amount: 1600.0,
        type: "火车票",
        date: "2026-03-05",
        passenger: "张三"
      }
    },
    {
      id: 4,
      supplierData: {
        billNo: "B202603001-4",
        amount: 450.0,
        type: "酒店",
        date: "2026-03-06",
        passenger: "王五"
      },
      systemData: {
        billNo: "B202603001-4",
        amount: 450.0,
        type: "酒店",
        date: "2026-03-07",
        passenger: "王五"
      }
    }
  ]

  billList.value = mockData

  // 记录初始系统数据并初始化编辑数据
  initialSystemData.value = {}
  editableSystemData.value = {}
  mockData.forEach((bill) => {
    initialSystemData.value[bill.id] = { ...bill.systemData }
    editableSystemData.value[bill.id] = { ...bill.systemData }
  })

  visible.value = true
}

const submitRecheck = () => {
  // 收集并展示修改的内容进行二次确认
  let changeMsg = "以下为更改的账单内容：<br/><br/>"
  let hasChanges = false

  billList.value.forEach((bill, index) => {
    const initData = initialSystemData.value[bill.id]
    const currData = editableSystemData.value[bill.id]
    const billChanges: string[] = []

    if (initData.amount !== currData.amount) {
      billChanges.push(`账单金额：${initData.amount} -> <span style="color:#f56c6c">${currData.amount}</span>`)
    }
    if (initData.type !== currData.type) {
      billChanges.push(`类型：${initData.type} -> <span style="color:#f56c6c">${currData.type}</span>`)
    }
    if (initData.date !== currData.date) {
      billChanges.push(`日期：${initData.date} -> <span style="color:#f56c6c">${currData.date}</span>`)
    }
    if (initData.passenger !== currData.passenger) {
      billChanges.push(`乘车人：${initData.passenger} -> <span style="color:#f56c6c">${currData.passenger}</span>`)
    }

    if (billChanges.length > 0) {
      hasChanges = true
      changeMsg += `<strong>账单 ${index + 1} (${currData.billNo})</strong><br/>`
      changeMsg += billChanges.join("<br/>") + "<br/><br/>"
    }
  })

  if (!hasChanges) {
    ElMessageBox.confirm("未检测到任何修改内容，是否直接关闭？", "提示", {
      confirmButtonText: "直接关闭",
      cancelButtonText: "继续修改",
      type: "info"
    })
      .then(() => {
        visible.value = false
      })
      .catch(() => {})
    return
  }

  ElMessageBox.confirm(changeMsg, "确认修改", {
    dangerouslyUseHTMLString: true,
    confirmButtonText: "确认修改",
    cancelButtonText: "取消",
    type: "warning"
  })
    .then(() => {
      ElMessage.success("重新核对信息已提交完成修改")
      visible.value = false
    })
    .catch(() => {})
}

defineExpose({
  open
})
</script>

<template>
  <el-dialog v-model="visible" title="重新核对账单详情" width="1000px" top="5vh">
    <div class="recheck-container">
      <el-alert
        title="请仔细核对左右两侧账单数据，右侧报账系统数据允许修正，差异项已标红提示。"
        type="warning"
        show-icon
        :closable="false"
        class="mb-4"
      />

      <el-table
        :data="billList"
        border
        style="width: 100%"
        row-key="id"
        :expand-row-keys="billList.filter((b) => hasDiff(b)).map((b) => String(b.id))"
      >
        <!-- 展开列 -->
        <el-table-column type="expand" width="50" class-name="expand-col">
          <template #default="{ row: bill }">
            <div class="bill-compare-card" style="padding: 15px">
              <el-row :gutter="20">
                <!-- 左侧：供应商推送数据 (不可修改) -->
                <el-col :span="12">
                  <el-card shadow="never" class="compare-card supplier-card">
                    <template #header>
                      <div class="card-title">供应商推送数据 (不可修改)</div>
                    </template>
                    <el-form label-width="80px" size="small">
                      <el-form-item label="账单金额">
                        <span class="readonly-text">{{ formatAmount(bill.supplierData.amount) }}</span>
                      </el-form-item>
                      <el-form-item label="类型">
                        <span class="readonly-text">{{ bill.supplierData.type }}</span>
                      </el-form-item>
                      <el-form-item label="日期">
                        <span class="readonly-text">{{ bill.supplierData.date }}</span>
                      </el-form-item>
                      <el-form-item label="乘车人">
                        <span class="readonly-text">{{ bill.supplierData.passenger }}</span>
                      </el-form-item>
                    </el-form>
                  </el-card>
                </el-col>

                <!-- 右侧：报账系统数据 (可修改) -->
                <el-col :span="12">
                  <el-card shadow="never" class="compare-card system-card">
                    <template #header>
                      <div class="card-title">报账系统数据 (可修改)</div>
                    </template>
                    <el-form label-width="80px" size="small" :disabled="!hasDiff(bill)">
                      <el-form-item label="账单金额">
                        <el-input
                          v-model="editableSystemData[bill.id].amount"
                          @input="
                            (val) => {
                              // 只允许输入数字和小数点，且小数点只能出现一次，最多两位小数
                              let formatted = val.replace(/[^\d.]/g, '')
                              // 小数点前面必须要有数字 (不能以小数点开头)
                              formatted = formatted.replace(/^\./g, '')
                              // 保证只有一个小数点
                              const parts = formatted.split('.')
                              if (parts.length > 2) {
                                formatted = parts[0] + '.' + parts.slice(1).join('')
                              }
                              editableSystemData[bill.id].amount = formatted
                            }
                          "
                          :class="{
                            'is-diff': Number(editableSystemData[bill.id].amount) !== Number(bill.supplierData.amount)
                          }"
                        />
                      </el-form-item>
                      <el-form-item label="类型">
                        <el-input
                          v-model="editableSystemData[bill.id].type"
                          :class="{ 'is-diff': editableSystemData[bill.id].type !== bill.supplierData.type }"
                        />
                      </el-form-item>
                      <el-form-item label="日期">
                        <el-date-picker
                          v-model="editableSystemData[bill.id].date"
                          type="date"
                          value-format="YYYY-MM-DD"
                          style="width: 100%"
                          :class="{ 'is-diff': editableSystemData[bill.id].date !== bill.supplierData.date }"
                        />
                      </el-form-item>
                      <el-form-item label="乘车人">
                        <el-input
                          v-model="editableSystemData[bill.id].passenger"
                          :class="{
                            'is-diff': editableSystemData[bill.id].passenger !== bill.supplierData.passenger
                          }"
                        />
                      </el-form-item>
                    </el-form>
                  </el-card>
                </el-col>
              </el-row>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="systemData.billNo" label="账单号" min-width="150" align="center" />

        <el-table-column label="账单金额" width="120" align="right">
          <template #default="{ row }">
            <span
              :class="{
                'text-danger': (initialSystemData[row.id]?.amount || row.systemData.amount) !== row.supplierData.amount
              }"
            >
              <!-- 取初始数据用于展示，不与编辑表单联动 -->
              {{ formatAmount(initialSystemData[row.id]?.amount || row.systemData.amount) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="类型" width="100" align="center">
          <template #default="{ row }">
            <span
              :class="{
                'text-danger': (initialSystemData[row.id]?.type || row.systemData.type) !== row.supplierData.type
              }"
            >
              {{ initialSystemData[row.id]?.type || row.systemData.type }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="日期" width="120" align="center">
          <template #default="{ row }">
            <span
              :class="{
                'text-danger': (initialSystemData[row.id]?.date || row.systemData.date) !== row.supplierData.date
              }"
            >
              {{ initialSystemData[row.id]?.date || row.systemData.date }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="乘车人" width="100" align="center">
          <template #default="{ row }">
            <span
              :class="{
                'text-danger':
                  (initialSystemData[row.id]?.passenger || row.systemData.passenger) !== row.supplierData.passenger
              }"
            >
              {{ initialSystemData[row.id]?.passenger || row.systemData.passenger }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="差异标识" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="hasDiff(row)" type="danger" size="small">差异</el-tag>
            <el-tag v-else type="success" size="small">一致</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" @click="submitRecheck">确认修改</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.text-danger {
  color: var(--el-color-danger);
  font-weight: bold;
}

.recheck-container {
  max-height: 60vh;
  overflow-y: auto;
  padding-right: 10px;

  .custom-tabs-label {
    display: flex;
    align-items: center;
  }

  .bill-compare-card {
    border: none;
    padding: 0;

    .bill-header {
      font-size: 16px;
      font-weight: bold;
      color: #303133;
      margin-bottom: 15px;
      padding-bottom: 10px;
      border-bottom: 1px solid #ebeef5;
    }

    .compare-card {
      height: 100%;
      .card-title {
        font-weight: bold;
        text-align: center;
      }
      &.supplier-card {
        background-color: #fafafa;
      }
      &.system-card {
        background-color: #fff;
      }
    }

    .readonly-text {
      color: #606266;
      font-weight: bold;
    }

    /* 差异项标红 */
    :deep(.is-diff) {
      .el-input__inner {
        color: #f56c6c !important;
        font-weight: bold;
      }
      .el-input__wrapper {
        box-shadow: 0 0 0 1px #f56c6c inset !important;
      }
      /* 修复日期选择器等组件标红 */
      &.el-input {
        --el-input-text-color: #f56c6c !important;
        --el-input-border-color: #f56c6c !important;
        --el-input-hover-border-color: #f56c6c !important;
        --el-input-focus-border-color: #f56c6c !important;
      }
      &.el-date-editor {
        --el-datepicker-border-color: #f56c6c !important;
        --el-input-border-color: #f56c6c !important;
        .el-input__wrapper {
          box-shadow: 0 0 0 1px #f56c6c inset !important;
        }
      }
    }
  }
}
</style>
