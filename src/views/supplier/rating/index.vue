<script lang="ts" setup>
import { ref, computed } from "vue"
import { ElMessage } from "element-plus"
import { InfoFilled } from "@element-plus/icons-vue"
import SearchForm from "@/components/SearchForm/index.vue"
import OrgSelectV2 from "@/components/OrgSelectV2/index.vue"
import { tableColumns } from "./config"

defineOptions({
  name: "SupplierRating"
})

// 搜索表单
const searchForm = ref({
  organization: "集团总部",
  supplier: "差旅壹号",
  month: "2026-04"
})

const orgOptions = [
  { label: "集团总部（总部财务共享中心-超长名称示例）", value: "集团总部" },
  { label: "北京分公司（华北区域总部-超长名称示例）", value: "北京分公司" },
  { label: "上海分公司（华东区域总部-超长名称示例）", value: "上海分公司" }
]

// 供应商选项
const supplierOptions = [
  { label: "差旅壹号", value: "差旅壹号" },
  { label: "梓如商务", value: "梓如商务" },
  { label: "携程", value: "携程" }
]

// 搜索栏配置
const searchFormItems: any[] = [
  {
    type: "component",
    label: "机构",
    prop: "organization",
    component: OrgSelectV2,
    componentProps: {
      options: orgOptions,
      placeholder: "请选择机构",
      width: "260px"
    }
  },
  { type: "select", label: "供应商", prop: "supplier", options: supplierOptions },
  { type: "date-picker", label: "月份", prop: "month", dateType: "month" }
]

const isEditing = ref(false)

// 合并单元格的方法
const spanMethod = ({ rowIndex, columnIndex }: any) => {
  if (columnIndex === 0) {
    const category = tableData.value[rowIndex]?.category
    if (!category) return

    const prevCategory = tableData.value[rowIndex - 1]?.category
    if (prevCategory === category) return { rowspan: 0, colspan: 0 }

    let rowspan = 1
    for (let i = rowIndex + 1; i < tableData.value.length; i++) {
      if (tableData.value[i].category !== category) break
      rowspan++
    }
    return { rowspan, colspan: 1 }
  }
}

// 表格数据
const tableData = ref([
  {
    category: "一、服务质量\n(50分)",
    standard: "(一) 出票成功率 (10分)",
    description:
      "1. 机票出票成功率：100%得10分，低于100%扣2分，每低1%再扣0.5分，扣完为止。\n2. 火车票出票成功率：100%得10分，低于100%扣2分，每低1%再扣0.5分，扣完为止。\n3. 酒店预订成功率：100%得10分，低于100%扣2分，每低1%再扣0.5分，扣完为止。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "一、服务质量\n(50分)",
    standard: "(二) 出票时效性 (10分)",
    description: "出票时效性：在约定时效内完成出票得满分；超时按笔数/比例扣分（每笔扣0.1分，扣完为止）。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "一、服务质量\n(50分)",
    standard: "(三) 账单准确率 (10分)",
    description:
      "1. 账单准确率(5分)：当月账单准确无误得5分，出现差错每次扣1分，扣完为止。\n2. 对账时效(5分)：按时完成对账得5分，每延迟1个工作日扣1分，扣完为止。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "一、服务质量\n(50分)",
    standard: "(四) 票据寄送质量 (10分)",
    description:
      "1. 按时准确寄递(5分)：对账完成后10个工作日内完成票据打印、整理，并按照甲方提供的机构维度及地址准确完成票据寄递得5分，每延长1个工作日扣1分，每错误寄送一份票据扣0.1分，扣完为止。\n2. 票据完整(5分)：无票据丢失的得5分，除第三方及不可抗力因素以外，每丢失1份票据扣0.1分，扣完为止。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "一、服务质量\n(50分)",
    standard: "(五) 其他服务质量 (10分)",
    description:
      "1. 按要求提供服务(5分)：按照服务规范书要求提供服务，未按照服务规范书要求提供服务，甲方根据具体情况酌情扣分，扣完为止。\n2. 投诉情况(5分)：针对乙方服务的投诉事件，甲方有权根据事件严重程度及投诉次数酌情扣分，扣完为止。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "二、工效质量\n(30分)",
    standard: "(一) 结算协同效率 (10分)",
    description: "按要求配合结算、对账、问题沟通与闭环，超期按规则扣分。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "二、工效质量\n(30分)",
    standard: "(二) 按时配合完成甲方接口改造及升级 (10分)",
    description: "按时配合完成甲方接口改造及升级",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "二、工效质量\n(30分)",
    standard: "(三) 运维服务 (10分)",
    description: "日常运维支撑及时、问题处理闭环，超期按规则扣分。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "三、服务保障\n(20分)",
    standard: "(一) 应急事件响应处理 (5分)",
    description: "应急事件响应及时、处理闭环，未达标按规则扣分。",
    maxDeduction: 5,
    score: 0
  },
  {
    category: "三、服务保障\n(20分)",
    standard: "(二) 客户投诉情况 (10分)",
    description: "发生客户投诉事件按严重程度与次数扣分，扣完为止。",
    maxDeduction: 10,
    score: 0
  },
  {
    category: "三、服务保障\n(20分)",
    standard: "(三) 满意度评价 (5分)",
    description: "满意度未达标按规则扣分。",
    maxDeduction: 5,
    score: 0
  }
])

const totalDeduction = computed(() => {
  let totalDeduction = 0
  tableData.value.forEach((item) => {
    if (item.score !== null) {
      totalDeduction += item.score
    }
  })
  return totalDeduction
})

const handleSearch = () => {
  // ElMessage.success("执行查询")
}

const handleReset = () => {
  searchForm.value = {
    organization: "",
    supplier: "",
    month: ""
  }
}

const handleSave = () => {
  isEditing.value = false
  ElMessage.success("保存成功")
}
</script>

<template>
  <div class="app-container">
    <!-- 顶部操作区 (筛选卡片) -->
    <el-card shadow="never" class="search-wrapper">
      <div class="toolbar">
        <div class="search-area">
          <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
        </div>
        <div class="action-area">
          <span class="edit-label">编辑分值</span>
          <el-switch v-model="isEditing" />
          <el-button type="primary" style="margin-left: 15px" :disabled="!isEditing" @click="handleSave">
            保存
          </el-button>
        </div>
      </div>
    </el-card>

    <!-- 评分表格 (表格卡片) -->
    <el-card shadow="never">
      <div class="table-container">
        <el-table :data="tableData" border style="width: 100%" :span-method="spanMethod" class="custom-table">
          <template v-for="col in tableColumns" :key="col.prop">
            <el-table-column
              v-if="col.slot"
              :prop="col.prop"
              :label="col.label"
              :width="col.width"
              :min-width="col.minWidth"
              :align="col.align"
            >
              <template #default="{ row }">
                <template v-if="col.slot === 'category'">
                  <div class="pre-line">{{ row.category }}</div>
                </template>
                <template v-else-if="col.slot === 'standard'">
                  <div style="display: flex; align-items: center">
                    <span style="margin-right: 5px">{{ row.standard }}</span>
                    <el-tooltip
                      effect="dark"
                      placement="top"
                      :content="row.description"
                      style="max-width: 400px; white-space: pre-wrap"
                    >
                      <template #content>
                        <div class="pre-line" style="max-width: 400px">{{ row.description }}</div>
                      </template>
                      <el-icon color="#909399"><InfoFilled /></el-icon>
                    </el-tooltip>
                  </div>
                </template>
                <template v-else-if="col.slot === 'score'">
                  <template v-if="isEditing">
                    <el-input-number
                      v-model="row.score"
                      :min="0"
                      :max="row.maxDeduction ?? 10"
                      :precision="1"
                      :step="0.5"
                      size="small"
                      style="width: 90px"
                    />
                  </template>
                  <template v-else>
                    <span class="score-text">{{ row.score ? row.score : "-" }}</span>
                  </template>
                </template>
              </template>
            </el-table-column>
            <el-table-column
              v-else
              :prop="col.prop"
              :label="col.label"
              :width="col.width"
              :min-width="col.minWidth"
              :align="col.align"
            />
          </template>
        </el-table>

        <!-- 总分统计 -->
        <div class="total-score-row">
          <span class="total-label">本月总扣分：</span>
          <span class="total-value">{{ totalDeduction }}</span>
        </div>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
  background-color: var(--v3-body-bg-color);
  color: var(--v3-body-text-color);
  // background-color: #fff;
}
.search-wrapper {
  margin-bottom: 20px;
  :deep(.el-card__body) {
    padding-bottom: 2px;
  }
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center; // 关键：让左右两边整体垂直居中

  .search-area {
    flex: 1;
    display: flex;
    align-items: center;
  }

  .action-area {
    display: flex;
    align-items: center;
    margin-bottom: 18px; // 关键：与 el-form-item 的默认 bottom margin 对齐

    .edit-label {
      font-size: 14px;
      color: var(--el-text-color-regular);
      margin-right: 10px;
    }
  }
}

.table-container {
  .custom-table {
    :deep(th.el-table__cell) {
      background-color: var(--v3-body-bg-color);
      color: var(--v3-body-text-color);
      font-weight: normal;
    }

    :deep(.el-table__cell) {
      padding: 12px 8px;
    }

    /* 允许单元格内容换行，但尽量撑开一行展示 */
    :deep(.cell) {
      white-space: normal;
      word-break: break-all;
      line-height: 1.5;
    }
  }
}

.pre-line {
  white-space: pre-line;
  line-height: 1.6;
}

.desc-text {
  font-size: 13px;
  color: #606266;
}

.score-text {
  color: #409eff;
  font-weight: bold;
}

.total-score-row {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 15px 20px;
  background-color: var(--v3-body-bg-color);
  color: var(--v3-body-text-color);
  border: 1px solid var(--el-border-color-lighter);
  border-top: none;

  .total-label {
    font-size: 16px;
    font-weight: bold;
    color: var(--el-text-color-regular);
    margin-right: 10px;
  }

  .total-value {
    font-size: 20px;
    font-weight: bold;
    color: #f56c6c;
  }
}
</style>
