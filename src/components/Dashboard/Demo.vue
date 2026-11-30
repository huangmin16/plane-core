<script setup lang="ts">
import { ref } from "vue"
import Dashboard from "./index.vue"
import { demoData } from "./data"
import type { DashboardData } from "./types"

// 克隆示例数据，避免多个页面共享可变状态。实际使用时可替换为业务接口响应。
const data = ref<DashboardData>(JSON.parse(JSON.stringify(demoData)))
const adcode = ref(100000)
</script>

<template>
  <Dashboard v-model:adcode="adcode" :data="data" />
</template>
