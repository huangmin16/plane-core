<script lang="ts" setup>
import { ref } from "vue"
import { ElMessage } from "element-plus"

defineOptions({
  name: "EditDeadlineDialog"
})

const visible = ref(false)
const currentDeadlineRow = ref<any>(null)
const newDeadline = ref("")

// 限制为当日之后的日期
const disabledDate = (time: Date) => {
  return time.getTime() <= Date.now()
}

const open = (row: any) => {
  currentDeadlineRow.value = row
  newDeadline.value = row.reconciliationDeadline || ""
  visible.value = true
}

const submitEditDeadline = () => {
  if (!newDeadline.value) {
    ElMessage.warning("请选择对账截止日期")
    return
  }
  if (currentDeadlineRow.value) {
    currentDeadlineRow.value.reconciliationDeadline = newDeadline.value
    ElMessage.success(`对账截止日期修改成功`)
  }
  visible.value = false
}

defineExpose({
  open
})
</script>

<template>
  <el-dialog v-model="visible" title="修改对账截止日期" width="500px">
    <div v-if="currentDeadlineRow">
      <el-descriptions :column="2" border class="mb-4">
        <el-descriptions-item label="结算批次号" :span="2">{{ currentDeadlineRow.batchNo }}</el-descriptions-item>
        <el-descriptions-item label="账单日期">{{ currentDeadlineRow.billDate }}</el-descriptions-item>
        <el-descriptions-item label="供应商">{{ currentDeadlineRow.supplier }}</el-descriptions-item>
      </el-descriptions>

      <el-form label-width="120px" class="mt-4">
        <el-form-item label="对账截止日期" required>
          <el-date-picker
            v-model="newDeadline"
            type="date"
            placeholder="选择日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            :disabled-date="disabledDate"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" @click="submitEditDeadline">确定</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.mb-4 {
  margin-bottom: 16px;
}
.mt-4 {
  margin-top: 16px;
}
</style>
