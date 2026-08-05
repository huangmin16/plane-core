<script lang="ts" setup>
import { ref } from "vue"
import { ElMessage } from "element-plus"

defineOptions({
  name: "PullOrdersDialog"
})

const emit = defineEmits<{
  (e: "confirm"): void
}>()

const visible = ref(false)
const currentRow = ref<any>(null)

// 模拟子订单数据
const subOrders = ref([
  {
    orderNo: "SUB-ORD-001",
    passenger: "张三",
    flightNo: "MU5101",
    departure: "北京",
    arrival: "上海",
    amount: 1250.0,
    status: "核对成功"
  },
  {
    orderNo: "SUB-ORD-002",
    passenger: "李四",
    flightNo: "CA1801",
    departure: "北京",
    arrival: "广州",
    amount: 1500.0,
    status: "核对成功"
  },
  {
    orderNo: "SUB-ORD-003",
    passenger: "王五",
    flightNo: "ZH9001",
    departure: "深圳",
    arrival: "成都",
    amount: 800.0,
    status: "核对失败"
  }
])

const loading = ref(false)

const open = (row: any) => {
  currentRow.value = row
  visible.value = true
}

const handleConfirm = async () => {
  loading.value = true
  try {
    // 模拟API请求
    await new Promise((resolve) => setTimeout(resolve, 1000))
    emit("confirm")
    ElMessage.success("拉取订单成功")
    visible.value = false
  } catch (error) {
    console.error(error)
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>

<template>
  <el-dialog v-model="visible" title="拉取订单确认" width="1000px" top="5vh">
    <el-alert
      style="margin-bottom: 12px"
      title="重新拉取订单后，需要重新核对，请注意。"
      type="warning"
      show-icon
      :closable="false"
    />
    <el-table :data="subOrders" border stripe style="width: 100%">
      <el-table-column prop="orderNo" label="子订单号" align="center" />
      <el-table-column prop="passenger" label="乘客/入住人" width="120" align="center" />
      <el-table-column prop="flightNo" label="航班号/房间号" width="120" align="center" />
      <el-table-column prop="departure" label="出发地/入住地" width="120" align="center" />
      <el-table-column prop="arrival" label="到达地/退房地" width="120" align="center" />
      <el-table-column prop="amount" label="金额" width="120" align="right">
        <template #default="{ row }"> ¥ {{ Number(row.amount || 0).toFixed(2) }} </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status === '核对成功' ? 'success' : 'warning'">
            {{ row.status }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="success" :loading="loading" @click="handleConfirm">确认拉取</el-button>
    </template>
  </el-dialog>
</template>
