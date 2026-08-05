<script lang="ts" setup>
import { ref } from "vue"

defineOptions({
  name: "ViewInvoiceDialog"
})

const visible = ref(false)
const invoiceDetails = ref<any[]>([])

// 格式化金额
const formatAmount = (amount: number) => {
  return `¥ ${amount.toFixed(2)}`
}

const open = (details: any[]) => {
  invoiceDetails.value = details || []
  visible.value = true
}

defineExpose({
  open
})
</script>

<template>
  <el-dialog v-model="visible" title="发票详情" width="800px">
    <el-collapse v-if="invoiceDetails.length > 0" model-value="0">
      <el-collapse-item
        v-for="(invoice, index) in invoiceDetails"
        :key="index"
        :title="`发票 ${index + 1}：${invoice.invoiceNo}`"
        :name="String(index)"
      >
        <el-descriptions :column="2" border>
          <el-descriptions-item label="发票号">{{ invoice.invoiceNo }}</el-descriptions-item>
          <el-descriptions-item label="发票代码">{{ invoice.invoiceCode }}</el-descriptions-item>
          <el-descriptions-item label="发票类型">{{ invoice.invoiceType }}</el-descriptions-item>
          <el-descriptions-item label="发票金额">
            <span class="text-danger">{{ formatAmount(invoice.invoiceAmount || 0) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="购方名称" :span="2">{{ invoice.buyerName }}</el-descriptions-item>
          <el-descriptions-item label="购方税号" :span="2">{{ invoice.buyerTaxNo }}</el-descriptions-item>
          <el-descriptions-item label="开票日期" :span="2">{{ invoice.billingDate }}</el-descriptions-item>
        </el-descriptions>
      </el-collapse-item>
    </el-collapse>
    <el-empty v-else description="暂无发票信息" />
    <template #footer>
      <span class="dialog-footer">
        <el-button @click="visible = false">关闭</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.text-danger {
  color: var(--el-color-danger);
  font-weight: bold;
}
</style>
