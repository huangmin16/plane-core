<script lang="ts" setup>
import { ref, computed } from "vue"
import { ElMessage } from "element-plus"

defineOptions({
  name: "EditDialog"
})

const visible = ref(false)
const orderType = ref<"flight" | "train" | "hotel" | "taxi">("flight")

const orderInfo = ref<any>({})
const orderTableData = ref<any[]>([])
const invoiceList = ref<any[]>([])
const billList = ref<any[]>([])

const orderBuyerName = ref("")
const orderBuyerTaxNo = ref("")

const formatAmount = (amount: number) => {
  return `¥ ${amount.toFixed(2)}`
}

const isMismatch = computed(() => {
  if (invoiceList.value.length === 0) return false
  const inv = invoiceList.value[0]
  return orderBuyerName.value !== inv.buyerName || orderBuyerTaxNo.value !== inv.buyerTaxNo
})

const isSupplierMismatch = computed(() => {
  if (invoiceList.value.length === 0) return {} as Record<number, { name: boolean; taxNo: boolean }>
  const result: Record<number, { name: boolean; taxNo: boolean }> = {}
  invoiceList.value.forEach((inv: any, idx: number) => {
    result[idx] = {
      name: orderBuyerName.value !== inv.buyerName,
      taxNo: orderBuyerTaxNo.value !== inv.buyerTaxNo
    }
  })
  return result
})

const getSupplierMismatch = (index: number) => {
  return isSupplierMismatch.value[index] || { name: false, taxNo: false }
}

const orderTypeTagMap: Record<string, string> = {
  订: "success",
  改: "warning",
  退: "danger"
}

const mergeSpanMethod = ({ row, column, rowIndex, columnIndex }: any) => {
  if (columnIndex === 3 || columnIndex === 4) {
    if (rowIndex === 0) {
      return { rowspan: 3, colspan: 1 }
    }
    return { rowspan: 0, colspan: 0 }
  }
}

const open = (row: any) => {
  orderInfo.value = row
  orderType.value = getOrderType(row.orderType)

  orderBuyerName.value = row.taxpayername || row.instName || ""
  orderBuyerTaxNo.value = row.taxpayerId || row.buyerTaxNo || "91110000XXXXXXXXXX"

  orderTableData.value = [
    { ...row, orderCategory: "订" },
    { ...row, orderCategory: "改", orderNo: row.orderNo + "-G", reconciliationStatus: "对账中", orderAmount: 920.0 },
    { ...row, orderCategory: "退", orderNo: row.orderNo + "-T", reconciliationStatus: "对账异常", orderAmount: -850.0 }
  ]

  invoiceList.value = (row.invoices || []).map((inv: any, idx: number) => ({
    ...inv,
    employee: row.employee || ""
  }))

  billList.value = invoiceList.value.map((inv: any, idx: number) => ({
    index: idx + 1,
    employee: inv.employee,
    orderNo: row.subOrderNo || row.orderNo,
    expenseType: row.orderType || "",
    expenseAmount: inv.invoiceAmount || 0
  }))

  visible.value = true
}

const getOrderType = (type: string): "flight" | "train" | "hotel" | "taxi" => {
  if (type === "酒店") return "hotel"
  if (type === "火车票") return "train"
  if (type === "打车") return "taxi"
  return "flight"
}

const handleSubmit = () => {
  ElMessage.success("修改成功")
  visible.value = false
}

defineExpose({
  open
})
</script>

<template>
  <el-dialog v-model="visible" title="修改发票核对" width="1100px" destroy-on-close>
    <div class="edit-dialog-content">
      <!-- 上方：订单信息表格 -->
      <el-table :data="orderTableData" border size="small" style="width: 100%" :span-method="mergeSpanMethod">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="orderCategory" label="订单类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="(orderTypeTagMap[row.orderCategory] as any) || 'info'">{{ row.orderCategory }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="orderNo" label="订单号" min-width="160" align="center" />
        <el-table-column label="收票单位" min-width="160" align="center">
          <template #default>
            <el-input
              v-if="isMismatch"
              v-model="orderBuyerName"
              size="small"
              placeholder="请输入收票单位"
            />
            <span v-else>{{ orderBuyerName }}</span>
          </template>
        </el-table-column>
        <el-table-column label="收票单位税号" min-width="200" align="center">
          <template #default>
            <el-input
              v-if="isMismatch"
              v-model="orderBuyerTaxNo"
              size="small"
              placeholder="请输入收票单位税号"
            />
            <span v-else>{{ orderBuyerTaxNo }}</span>
          </template>
        </el-table-column>
        <template v-if="orderType === 'hotel'">
          <el-table-column label="入住日期" width="120" align="center">
            <template #default>
              2026-03-02
            </template>
          </el-table-column>
          <el-table-column label="离店日期" width="120" align="center">
            <template #default>
              2026-03-04
            </template>
          </el-table-column>
          <el-table-column label="入住地" min-width="120" align="center">
            <template #default>
              武汉
            </template>
          </el-table-column>
        </template>
        <template v-else-if="orderType === 'flight'">
          <el-table-column label="出发时间" width="160" align="center">
            <template #default>
              2026-03-01 08:30
            </template>
          </el-table-column>
          <el-table-column label="到达时间" width="160" align="center">
            <template #default>
              2026-03-01 10:45
            </template>
          </el-table-column>
          <el-table-column label="出发地-到达地" min-width="160" align="center">
            <template #default>
              北京-上海
            </template>
          </el-table-column>
        </template>
        <template v-else-if="orderType === 'train'">
          <el-table-column label="出发时间" width="160" align="center">
            <template #default>
              2026-03-03 09:00
            </template>
          </el-table-column>
          <el-table-column label="到达时间" width="160" align="center">
            <template #default>
              2026-03-03 14:30
            </template>
          </el-table-column>
          <el-table-column label="出发地-到达地" min-width="160" align="center">
            <template #default>
              北京-武汉
            </template>
          </el-table-column>
        </template>
        <el-table-column label="订单状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.reconciliationStatus === '对账完成' ? 'success' : 'danger'">
              {{ row.reconciliationStatus }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="employee" label="出差人" width="100" align="center" />
      </el-table>

      <!-- 分割线 -->
      <el-divider content-position="center">供应商发票信息和订单生成的集团内部账单信息对比</el-divider>

      <!-- 下方：左右两个表格 -->
      <div class="bottom-section">
        <div class="left-table">
          <h4 class="section-title">供应商发票信息</h4>
          <el-table :data="invoiceList" border size="small" style="width: 100%">
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column prop="employee" label="出差人" width="80" align="center" />
            <el-table-column label="关联订单号" min-width="140" align="center">
              <template #default="{ row }">
                {{ orderInfo.subOrderNo || orderInfo.orderNo }}
              </template>
            </el-table-column>
            <el-table-column prop="invoiceNo" label="发票号" min-width="140" align="center" />
            <el-table-column label="收票单位" min-width="140" align="center">
              <template #default="{ row, $index }">
                <span :class="{ 'text-danger': getSupplierMismatch($index).name }">{{ row.buyerName }}</span>
              </template>
            </el-table-column>
            <el-table-column label="收票单位税号" min-width="180" align="center">
              <template #default="{ row, $index }">
                <span :class="{ 'text-danger': getSupplierMismatch($index).taxNo }">{{ row.buyerTaxNo }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="billingDate" label="开票日期" width="120" align="center" />
            <el-table-column prop="invoiceAmount" label="发票金额（元）" width="120" align="right">
              <template #default="{ row }">
                {{ formatAmount(row.invoiceAmount || 0) }}
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="right-table">
          <h4 class="section-title">集团内部账单信息</h4>
          <el-table :data="billList" border size="small" style="width: 100%">
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column prop="employee" label="出差人" width="80" align="center" />
            <el-table-column prop="orderNo" label="订单号" min-width="140" align="center" />
            <el-table-column prop="expenseType" label="费用类型" width="100" align="center" />
            <el-table-column label="费用金额" width="140" align="center">
              <template #default="{ row }">
                <el-input-number
                  v-model="row.expenseAmount"
                  :precision="2"
                  :step="0.01"
                  :min="0"
                  size="small"
                  controls-position="right"
                  style="width: 120px"
                />
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </div>

    <template #footer>
      <span class="dialog-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确认修改</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.edit-dialog-content {
  max-height: 65vh;
  overflow-y: auto;
}

.bottom-section {
  display: flex;
  gap: 16px;

  .left-table,
  .right-table {
    flex: 1;
    min-width: 0;
  }
}

.section-title {
  margin: 0 0 8px;
  font-size: 14px;
  color: var(--el-text-color-regular);
  font-weight: 500;
}

.text-danger {
  color: var(--el-color-danger);
  font-weight: bold;
}
</style>
