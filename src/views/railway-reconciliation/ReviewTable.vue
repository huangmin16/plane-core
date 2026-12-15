<script setup lang="ts">
import { computed, ref, watch } from "vue"
type Row = Record<string, string | number>
const props = defineProps<{ rows: Row[]; action?: string }>()
defineEmits<{ open: [index: number] }>()
const q = ref(""),
  page = ref(1),
  column = ref(""),
  choice = ref("")
const columns = computed(() => Object.keys(props.rows[0] || {}))
const filtered = computed(() =>
  props.rows
    .map((row, index) => ({ row, index }))
    .filter(
      ({ row }) =>
        (!choice.value || String(row[column.value]) === choice.value) &&
        Object.values(row).join(" ").includes(q.value.trim())
    )
)
watch(filtered, () => (page.value = 1))
function download() {
  const csv = [columns.value, ...filtered.value.map(({ row }) => Object.values(row))]
    .map((line) => line.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(","))
    .join("\r\n")
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }))
  a.download = "12306-模拟明细.csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
</script>
<template>
  <div class="bar">
    <el-input v-model="q" clearable placeholder="搜索当前表格" style="width: 200px" />
    <el-select v-model="column" placeholder="筛选字段" style="width: 145px" @change="choice = ''"
      ><el-option v-for="c in columns" :key="c" :value="c"
    /></el-select>
    <el-select v-if="column" v-model="choice" filterable clearable style="width: 165px"
      ><el-option v-for="v in [...new Set(rows.map((r) => String(r[column])))]" :key="v" :value="v"
    /></el-select>
    <el-button @click="q = column = choice = ''">重置</el-button><el-button @click="download">导出 CSV</el-button>
  </div>
  <el-table :data="filtered.slice((page - 1) * 12, page * 12)" stripe>
    <el-table-column
      v-for="c in columns"
      :key="c"
      :label="c"
      :min-width="Math.max(120, c.length * 17 + 30)"
      :align="String(rows[0]?.[c]).includes('¥') ? 'right' : 'left'"
      show-overflow-tooltip
    >
      <template #default="{ row }"
        ><span
          :class="{ warn: /待|异常|未提交|差异/.test(row.row[c]), ok: /通过|一致|完成|已受理/.test(row.row[c]) }"
          >{{ row.row[c] }}</span
        ></template
      ></el-table-column
    >
    <el-table-column v-if="action" fixed="right" width="110" label="操作"
      ><template #default="{ row }"
        ><el-button link type="primary" @click="$emit('open', row.index)">{{ action }}</el-button></template
      ></el-table-column
    >
  </el-table>
  <el-pagination
    v-model:current-page="page"
    :total="filtered.length"
    :page-size="12"
    layout="total, prev, pager, next"
  />
</template>
