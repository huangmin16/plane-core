<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue"
import { useRoute } from "vue-router"
import { ElMessage, ElMessageBox } from "element-plus"
import { deleteStation, saveCity, stationRows, validateCity, validateStation, type City, type Station } from "./model"
import { useSiteData } from "./store"

const route = useRoute()
const isCity = computed(() => route.name === "CityDataManagement")
const { data, save } = useSiteData()
const emptySearch = () => ({ name: "", code: "", city: "", status: "" })
const search = reactive(emptySearch())
const applied = ref(emptySearch())
const page = ref(1)
const size = ref(10)
const dialog = ref(false)
const cityForm = ref<City>({ id: "", code: "", name: "", pinyin: "", initials: "" })
const originalCityId = ref<string>()
const editing = ref(false)
const stationForm = ref<Station>({ id: "", code: "", name: "", enabled: true, locations: [] })
const cityOptions = computed(() => [
  ...new Set([
    ...data.value.cities.map((c) => c.name),
    ...data.value.stations.flatMap((s) => s.locations.map((l) => l.city))
  ])
])
const matches = (value: string, query: string) => value.toLowerCase().includes(query.trim().toLowerCase())
const filtered = computed(() => {
  const q = applied.value
  if (isCity.value) return data.value.cities.filter((c) => matches(c.name, q.name) && matches(c.code, q.code))
  return stationRows(data.value.stations).filter(
    (s) =>
      matches(s.name, q.name) &&
      matches(s.code, q.code) &&
      (!q.city || s.city === q.city) &&
      (q.status === "" || s.enabled === (q.status === "yes"))
  )
})
const rows = computed(() => filtered.value.slice((page.value - 1) * size.value, page.value * size.value))
watch([() => filtered.value.length, size], () => {
  page.value = Math.min(page.value, Math.max(1, Math.ceil(filtered.value.length / size.value)))
})
watch(isCity, () => {
  reset()
  dialog.value = false
})
function find() {
  applied.value = { ...search }
  page.value = 1
}
function reset() {
  Object.assign(search, emptySearch())
  find()
}
function open(row?: City | Station) {
  editing.value = !!row
  originalCityId.value = isCity.value ? row?.id : undefined
  if (isCity.value)
    cityForm.value = row ? { ...(row as City) } : { id: "", code: "", name: "", pinyin: "", initials: "" }
  else
    stationForm.value = row
      ? { ...(row as Station), locations: (row as Station).locations.map((l) => ({ ...l })) }
      : { id: "", code: "", name: "", enabled: true, locations: [{ city: "", district: "" }] }
  dialog.value = true
}
function persist(action: () => void) {
  try {
    action()
    ElMessage.success("操作成功")
    return true
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "保存失败，请重试")
    return false
  }
}
function submit() {
  const item = isCity.value
    ? {
        ...cityForm.value,
        id: cityForm.value.id.trim(),
        name: cityForm.value.name.trim(),
        code: cityForm.value.code.trim().toUpperCase()
      }
    : {
        ...stationForm.value,
        name: stationForm.value.name.trim(),
        code: stationForm.value.code.trim().toUpperCase(),
        locations: stationForm.value.locations.map((l) => ({ city: l.city.trim(), district: l.district.trim() }))
      }
  const error = isCity.value
    ? validateCity(item as City, data.value.cities, originalCityId.value)
    : validateStation(item as Station, data.value.stations)
  if (error) {
    ElMessage.warning(error)
    return
  }
  if (!isCity.value && !item.id) item.id = crypto.randomUUID()
  const success = persist(() => {
    if (isCity.value) save({ ...data.value, cities: saveCity(data.value.cities, item as City, originalCityId.value) })
    else save({ ...data.value, stations: [...data.value.stations.filter((s) => s.id !== item.id), item as Station] })
  })
  if (success) dialog.value = false
}
function toggle(row: Station, enabled: boolean) {
  persist(() =>
    save({ ...data.value, stations: data.value.stations.map((s) => (s.id === row.id ? { ...s, enabled } : s)) })
  )
}
async function remove(row: City | Station) {
  if (!isCity.value && (row as Station).enabled) {
    ElMessage.warning("请先停用站点再删除")
    return
  }
  const cityMode = isCity.value
  try {
    await ElMessageBox.confirm(
      `确认删除${cityMode ? "城市" : "站点"}「${row.name}」？${cityMode ? "" : "将删除该站点的全部城市归属。"}此操作不可恢复。`,
      "删除确认",
      { type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消" }
    )
  } catch {
    return
  }
  persist(() =>
    save(
      cityMode
        ? { ...data.value, cities: data.value.cities.filter((c) => c.id !== row.id) }
        : deleteStation(data.value, row.id)
    )
  )
}
</script>

<template>
  <div class="app-container">
    <el-card shadow="never" class="search-wrapper">
      <el-form inline @submit.prevent="find">
        <el-form-item :label="isCity ? '城市名称' : '站点名称'"
          ><el-input v-model="search.name" clearable placeholder="请输入名称"
        /></el-form-item>
        <el-form-item :label="isCity ? '三字码' : '站点代码'"
          ><el-input v-model="search.code" clearable placeholder="请输入代码"
        /></el-form-item>
        <el-form-item v-if="!isCity" label="所属城市"
          ><el-select v-model="search.city" clearable filterable placeholder="全部城市"
            ><el-option v-for="city in cityOptions" :key="city" :label="city" :value="city" /></el-select
        ></el-form-item>
        <el-form-item v-if="!isCity" label="状态"
          ><el-select v-model="search.status" clearable placeholder="全部"
            ><el-option label="启用" value="yes" /><el-option label="停用" value="no" /></el-select
        ></el-form-item>
        <el-form-item
          ><el-button type="primary" native-type="submit">查询</el-button
          ><el-button @click="reset">重置</el-button></el-form-item
        >
      </el-form>
    </el-card>
    <el-card shadow="never">
      <div class="toolbar">
        <el-button type="primary" @click="open()">{{ isCity ? "新增城市" : "新增车站" }}</el-button>
      </div>
      <el-table :data="rows" border stripe :row-key="isCity ? 'id' : 'rowKey'">
        <el-table-column v-if="isCity" prop="id" label="城市ID" min-width="150" />
        <el-table-column prop="name" :label="isCity ? '城市名称' : '火车站名称'" min-width="150" />
        <el-table-column prop="code" :label="isCity ? '城市三字码' : '站点代码'" min-width="120" />
        <template v-if="isCity">
          <el-table-column prop="pinyin" label="拼音全拼" min-width="150" />
          <el-table-column prop="initials" label="拼音首字母" min-width="120" />
        </template>
        <template v-else>
          <el-table-column label="所属城市 / 区县" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ row.district ? `${row.city} / ${row.district}` : row.city }}</template>
          </el-table-column>
          <el-table-column label="状态" width="150"
            ><template #default="{ row }"
              ><el-switch
                :model-value="row.enabled"
                active-text="启用"
                inactive-text="停用"
                @change="toggle(row, Boolean($event))" /></template
          ></el-table-column>
        </template>
        <el-table-column label="操作" width="150" fixed="right"
          ><template #default="{ row }"
            ><el-button link type="primary" @click="open(row)">编辑</el-button
            ><el-button link type="danger" :disabled="!isCity && row.enabled" @click="remove(row)"
              >删除</el-button
            ></template
          ></el-table-column
        >
      </el-table>
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="size"
        :total="filtered.length"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        class="pagination"
      />
    </el-card>
    <el-dialog
      v-model="dialog"
      :title="`${editing ? '编辑' : '新增'}${isCity ? '城市' : '车站'}`"
      width="680px"
      destroy-on-close
    >
      <el-form label-width="110px" @submit.prevent="submit">
        <template v-if="isCity">
          <el-form-item label="城市ID" required
            ><el-input v-model="cityForm.id" placeholder="请输入城市ID"
          /></el-form-item>
          <el-form-item label="城市三字码"
            ><el-input v-model="cityForm.code" maxlength="3" placeholder="选填，填写三字码表示有机场"
          /></el-form-item>
          <el-form-item label="城市名称" required><el-input v-model="cityForm.name" /></el-form-item>
          <el-form-item label="拼音全拼"><el-input v-model="cityForm.pinyin" /></el-form-item>
          <el-form-item label="拼音首字母"><el-input v-model="cityForm.initials" /></el-form-item>
        </template>
        <template v-else>
          <el-form-item label="火车站名称" required><el-input v-model="stationForm.name" /></el-form-item>
          <el-form-item label="站点代码" required><el-input v-model="stationForm.code" /></el-form-item>
          <el-form-item label="状态"
            ><el-switch v-model="stationForm.enabled" active-text="启用" inactive-text="停用"
          /></el-form-item>
          <el-form-item
            v-for="(location, index) in stationForm.locations"
            :key="index"
            :label="`城市归属${index + 1}`"
            required
          >
            <div class="location">
              <el-select
                v-model="location.city"
                filterable
                allow-create
                default-first-option
                placeholder="选择或输入市名"
                @change="location.district = ''"
                ><el-option v-for="city in cityOptions" :key="city" :label="city" :value="city"
              /></el-select>
              <el-input v-model="location.district" placeholder="区县（可选）" :disabled="!location.city" />
              <el-button
                type="danger"
                link
                :disabled="stationForm.locations.length === 1"
                @click="stationForm.locations.splice(index, 1)"
                >移除</el-button
              >
            </div>
          </el-form-item>
          <el-form-item
            ><el-button @click="stationForm.locations.push({ city: '', district: '' })"
              >添加城市归属</el-button
            ></el-form-item
          >
        </template>
      </el-form>
      <template #footer
        ><el-button @click="dialog = false">取消</el-button
        ><el-button type="primary" @click="submit">保存</el-button></template
      >
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.search-wrapper {
  margin-bottom: 20px;
}
.el-select {
  width: 180px;
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.pagination {
  margin-top: 20px;
  justify-content: flex-end;
}
.location {
  display: flex;
  gap: 12px;
  width: 100%;
  .el-input,
  .el-select {
    flex: 1;
    min-width: 0;
  }
}
</style>
