<script setup lang="ts">
import OrderCheck from "@/views/reconciliation/query/index.vue"
defineOptions({ name: "RailwayTrainOrderCheck", inheritAttrs: false })
</script>
<template>
  <OrderCheck train-only />
</template>
