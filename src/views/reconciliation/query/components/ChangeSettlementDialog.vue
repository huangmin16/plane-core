<script lang="ts" setup>
import { ref, computed } from "vue"
import { ElMessage } from "element-plus"

defineOptions({
  name: "ChangeSettlementDialog"
})

const emit = defineEmits<{
  (e: "confirm", orders: any[], settlementParty: string): void
}>()

const visible = ref(false)
const orders = ref<any[]>([])
const selectedSettlementParty = ref("")

// 结算方选项
const settlementPartyOptions = ref([
  { label: "北京分行", value: "北京分行" },
  { label: "上海分行", value: "上海分行" },
  { label: "广州分行", value: "广州分行" },
  { label: "深圳分行", value: "深圳分行" },
  { label: "杭州分行", value: "杭州分行" },
  { label: "南京分行", value: "南京分行" },
  { label: "武汉分行", value: "武汉分行" },
  { label: "西安分行", value: "西安分行" },
  { label: "重庆分行", value: "重庆分行" },
  { label: "天津分行", value: "天津分行" }
])

const title = computed(() => `修改结算方`)

const open = (list: any[]) => {
  orders.value = Array.isArray(list) ? list : []
  selectedSettlementParty.value = ""
  visible.value = true
}

const handleConfirm = () => {
  if (!selectedSettlementParty.value) {
    ElMessage.warning("请选择目标结算方")
    return
  }
  emit("confirm", orders.value, selectedSettlementParty.value)
  visible.value = false
  ElMessage.success(`已将 ${orders.value.length} 笔订单结算方修改为 ${selectedSettlementParty.value}`)
}

defineExpose({ open })
</script>

<template>
  <el-dialog v-model="visible" :title="title" width="900px" top="5vh">
    <el-alert title="支持选择将下列订单移动至结算方" type="info" show-icon :closable="false" />

    <div class="settlement-select-wrapper">
      <span class="label">请选择结算方：</span>
      <el-select v-model="selectedSettlementParty" placeholder="请选择结算方" style="width: 240px">
        <el-option v-for="item in settlementPartyOptions" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
    </div>

    <el-table :data="orders" border stripe style="width: 100%; margin-top: 12px" row-key="orderNo">
      <el-table-column prop="orderNo" label="订单号" min-width="160" align="center" />
      <el-table-column prop="travelAppNo" label="出差申请单号" width="150" align="center" />
      <el-table-column prop="batchNo" label="结算批次" width="150" align="center" />
      <el-table-column prop="supplier" label="供应商" width="120" align="center" />
      <el-table-column prop="employee" label="员工" width="120" align="center" />
      <el-table-column prop="settlementParty" label="当前结算方" width="120" align="center" />
      <el-table-column prop="orderAmount" label="订单金额" width="120" align="right">
        <template #default="{ row }">¥ {{ Number(row.orderAmount || 0).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column prop="reconciliationStatus" label="对账状态" width="120" align="center" />
    </el-table>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="orders.length === 0" @click="handleConfirm">确认修改</el-button>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.settlement-select-wrapper {
  display: flex;
  align-items: center;
  margin-top: 16px;
  gap: 8px;

  .label {
    font-size: 14px;
    color: var(--el-text-color-regular);
    white-space: nowrap;
  }
}
</style>
