<script setup lang="ts">
import InvoiceCheck from "@/views/reconciliation/invoice/index.vue"
defineOptions({ name: "RailwayTrainInvoiceCheck", inheritAttrs: false })
</script>
<template>
  <InvoiceCheck train-only />
</template>
