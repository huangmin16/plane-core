<script setup lang="ts">
import { ref } from "vue"
import { ElMessageBox } from "element-plus"
import type { RailwayCommand } from "@/api/railway/gateway"
import {
  invoiceDifferences,
  invoiceFields,
  type InvoiceDay,
  type InvoiceFields,
  type InvoiceRecord
} from "@/api/railway/reconciliation"

defineProps<{ day: InvoiceDay; busy: boolean }>()
const emit = defineEmits<{ command: [command: RailwayCommand] }>()
const statuses = { pending: "开票处理中", unissued: "待开票", issued: "已开票", failed: "开票失败" }
const edit = ref<{ id: string; stored: InvoiceFields }>()
const fieldsInvalid = (fields: InvoiceFields) =>
  !fields.invoiceNo.trim() ||
  !fields.title.trim() ||
  !fields.taxId.trim() ||
  !Number.isSafeInteger(fields.amountFen) ||
  fields.amountFen < 0

function startEdit(record: InvoiceRecord) {
  if (!record.issued) return
  edit.value = { id: record.id, stored: { ...(record.stored ?? record.issued) } }
}
async function handle(record: InvoiceRecord, type: "invoice-bank" | "invoice-railway") {
  const result = await ElMessageBox.prompt("请填写差异说明", type === "invoice-bank" ? "推送银行" : "反馈 12306", {
    inputValidator: (value) => Boolean(value?.trim()) || "请填写差异说明",
    confirmButtonText: "提交",
    cancelButtonText: "取消"
  }).catch(() => undefined)
  if (result) emit("command", { type, id: record.id, note: result.value.trim() })
}
function save() {
  if (!edit.value || fieldsInvalid(edit.value.stored)) return
  emit("command", { type: "invoice-edit", ...edit.value })
  edit.value = undefined
}
function formatTime(value?: string) {
  return value
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      }).format(new Date(value))
    : "—"
}
</script>

<template>
  <section>
    <div class="sync">
      <span>上次采集 {{ formatTime(day.sync.lastRunAt) }}</span>
      <span>下次采集 {{ formatTime(day.sync.nextRunAt) }}</span>
      <el-button :disabled="busy" @click="emit('command', { type: 'invoice-sync' })">立即获取发票</el-button>
    </div>
    <el-alert v-if="day.sync.error" :title="day.sync.error" type="error" :closable="false" />
    <el-table :data="day.invoices" row-key="id" empty-text="该日期暂无发票记录">
      <el-table-column type="expand">
        <template #default="{ row }">
          <el-descriptions border :column="1" class="comparison">
            <el-descriptions-item v-for="(label, key) in invoiceFields" :key="key" :label="label">
              <span>已开票 {{ row.issued?.[key] ?? "—" }}</span>
              <span :class="{ mismatch: invoiceDifferences(row).includes(key) }">
                系统存档 {{ row.stored?.[key] ?? "—" }}
              </span>
            </el-descriptions-item>
          </el-descriptions>
        </template>
      </el-table-column>
      <el-table-column prop="ownerName" label="结算方" min-width="145" />
      <el-table-column label="归属" width="92">
        <template #default="{ row }">{{ row.owner === "bank" ? "银行" : "子公司" }}</template>
      </el-table-column>
      <el-table-column prop="issued.invoiceNo" label="发票号码" min-width="145" />
      <el-table-column label="状态" min-width="130">
        <template #default="{ row }">
          <el-tag v-if="row.issued" :type="invoiceDifferences(row).length ? 'danger' : 'success'">
            {{ invoiceDifferences(row).length ? "存档有差异" : "核对一致" }}
          </el-tag>
          <span v-else>{{ statuses[row.status as InvoiceRecord["status"]] }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="handling" label="处理记录" min-width="170" />
      <el-table-column label="操作" min-width="230">
        <template #default="{ row }">
          <el-button
            v-if="row.status === 'unissued' || row.status === 'failed'"
            link
            type="primary"
            :disabled="busy"
            @click="emit('command', { type: 'invoice-issue', id: row.id })"
            >手动开票</el-button
          >
          <template v-if="invoiceDifferences(row).length">
            <el-button
              v-if="row.owner === 'bank'"
              link
              type="primary"
              :disabled="busy"
              @click="handle(row, 'invoice-bank')"
            >
              推送银行
            </el-button>
            <template v-else>
              <el-button link type="primary" :disabled="busy" @click="startEdit(row)">修改存档</el-button>
              <el-button link type="primary" :disabled="busy" @click="handle(row, 'invoice-railway')"
                >反馈 12306</el-button
              >
            </template>
          </template>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog :model-value="Boolean(edit)" title="修改子公司发票存档" @close="edit = undefined">
      <el-form v-if="edit" label-width="135px" :disabled="busy">
        <el-form-item label="发票号码"><el-input v-model="edit.stored.invoiceNo" /></el-form-item>
        <el-form-item label="发票抬头"><el-input v-model="edit.stored.title" /></el-form-item>
        <el-form-item label="纳税人识别号"><el-input v-model="edit.stored.taxId" /></el-form-item>
        <el-form-item label="价税合计（分）"
          ><el-input-number v-model="edit.stored.amountFen" :min="0" :precision="0"
        /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="edit = undefined">取消</el-button>
        <el-button type="primary" :disabled="!edit || fieldsInvalid(edit.stored) || busy" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<style scoped>
.sync {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 16px;
}
.comparison {
  margin: 12px 24px;
}
.comparison span + span {
  margin-left: 24px;
}
.mismatch {
  color: var(--el-color-danger);
}
</style>
