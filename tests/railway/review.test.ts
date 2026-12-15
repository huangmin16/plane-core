import { mount } from "@vue/test-utils"
import ElementPlus from "element-plus"
import { expect, it, vi, afterAll } from "vitest"
import Review from "../../src/views/railway-reconciliation/Review.vue"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
)
afterAll(() => {
  vi.unstubAllGlobals()
})
it.each(["settlement", "order-management", "prepayment", "train-invoices", "daily-fees", "traffic-fees"])(
  "renders the %s review table",
  async (page) => {
    const wrapper = mount(Review, {
      props: { page, title: page },
      global: { plugins: [ElementPlus], stubs: { transition: false, ElTag: true } }
    })
    try {
      if (!wrapper.find(".metrics").exists()) await wrapper.get("button").trigger("click")
      expect(wrapper.find(".metrics").exists()).toBe(true)
      expect(wrapper.find(".el-table").exists()).toBe(true)
      for (const tab of wrapper.findAll(".el-tabs__item")) {
        await tab.trigger("click")
        expect(wrapper.find(".el-table").exists()).toBe(true)
      }
    } finally {
      wrapper.unmount()
    }
  }
)
