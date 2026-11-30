import { readFileSync } from "node:fs"
import { compileScript, compileTemplate, parse } from "@vue/compiler-sfc"
import { expect, it } from "vitest"

it("发票列表的搜索和行操作模板可编译", () => {
  const filename = "src/views/railway-reconciliation/TrainInvoiceQuery.vue"
  const { descriptor } = parse(readFileSync(filename, "utf8"), { filename })
  const script = compileScript(descriptor, { id: "invoice-query" })
  const result = compileTemplate({
    source: descriptor.template!.content,
    filename,
    id: "invoice-query",
    compilerOptions: { bindingMetadata: script.bindings }
  })
  expect(result.errors).toEqual([])
})
