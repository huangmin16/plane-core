<script setup lang="ts">
import { onMounted, ref, shallowRef } from "vue"
import { officialInterfaceName } from "@/api/railway/catalog"
import { monthDates } from "@/api/railway/client"
import { apiTypes, apiClasses, type ApiFeePage, type ApiFeeQuery } from "@/api/railway/api-fees"
import { queryApiFees, railwayDemo } from "@/api/railway/gateway"
import { shanghaiDate } from "@/api/railway/reconciliation"
const today = shanghaiDate()
const previous = shanghaiDate(new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(4, 6)) - 2, 15))).slice(
  0,
  6
)
const month = ref(previous)
const range = ref<[string, string]>()
const apiClass = ref("")
const active = shallowRef<Omit<ApiFeeQuery, "page">>()
const result = shallowRef<ApiFeePage>()
const busy = ref(false)
const error = ref("")
const columns = {
  apiUrl: "请求接口",
  statisticsDetailDate: "接口调用日期",
  apiClass: "接口分类",
  apiType: "接口类型",
  requestSuccess: "有效请求次数",
  requestTotal: "总请求次数"
}

async function load(page = 1, search = false) {
  if (busy.value) return
  if (search) {
    try {
      const period = monthDates(month.value)
      const startDate = range.value?.[0] ?? period.startDate
      const endDate = range.value?.[1] ?? period.endDate
      if (startDate < period.startDate || endDate > period.endDate) throw new Error("调用日期须在所选账期内")
      active.value = { startDate, endDate, apiClass: apiClass.value || undefined }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : "请选择有效账期"
      return
    }
    result.value = undefined
  }
  if (!active.value) return
  busy.value = true
  error.value = ""
  try {
    result.value = await queryApiFees({ ...active.value, page })
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "查询失败"
  } finally {
    busy.value = false
  }
}
onMounted(() => {
  void load(1, true)
})
</script>
<template>
  <el-card shadow="never" class="search-card">
    <el-form :disabled="busy" @submit.prevent="load(1, true)">
      <el-form-item label="账期">
        <el-date-picker
          v-model="month"
          type="month"
          format="YYYY-MM"
          value-format="YYYYMM"
          :clearable="false"
          style="width: 180px"
        />
      </el-form-item>
      <el-form-item label="调用日期"
        ><el-date-picker
          v-model="range"
          type="daterange"
          value-format="YYYYMMDD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
      /></el-form-item>
      <el-form-item label="接口分类"
        ><el-select v-model="apiClass" clearable placeholder="全部" style="width: 160px"
          ><el-option v-for="(label, value) in apiClasses" :key="value" :label="label" :value="value" /></el-select
      ></el-form-item>
      <el-form-item><el-button native-type="submit" type="primary" :loading="busy">查询</el-button></el-form-item>
      <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
    </el-form>
  </el-card>
  <el-card shadow="never" v-loading="busy">
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-empty v-if="!result" description="选择条件后查询" />
    <template v-else>
      <el-table :data="result.rows" stripe empty-text="暂无 API 服务费记录">
        <el-table-column v-for="(label, field) in columns" :key="field" :label="label" min-width="140"
          ><template #default="{ row }">{{
            field === "apiUrl"
              ? officialInterfaceName(row[field])
              : field === "apiClass"
                ? (apiClasses[row[field]] ?? row[field])
                : field === "apiType"
                  ? (apiTypes[row[field]] ?? row[field])
                  : (row[field] ?? "—")
          }}</template></el-table-column
        >
      </el-table>
      <el-pagination
        :current-page="result.page"
        :page-size="result.pageSize"
        :page-count="Math.max(1, result.totalPages)"
        :disabled="busy"
        layout="prev, pager, next"
        @current-change="load($event)"
      />
    </template>
  </el-card>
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
.el-pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
