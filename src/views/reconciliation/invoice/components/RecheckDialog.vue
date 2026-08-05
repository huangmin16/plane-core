<script lang="ts" setup>
import { ref, reactive } from "vue"
import { ElMessage } from "element-plus"

defineOptions({
  name: "RecheckDialog"
})

const visible = ref(false)
const recheckForm = reactive({
  orderNo: "",
  orderAmount: 0,
  invoiceAmount: 0,
  supplier: ""
})

// 模拟供应商所有发票数据
const supplierInvoices = ref<any[]>([])

// 格式化金额
const formatAmount = (amount: number) => {
  return `¥ ${amount.toFixed(2)}`
}

const open = (row: any) => {
  recheckForm.orderNo = row.orderNo
  recheckForm.orderAmount = row.orderAmount
  recheckForm.invoiceAmount = row.invoiceAmount
  recheckForm.supplier = row.supplier

  // 模拟不同供应商的发票数据
  if (row.supplier === "梓如") {
    supplierInvoices.value = [
      { invoiceNo: "INV202603001002", amount: 320.0, date: "2026-03-06" },
      { invoiceNo: "INV202603001010", amount: 480.0, date: "2026-03-12" }
    ]
  } else if (row.supplier === "差壹") {
    supplierInvoices.value = [
      { invoiceNo: "INV202603001001", amount: 850.0, date: "2026-03-05" },
      { invoiceNo: "INV202603001005", amount: 150.0, date: "2026-03-08" },
      { invoiceNo: "INV202603001008", amount: 200.0, date: "2026-03-10" }
    ]
  } else {
    supplierInvoices.value = [{ invoiceNo: "INV202603001003", amount: 1400.0, date: "2026-03-07" }]
  }

  visible.value = true
}

const submitRecheck = () => {
  ElMessage.success(`订单 ${recheckForm.orderNo} 重新核对已提交`)
  visible.value = false
}

defineExpose({
  open
})
</script>

<template>
  <el-dialog v-model="visible" :title="`重新核对 - ${recheckForm.orderNo}`" width="600px">
    <div class="recheck-container">
      <el-form :model="recheckForm" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="发票金额">
              <el-input :model-value="formatAmount(recheckForm.invoiceAmount)" disabled />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="账单金额">
              <el-input-number v-model="recheckForm.orderAmount" :precision="2" :step="10" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <el-divider content-position="left">供应商【{{ recheckForm.supplier }}】发票信息</el-divider>

      <div class="invoice-summary">
        <span class="summary-label">发票累计金额：</span>
        <span class="summary-value text-danger">
          {{ formatAmount(supplierInvoices.reduce((sum, item) => sum + item.amount, 0)) }}
        </span>
      </div>

      <el-table :data="supplierInvoices" border size="small" style="width: 100%; margin-top: 10px">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="invoiceNo" label="发票号" min-width="150" align="center" />
        <el-table-column prop="date" label="开票日期" width="120" align="center" />
        <el-table-column prop="amount" label="发票金额" width="120" align="right">
          <template #default="{ row }">
            {{ formatAmount(row.amount) }}
          </template>
        </el-table-column>
      </el-table>
    </div>

    <template #footer>
      <span class="dialog-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" @click="submitRecheck">确认提交</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.text-danger {
  color: var(--el-color-danger);
  font-weight: bold;
}
.invoice-summary {
  margin: 15px 0 5px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  font-size: 14px;

  .summary-value {
    font-size: 16px;
    margin-left: 5px;
  }
}
</style>
