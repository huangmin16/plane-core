<script setup lang="ts">
import { computed, onMounted, shallowRef } from "vue"
import { apiClasses, apiTypes } from "@/api/railway/api-fees"
import { officialInterfaceName } from "@/api/railway/catalog"
import { quarterCallDates, settlementQuarters } from "@/api/railway/client"
import { queryTrafficFees, railwayDemo, railwayGateway } from "@/api/railway/gateway"
import { formatYuan } from "@/api/railway/money"
import { shanghaiDate } from "@/api/railway/reconciliation"
import { postalSettlementParties } from "@/api/railway/settlement-parties"
import type { TrafficFeeEditRecord, TrafficFeeQuery, TrafficFeeRow } from "@/api/railway/traffic-fees"

const quarters = settlementQuarters(shanghaiDate())
const quarter = shallowRef(quarters.length)
const range = shallowRef<[string, string]>()
const settlementParty = shallowRef("")
const apiType = shallowRef("")
const filters = shallowRef({ settlementParty: "", apiType: "" })
const result = shallowRef<TrafficFeeRow[]>()
const activeQuery = shallowRef<TrafficFeeQuery>()
const busy = shallowRef(false)
const error = shallowRef("")
const receipt = shallowRef("")
const editing = shallowRef<TrafficFeeRow>()
const selectedId = shallowRef("")
const targetParty = shallowRef("")
const requestSuccess = shallowRef<number>()
const saving = shallowRef(false)
const editError = shallowRef("")
const recordKey = (record: TrafficFeeEditRecord) => JSON.stringify([record.date, record.id])
const selectedRecord = computed(() =>
  editing.value?.editableRecords?.find((record) => recordKey(record) === selectedId.value)
)
const canSave = computed(() => {
  const row = editing.value
  const record = selectedRecord.value
  const count = requestSuccess.value
  return (
    row &&
    record &&
    count !== undefined &&
    Number.isSafeInteger(count) &&
    count >= (record.fromUnassigned ? 1 : 0) &&
    count <= record.maxRequestSuccess &&
    postalSettlementParties.includes(targetParty.value) &&
    (count !== record.requestSuccess || targetParty.value !== row.subcompanyName)
  )
})
const percent = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 2 })
const rows = computed(() =>
  (result.value ?? []).filter(
    (row) =>
      (!filters.value.apiType || row.apiType === filters.value.apiType) &&
      (!filters.value.settlementParty || row.subcompanyName === filters.value.settlementParty)
  )
)

function clearResults() {
  activeQuery.value = undefined
  result.value = undefined
  error.value = ""
  receipt.value = ""
}

function changeQuarter() {
  range.value = undefined
  clearResults()
}

async function search() {
  if (busy.value || saving.value) return
  clearResults()
  busy.value = true
  try {
    const yesterday = shanghaiDate(new Date(Date.now() - 86400000))
    const query = quarterCallDates(quarters[quarter.value - 1], yesterday, range.value)
    filters.value = { settlementParty: settlementParty.value, apiType: apiType.value }
    result.value = await queryTrafficFees(query)
    activeQuery.value = query
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "查询火车流量费失败"
  } finally {
    busy.value = false
  }
}

function recordLabel(record: TrafficFeeEditRecord) {
  return `${record.date} · ${apiClasses[record.apiClass]} · ${officialInterfaceName(record.apiUrl)}（${record.requestSuccess} 次）`
}

function resetEditFields() {
  targetParty.value = editing.value?.subcompanyName ?? ""
  requestSuccess.value = selectedRecord.value?.requestSuccess
  editError.value = ""
}

function startEdit(row: TrafficFeeRow) {
  const record = row.editableRecords?.[0]
  if (busy.value || saving.value || !record) return
  editing.value = row
  selectedId.value = recordKey(record)
  resetEditFields()
}

async function saveEdit() {
  const query = activeQuery.value
  const record = selectedRecord.value
  const count = requestSuccess.value
  if (!query || !record || count === undefined || !canSave.value || saving.value) return
  saving.value = true
  editError.value = ""
  try {
    const response = await railwayGateway.command(record.date, {
      type: "edit-traffic-fee",
      id: record.id,
      revision: record.revision,
      fromUnassigned: record.fromUnassigned,
      settlementParty: targetParty.value,
      requestSuccess: count
    })
    receipt.value = response.message
    editing.value = undefined
    error.value = ""
    try {
      result.value = await queryTrafficFees(query)
    } catch (cause) {
      result.value = undefined
      error.value = cause instanceof Error ? cause.message : "刷新流量费核对结果失败"
    }
  } catch (cause) {
    editError.value = cause instanceof Error ? cause.message : "修改流量费记录失败"
  } finally {
    saving.value = false
  }
}

onMounted(search)
</script>

<template>
  <div>
    <el-card shadow="never" class="search-card">
      <el-form inline :disabled="busy || saving" @submit.prevent="search">
        <el-form-item label="结算方">
          <el-select v-model="settlementParty" filterable clearable placeholder="全部" style="width: 180px">
            <el-option v-for="party in postalSettlementParties" :key="party" :label="party" :value="party" />
          </el-select>
        </el-form-item>
        <el-form-item label="账期">
          <el-select v-model="quarter" style="width: 180px" @change="changeQuarter">
            <el-option v-for="option in quarters" :key="option.value" :label="option.label" :value="option.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="调用日期">
          <el-date-picker
            v-model="range"
            type="daterange"
            value-format="YYYYMMDD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
        </el-form-item>
        <el-form-item label="接口类型">
          <el-select v-model="apiType" clearable placeholder="全部" style="width: 160px">
            <el-option v-for="(label, value) in apiTypes" :key="value" :label="label" :value="value" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button native-type="submit" type="primary" :loading="busy">查询</el-button></el-form-item>
        <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
      </el-form>
    </el-card>
    <el-card shadow="never" v-loading="busy || saving">
      <el-alert v-if="error" :title="error" type="error" :closable="false" />
      <el-alert v-if="receipt" :title="receipt" type="success" :closable="false" class="edit-notice" />
      <template v-if="result">
        <p class="table-note">占比按同类型全部有效请求计算，分摊费用按 12306 抵扣后实付费计算。</p>
        <el-table :data="rows" stripe empty-text="暂无流量费记录">
          <el-table-column prop="subcompanyName" label="结算方" min-width="140" />
          <el-table-column prop="subcompanyNo" label="公司编号" min-width="130">
            <template #default="{ row }">{{ row.subcompanyNo ?? "" }}</template>
          </el-table-column>
          <el-table-column label="接口类型" min-width="160">
            <template #default="{ row }">{{ apiTypes[row.apiType] }}</template>
          </el-table-column>
          <el-table-column prop="requestSuccess" label="有效请求次数" min-width="130" align="right" />
          <el-table-column label="同类型占比" min-width="120" align="right">
            <template #default="{ row }">{{ percent.format(row.share) }}</template>
          </el-table-column>
          <el-table-column label="分摊费用" min-width="130" align="right">
            <template #default="{ row }">{{ row.feeFen === null ? "待核对" : formatYuan(row.feeFen) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="88" align="center" fixed="right">
            <template #default="{ row }">
              <el-button v-if="row.editableRecords?.length" type="primary" link @click="startEdit(row)">修改</el-button>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </el-card>
    <el-dialog
      :model-value="Boolean(editing)"
      title="修改流量费记录"
      width="min(640px, 92vw)"
      :show-close="!saving"
      :close-on-click-modal="!saving"
      :close-on-press-escape="!saving"
      @close="editing = undefined"
    >
      <el-alert v-if="editError" :title="editError" type="error" :closable="false" class="edit-notice" />
      <el-form v-if="editing" :disabled="saving" label-width="110px" @submit.prevent="saveEdit">
        <el-form-item label="调用记录">
          <el-select v-model="selectedId" filterable @change="resetEditFields">
            <el-option
              v-for="record in editing.editableRecords"
              :key="recordKey(record)"
              :label="recordLabel(record)"
              :value="recordKey(record)"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="结算方">
          <el-select v-model="targetParty" filterable placeholder="请选择结算方">
            <el-option v-for="party in postalSettlementParties" :key="party" :label="party" :value="party" />
          </el-select>
        </el-form-item>
        <el-form-item label="有效请求次数">
          <el-input-number
            v-model="requestSuccess"
            :min="selectedRecord?.fromUnassigned ? 1 : 0"
            :max="selectedRecord?.maxRequestSuccess"
            :precision="0"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="editing = undefined">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!canSave" @click="saveEdit">保存</el-button>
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
.table-note {
  margin: 0 0 12px;
  color: var(--el-text-color-secondary);
  font-size: 14px;
}
.edit-notice {
  margin-bottom: 12px;
}
</style>
