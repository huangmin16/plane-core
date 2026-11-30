import { readFileSync } from "node:fs"
import { compileScript, compileTemplate, parse } from "@vue/compiler-sfc"
import { expect, it } from "vitest"

it.each(["TrainInvoiceQuery", "TicketSummary", "SettlementMonth", "ServiceSettlementMonth", "ApiFees"])(
  "%s 模板可编译",
  (name) => {
    const filename = `src/views/railway-reconciliation/${name}.vue`
    const { descriptor } = parse(readFileSync(filename, "utf8"), { filename })
    const script = compileScript(descriptor, { id: "invoice-query" })
    const result = compileTemplate({
      source: descriptor.template!.content,
      filename,
      id: "invoice-query",
      compilerOptions: { bindingMetadata: script.bindings }
    })
    expect(result.errors).toEqual([])
  }
)
