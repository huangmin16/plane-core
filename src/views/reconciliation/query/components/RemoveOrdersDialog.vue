<script lang="ts" setup>
import { computed, ref } from "vue"

defineOptions({
  name: "RemoveOrdersDialog"
})

const emit = defineEmits<{
  (e: "confirm", orders: any[]): void
}>()

const visible = ref(false)
const orders = ref<any[]>([])

const title = computed(() => `移除订单确认（${orders.value.length}）`)

const open = (list: any[]) => {
  orders.value = Array.isArray(list) ? list : []
  visible.value = true
}

const handleConfirm = () => {
  emit("confirm", orders.value)
  visible.value = false
}

defineExpose({ open })
</script>

<template>
  <el-dialog v-model="visible" :title="title" width="900px" top="5vh">
    <el-alert title="移除后该订单将不再属于当前结算批次，请确认是否继续。" type="warning" show-icon :closable="false" />
    <el-table :data="orders" border stripe style="width: 100%; margin-top: 12px" row-key="orderNo">
      <el-table-column prop="orderNo" label="订单号" min-width="160" align="center" />
      <el-table-column prop="travelAppNo" label="出差申请单号" width="150" align="center" />
      <el-table-column prop="batchNo" label="结算批次" width="150" align="center" />
      <el-table-column prop="supplier" label="供应商" width="120" align="center" />
      <el-table-column prop="employee" label="员工" width="120" align="center" />
      <el-table-column prop="orderAmount" label="订单金额" width="120" align="right">
        <template #default="{ row }">¥ {{ Number(row.orderAmount || 0).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column prop="billAmount" label="账单金额" width="120" align="right">
        <template #default="{ row }">¥ {{ Number(row.billAmount || 0).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column prop="reconciliationStatus" label="对账状态" width="120" align="center" />
    </el-table>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="danger" :disabled="orders.length === 0" @click="handleConfirm">确认移除</el-button>
    </template>
  </el-dialog>
</template>
