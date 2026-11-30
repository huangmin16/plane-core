<script setup lang="ts">
import { computed } from "vue"
import type { Row } from "@/api/railway/reconciliation"

const { rows, columns } = defineProps<{ rows: Row[]; columns: Record<string, string> }>()
const page = defineModel<number>({ default: 1 })
const pageSize = 25
const visibleRows = computed(() => rows.slice((page.value - 1) * pageSize, page.value * pageSize))
</script>

<template>
  <el-table :data="visibleRows" stripe empty-text="该日期暂无记录">
    <el-table-column v-for="(label, field) in columns" :key="field" :prop="field" :label="label" min-width="130" />
  </el-table>
  <el-pagination
    v-if="rows.length > pageSize"
    v-model:current-page="page"
    :page-size="pageSize"
    :total="rows.length"
    layout="total, prev, pager, next"
    class="pagination"
  />
</template>

<style scoped>
.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
