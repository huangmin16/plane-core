<script setup lang="ts">
import { onMounted, ref, shallowRef } from "vue"
import { ElMessageBox } from "element-plus"
import { railwayDemo } from "@/api/railway/gateway"
import {
  searchTrainInvoices,
  queryTrainInvoice,
  type TrainInvoiceSearch,
  type TrainInvoiceListRow,
  actTrainInvoice,
  type TrainInvoiceQuery,
  type TrainInvoice
} from "@/api/railway/train-invoice"
const form = ref<TrainInvoiceSearch>({ sequenceNo: "", issuerName: "", subcompanyName: "", travelEndDate: "" })
const rows = shallowRef<TrainInvoiceListRow[]>([])
function selectRow(row: TrainInvoiceListRow) {
  result.value = row
  queried.value = {
    sequenceNo: row.sequenceNo,
    ticketNo: row.ticketNo,
    fileType: row.fileType,
    voucherType: row.voucherType
  }
}
const result = shallowRef<TrainInvoice>()
const queried = shallowRef<TrainInvoiceQuery>()
const busy = ref(false)
const error = ref("")
const receipt = ref("")
const details = ref(false)
const voucherTypes = { "1": "售票（含区段停运、在途折返、席位置换）", "2": "退票费", "5": "改签费" }
async function run(work: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ""
  receipt.value = ""
  try {
    await work()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "操作失败"
  } finally {
    busy.value = false
  }
}
function resetSearch() {
  form.value = { sequenceNo: "", issuerName: "", subcompanyName: "", travelEndDate: "" }
  return search()
}
function viewRow(row: TrainInvoiceListRow) {
  selectRow(row)
  details.value = true
}
function changeRow(row: TrainInvoiceListRow) {
  selectRow(row)
  return apply("change")
}
function downloadRow(row: TrainInvoiceListRow) {
  return run(async () => {
    const query: TrainInvoiceQuery = {
      sequenceNo: row.sequenceNo,
      ticketNo: row.ticketNo,
      voucherType: row.voucherType,
      fileType: "0"
    }
    const invoice = row.fileType === "0" && row.invoiceFile ? row : await queryTrainInvoice(query)
    const file = invoice.invoiceFile
    if (!file) throw new Error("暂无可下载的 OFD 文件，请稍后查询")
    const encoded = file.includes("base64,") ? file.split("base64,")[1] : file
    const bytes = Uint8Array.from(atob(encoded.replace(/\s/g, "")), (char) => char.charCodeAt(0))
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/ofd" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `${invoice.invoiceNo || row.ticketNo}.ofd`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
}
function search() {
  return run(async () => {
    rows.value = []
    result.value = undefined
    rows.value = await searchTrainInvoices({ ...form.value })
  })
}

function apply(action: "apply" | "change") {
  return run(async () => {
    const query = queried.value
    if (!query || (action === "change" && !result.value?.invoiceNo)) return
    const confirmed = await ElMessageBox.confirm(
      action === "apply"
        ? "确认提交开票申请？申请提交后请于1小时后查询结果。"
        : "确认提交换开申请？申请提交后请于1小时后查询结果。",
      "申请确认"
    ).then(
      () => true,
      () => false
    )
    if (!confirmed) return
    const records = await actTrainInvoice({
      ...query,
      action,
      invoiceNo: action === "change" ? result.value?.invoiceNo : undefined
    })
    receipt.value = records.length
      ? records
          .map(
            (record) =>
              `${record.applyStatus === "N" || record.changeStatus === "N" ? "提交失败：" : ""}${record.applyMessage ?? record.changeMessage ?? "请查询开具结果"}`
          )
          .join("；")
      : "申请已提交，请于1小时后查询结果"
  })
}
onMounted(() => {
  if (railwayDemo) void search()
})
</script>
<template>
  <div class="invoice-query">
    <el-card shadow="never">
      <el-form inline :disabled="busy" @submit.prevent="search">
        <el-form-item label="订单号"
          ><el-input v-model="form.sequenceNo" placeholder="请输入订单号" clearable
        /></el-form-item>
        <el-form-item label="开票人"
          ><el-input v-model="form.issuerName" placeholder="请输入开票人" clearable
        /></el-form-item>
        <el-form-item label="子公司名称"
          ><el-input v-model="form.subcompanyName" placeholder="请输入子公司名称" clearable
        /></el-form-item>
        <el-form-item label="出行结束时间"
          ><el-date-picker
            v-model="form.travelEndDate"
            type="date"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            placeholder="请选择日期"
        /></el-form-item>
        <el-form-item
          ><el-button type="primary" native-type="submit" :loading="busy">查询</el-button
          ><el-button @click="resetSearch">重置</el-button></el-form-item
        >
        <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
      </el-form>
    </el-card>
    <el-card shadow="never" v-loading="busy">
      <el-alert v-if="error" :title="error" type="error" :closable="false" />
      <el-alert v-if="receipt" :title="receipt" type="info" :closable="false" />
      <el-table :data="rows" stripe empty-text="请输入订单及电子客票信息查询">
        <el-table-column prop="sequenceNo" label="订单号" min-width="180" />
        <el-table-column prop="ticketNo" label="电子客票号" min-width="210" />
        <el-table-column prop="subcompanyNo" label="子公司编码" min-width="140" />
        <el-table-column prop="subcompanyName" label="子公司名称" min-width="160" />
        <el-table-column prop="issuerName" label="开票人" width="110" />
        <el-table-column prop="travelEndTime" label="出行结束时间" min-width="180" />
        <el-table-column prop="invoiceNo" label="电子发票号" min-width="180" />
        <el-table-column label="开票标记" width="100"
          ><template #default="{ row }">{{
            row.issueFlag === "R" ? "开具" : row.issueFlag === "E" ? "换开" : "—"
          }}</template></el-table-column
        >
        <el-table-column prop="amountExTax" label="金额不含税" width="120" />
        <el-table-column prop="taxAmount" label="税额" width="100" />
        <el-table-column prop="taxRate" label="税率" width="100" />
        <el-table-column label="操作" min-width="220" fixed="right">
          <template #default="{ row }">
            <div class="invoice-actions">
              <el-button link type="primary" @click="downloadRow(row)">下载</el-button>
              <el-button link type="primary" @click="viewRow(row)">查看</el-button>
              <el-button link type="primary" :disabled="busy || !row.invoiceNo" @click="changeRow(row)">换开</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    <el-dialog v-model="details" title="火车发票详情">
      <el-descriptions v-if="result" :column="1" border>
        <el-descriptions-item label="订单号">{{ result.sequenceNo }}</el-descriptions-item>
        <el-descriptions-item label="电子客票号">{{ result.ticketNo }}</el-descriptions-item>
        <el-descriptions-item label="电子发票号">{{ result.invoiceNo }}</el-descriptions-item>
        <el-descriptions-item label="开票类型">{{ queried && voucherTypes[queried.voucherType] }}</el-descriptions-item>
        <el-descriptions-item label="版式类型">{{ queried?.fileType === "1" ? "PDF" : "OFD" }}</el-descriptions-item>
        <el-descriptions-item label="红票电子发票号">{{ result.redInvoiceNo || "—" }}</el-descriptions-item>
      </el-descriptions>
    </el-dialog>
  </div>
</template>
<style scoped>
.invoice-actions {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 16px;
}
.invoice-actions :deep(.el-button) {
  margin-left: 0;
}

.invoice-query :deep(.el-form) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px 24px;
}
.invoice-query :deep(.el-form-item) {
  margin: 0;
}
.invoice-query :deep(.el-input) {
  width: 180px;
}
.invoice-query {
  padding: 20px;
  display: grid;
  gap: 20px;
}
</style>
