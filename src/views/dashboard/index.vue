<script setup lang="ts">
import { Dashboard, demoData } from "@/components/Dashboard"

// 接入业务接口后，将响应映射为 DashboardData 并传入组件。
</script>

<template>
  <Dashboard :data="demoData" />
</template>
