<script lang="ts" setup>
import { ref } from "vue"

defineOptions({
  name: "ViewOrderDialog"
})

const visible = ref(false)
const currentBatchNo = ref("")

// 模拟的批次下订单数据（折叠卡片展示使用）
const batchOrdersData = ref<any[]>([])

// 格式化金额
const formatAmount = (amount: number) => {
  return `¥ ${amount.toFixed(2)}`
}

const open = (row: any, ordersData: any[]) => {
  currentBatchNo.value = row.orderNo // 示例中用 orderNo 代替 batchNo
  batchOrdersData.value = ordersData || []
  visible.value = true
}

defineExpose({
  open
})
</script>

<template>
  <el-dialog v-model="visible" :title="`批次订单详情 - ${currentBatchNo}`" width="800px">
    <el-collapse accordion>
      <el-collapse-item v-for="(order, index) in batchOrdersData" :key="index" :name="index">
        <template #title>
          <div class="collapse-title">
            <span class="order-no">订单号：{{ order.orderNo }}</span>
            <span class="order-amount">金额：{{ formatAmount(order.amount) }}</span>
          </div>
        </template>
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="乘机人">{{ order.passenger }}</el-descriptions-item>
          <el-descriptions-item label="航班号">{{ order.flightNo }}</el-descriptions-item>
          <el-descriptions-item label="出发地">{{ order.departure }}</el-descriptions-item>
          <el-descriptions-item label="目的地">{{ order.arrival }}</el-descriptions-item>
        </el-descriptions>
      </el-collapse-item>
    </el-collapse>
  </el-dialog>
</template>

<style lang="scss" scoped>
.collapse-title {
  display: flex;
  justify-content: space-between;
  width: 100%;
  padding-right: 20px;
  .order-no {
    font-weight: bold;
    color: #409eff;
  }
  .order-amount {
    color: #f56c6c;
    font-weight: bold;
  }
}
</style>
