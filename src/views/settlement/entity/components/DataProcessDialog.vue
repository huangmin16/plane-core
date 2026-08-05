<script setup lang="ts">
import { ref, watch } from "vue"
import { ElMessage } from "element-plus"
import type { SettlementEntity } from "../config"

const props = defineProps<{
  visible: boolean
  selectedEntities: SettlementEntity[]
}>()

const emit = defineEmits<{
  (e: "update:visible", value: boolean): void
  (e: "saved"): void
}>()

const formData = ref({
  timeRange: [] as string[],
  operationType: "push" as "push" | "export"
})

const handleClose = () => {
  emit("update:visible", false)
}

const handleConfirm = () => {
  if (formData.value.timeRange.length !== 2) {
    ElMessage.error("请选择时间范围")
    return
  }

  const entityNames = props.selectedEntities.map((e) => e.name).join("、")
  const operationText = formData.value.operationType === "push" ? "推送" : "导出"

  ElMessage.success(`已发起${operationText}操作：${entityNames}`)
  emit("saved")
}
</script>

<template>
  <el-dialog :model-value="visible" title="数据处理" width="600px" @close="handleClose">
    <el-form :model="formData" label-width="100px">
      <el-form-item label="已选主体">
        <div class="selected-entities">
          <el-tag v-for="entity in selectedEntities" :key="entity.id" style="margin-right: 8px; margin-bottom: 8px">
            {{ entity.name }}
          </el-tag>
        </div>
      </el-form-item>
      <el-form-item label="操作类型">
        <el-radio-group v-model="formData.operationType">
          <el-radio value="push">推送数据给供应商</el-radio>
          <el-radio value="export">导出数据为Excel</el-radio>
        </el-radio-group>
      </el-form-item>
      <!-- <el-form-item label="操作说明">
        <div class="operation-desc">
          <p v-if="formData.operationType === 'push'">
            推送：将订单数据通过API推送给供应商系统，供应商将使用最新数据刷新其系统。
          </p>
          <p v-else>导出：生成Excel文件供下载，包含所选结算主体在指定时间范围内的订单数据。</p>
        </div>
      </el-form-item> -->
    </el-form>
    <template #footer>
      <span class="dialog-footer">
        <el-button @click="handleClose">取消</el-button>
        <el-button type="primary" @click="handleConfirm">确认执行</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.selected-entities {
  display: flex;
  flex-wrap: wrap;
}

.operation-desc {
  color: #666;
  font-size: 14px;
  line-height: 1.6;
  p {
    margin: 0;
  }
}
</style>
