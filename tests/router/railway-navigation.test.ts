import { flushPromises, mount } from "@vue/test-utils"
import { createPinia } from "pinia"
import { expect, it } from "vitest"
import { createMemoryHistory, createRouter } from "vue-router"
import ElementPlus from "element-plus"
import AppMain from "@/layouts/components/AppMain.vue"

it("从火车流量费核对离开后渲染火车发票查询", async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/railway-reconciliation/traffic-fees",
        component: () => import("@/views/railway-reconciliation/TrafficFees.vue")
      },
      {
        path: "/railway-reconciliation/train-invoices",
        component: () => import("@/views/railway-reconciliation/TrainInvoiceQuery.vue")
      }
    ]
  })

  await router.push("/railway-reconciliation/traffic-fees")
  const wrapper = mount(AppMain, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router, ElementPlus], stubs: { transition: false } }
  })

  try {
    await flushPromises()
    expect(wrapper.text()).toContain("调用日期")

    await router.push("/railway-reconciliation/train-invoices")
    await expect.poll(() => wrapper.find('.invoice-query input[placeholder="请输入订单号"]').exists()).toBe(true)
  } finally {
    wrapper.unmount()
  }
})
