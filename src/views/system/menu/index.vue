<script setup lang="ts">
import { ref } from "vue"

defineOptions({
  name: "MenuDetail"
})

// Table Data
const tableData = ref([
  {
    id: 1,
    level1: "首页",
    level2: "-",
    functions: "查看面板",
    details: "系统首页仪表盘展示",
    children: []
  },
  {
    id: 2,
    level1: "对账管理",
    level2: "-",
    functions: "-",
    details: "对账相关业务管理",
    children: [
      {
        id: 21,
        level1: "",
        level2: "账单核对",
        functions: "查看批次订单、重新对账、申请开票、提交、修改截止日期",
        details: "管理供应商结算批次数据"
      },
      {
        id: 22,
        level1: "",
        level2: "订单账单管理",
        functions: "查看、重新核对、移出结算批次",
        details: "管理单个订单账单"
      },
      {
        id: 23,
        level1: "",
        level2: "订单发票管理",
        functions: "查看、重新核对、移出结算批次",
        details: "管理订单相关发票"
      }
    ]
  },
  {
    id: 3,
    level1: "发票管理",
    level2: "-",
    functions: "-",
    details: "发票业务管理",
    children: [
      {
        id: 31,
        level1: "",
        level2: "服务费发票管理",
        functions: "申请开票、重新开票",
        details: "服务费发票维护"
      },
      {
        id: 32,
        level1: "",
        level2: "发票抬头管理",
        functions: "编辑",
        details: "企业发票抬头信息维护"
      }
    ]
  },
  {
    id: 4,
    level1: "结算管理",
    level2: "-",
    functions: "-",
    details: "结算业务",
    children: [
      {
        id: 41,
        level1: "",
        level2: "批次管理",
        functions: "-",
        details: "结算批次确认"
      }
    ]
  },
  {
    id: 5,
    level1: "供应商管理",
    level2: "-",
    functions: "-",
    details: "供应商信息及评价",
    children: [
      {
        id: 51,
        level1: "",
        level2: "供应商评分",
        functions: "编辑",
        details: "定期对供应商进行打分"
      }
    ]
  },
  {
    id: 6,
    level1: "系统管理",
    level2: "-",
    functions: "-",
    details: "系统级配置",
    children: [
      {
        id: 61,
        level1: "",
        level2: "用户管理",
        functions: "角色授权",
        details: "系统用户及柜员维护"
      },
      {
        id: 62,
        level1: "",
        level2: "角色管理",
        functions: "角色新增、菜单授权、编辑、删除",
        details: "系统角色及权限维护"
      },
      {
        id: 63,
        level1: "",
        level2: "菜单管理",
        functions: "-",
        details: "系统菜单及功能点维护"
      },
      {
        id: 64,
        level1: "",
        level2: "操作日志",
        functions: "-",
        details: "用户操作轨迹记录"
      }
    ]
  }
])
</script>

<template>
  <div class="app-container">
    <el-card shadow="never" class="table-wrapper">
      <el-table
        :data="tableData"
        row-key="id"
        border
        default-expand-all
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
      >
        <el-table-column prop="level1" label="一级菜单" width="200" />
        <el-table-column prop="level2" label="二级菜单" width="200" />
        <el-table-column prop="functions" label="功能列表" min-width="250" show-overflow-tooltip />
        <el-table-column prop="details" label="详情" min-width="300" show-overflow-tooltip />
      </el-table>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.table-wrapper {
  margin-bottom: 20px;
}
</style>
