<script setup lang="ts">
import { computed, onMounted, shallowRef } from "vue"
import { ElMessage } from "element-plus"
import { queryOrderManagement, railwayDemo, updateOrderOwner } from "@/api/railway/gateway"
import { formatYuan } from "@/api/railway/money"
import { previousOrderMonth, type ManagedOrderTicket, type OrderOwner } from "@/api/railway/order-management"
import { shanghaiDate, type SettlementOwner } from "@/api/railway/reconciliation"
import { settlementAmounts, settlementOwnerLabels } from "@/api/railway/settlement-month"

const ownerLabels = { ...settlementOwnerLabels, other: "其他" }
const kindLabels = { sale: "订票", resign: "改签", refund: "退票" }
const kindTags = { sale: "success", resign: "warning", refund: "danger" } as const
const lastMonth = previousOrderMonth()
const month = shallowRef(lastMonth)
const owner = shallowRef<OrderOwner | undefined>("other")
const rows = shallowRef<ManagedOrderTicket[]>([])
const page = shallowRef(1)
const pageSize = 20
const busy = shallowRef(false)
const error = shallowRef("")
const selected = shallowRef<ManagedOrderTicket>()
const detailsOpen = shallowRef(false)
const editable = computed(() => month.value === lastMonth)
const draftOwner = shallowRef<SettlementOwner>()
const saving = shallowRef(false)
const saveError = shallowRef("")
const filtered = computed(() => {
  const selectedOwner = owner.value
  return selectedOwner ? rows.value.filter((row) => row.owner === selectedOwner) : rows.value
})
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const amountFields = computed(() => (selected.value?.kind ? settlementAmounts[selected.value.kind] : {}))

async function load() {
  if (busy.value || !month.value) return
  busy.value = true
  error.value = ""
  rows.value = []
  page.value = 1
  try {
    rows.value = await queryOrderManagement(month.value)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "账期订单查询失败"
  } finally {
    busy.value = false
  }
}

function view(row: ManagedOrderTicket) {
  selected.value = row
  draftOwner.value = row.owner === "other" ? undefined : row.owner
  saveError.value = ""
  detailsOpen.value = true
}

function changeMonth() {
  if (!editable.value && owner.value === "other") owner.value = "group"
  void load()
}

async function saveOwner() {
  const row = selected.value
  const nextOwner = draftOwner.value
  if (!editable.value || saving.value || !row || !nextOwner) return
  saving.value = true
  saveError.value = ""
  try {
    await updateOrderOwner({
      month: month.value,
      orderDate: row.orderDate,
      sequenceNo: row.sequenceNo,
      owner: nextOwner
    })
    rows.value = rows.value.map((ticket) =>
      ticket.orderDate === row.orderDate && ticket.sequenceNo === row.sequenceNo
        ? { ...ticket, owner: nextOwner }
        : ticket
    )
    page.value = Math.min(page.value, Math.max(1, Math.ceil(filtered.value.length / pageSize)))
    detailsOpen.value = false
    ElMessage.success("归属方已更新")
  } catch (cause) {
    saveError.value = cause instanceof Error ? cause.message : "归属方修改失败"
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="app-container">
    <el-card shadow="never" class="search-card">
      <el-form inline :disabled="busy || saving" @submit.prevent="load">
        <el-form-item label="账期">
          <el-date-picker
            v-model="month"
            type="month"
            value-format="YYYYMM"
            :clearable="false"
            :disabled="busy"
            :disabled-date="(date: Date) => shanghaiDate(date).slice(0, 6) > lastMonth"
            @change="changeMonth"
          />
        </el-form-item>
        <el-form-item label="归属方">
          <el-select
            v-model="owner"
            clearable
            :value-on-clear="() => undefined"
            placeholder="全部"
            style="width: 120px"
            @change="page = 1"
          >
            <el-option v-for="(label, value) in ownerLabels" :key="value" :label="label" :value="value" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button native-type="submit" type="primary" :loading="busy">查询</el-button>
        </el-form-item>
        <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
      </el-form>
    </el-card>
    <el-card shadow="never">
      <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />
      <el-table v-loading="busy" :data="visible" :empty-text="error ? '查询失败' : '暂无符合条件的订单'" stripe>
        <el-table-column label="订单日期" prop="orderDate" min-width="110" />
        <el-table-column label="订单号" prop="sequenceNo" min-width="150" show-overflow-tooltip />
        <el-table-column label="票号" prop="ticketNo" min-width="140" show-overflow-tooltip />
        <el-table-column label="类型" width="80">
          <template #default="{ row }">
            <el-tag v-if="row.kind" :type="kindTags[row.kind as keyof typeof kindTags]">
              {{ kindLabels[row.kind as keyof typeof kindLabels] }}
            </el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="车次" prop="fields.trainCode" min-width="80" />
        <el-table-column label="票价" min-width="110" align="right">
          <template #default="{ row }">{{ formatYuan(row.fields.ticketPrice) }}</template>
        </el-table-column>
        <el-table-column label="归属方" width="90">
          <template #default="{ row }">
            <span :class="{ 'unassigned-owner': row.owner === 'other' }">{{
              ownerLabels[row.owner as OrderOwner]
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="view(row)">{{ editable ? "修改" : "查看" }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="page"
        class="pagination"
        layout="total, prev, pager, next"
        :page-size="pageSize"
        :total="filtered.length"
      />
    </el-card>

    <el-dialog
      v-model="detailsOpen"
      :title="editable ? '修改归属方' : '票款明细'"
      width="min(560px, 95vw)"
      :show-close="!saving"
      :close-on-click-modal="!saving"
      :close-on-press-escape="!saving"
    >
      <el-descriptions v-if="selected" :column="1" border>
        <el-descriptions-item label="订单号">{{ selected.sequenceNo }}</el-descriptions-item>
        <el-descriptions-item label="票号">{{ selected.ticketNo }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ selected.kind ? kindLabels[selected.kind] : "—" }}</el-descriptions-item>
        <el-descriptions-item label="归属方">
          <el-select v-if="editable" v-model="draftOwner" placeholder="请选择归属方" :disabled="saving">
            <el-option v-for="(label, value) in settlementOwnerLabels" :key="value" :label="label" :value="value" />
          </el-select>
          <span v-else :class="{ 'unassigned-owner': selected.owner === 'other' }">{{
            ownerLabels[selected.owner]
          }}</span>
        </el-descriptions-item>
        <template v-if="selected.kind === 'resign'">
          <el-descriptions-item label="改签票号">{{ selected.fields.resignTicketNo ?? "—" }}</el-descriptions-item>
          <el-descriptions-item label="改签车次">{{ selected.fields.resignTrainCode ?? "—" }}</el-descriptions-item>
        </template>
        <el-descriptions-item v-for="(label, field) in amountFields" :key="field" :label="label">
          {{ formatYuan(selected.fields[field]) }}
        </el-descriptions-item>
      </el-descriptions>
      <el-alert v-if="saveError" :title="saveError" type="error" show-icon :closable="false" />
      <template v-if="editable" #footer>
        <el-button :disabled="saving" @click="detailsOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!draftOwner" @click="saveOwner">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.search-card {
  margin-bottom: 16px;
}
.search-card :deep(.el-form) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 24px;
}
.search-card :deep(.el-form-item) {
  margin: 0;
}
.unassigned-owner {
  color: var(--el-color-danger);
}
.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
