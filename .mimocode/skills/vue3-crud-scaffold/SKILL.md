---
name: vue3-crud-scaffold
description: Scaffold a new CRUD feature page in v3-admin-vite following project conventions (config.ts + index.vue + router entry)
---

# Vue 3 CRUD View Scaffolding

Create a new feature page with table, search, pagination, and dialog-based CRUD following this project's established patterns.

## When to use

The user asks to add a new management page, list page, or CRUD feature under an existing module (公共管理, 对账管理, 发票管理, 供应商管理, or 系统管理).

## Project conventions to follow

- **View location**: `src/views/{module}/{feature}/index.vue` + optional `config.ts`
- **Router**: `src/router/index.ts`, `constantRoutes` array. Public management children at `/public-management`.
- **Element Plus icons**: Globally registered via `src/plugins/element-plus-icon/index.ts` — never import individual icons.
- **SearchForm**: Import from `@/components/SearchForm/index.vue`. Supports `input`, `select`, `date-picker`, `component` types. Emits `search` and `reset`.
- **HTTP client**: `request()` from `@/utils/service`.
- **Mock data**: Most features use hardcoded `tableData` in the view, not real APIs. When APIs exist, follow `src/api/table/index.ts` pattern: `getTableDataApi`, `createTableDataApi`, `updateTableDataApi`, `deleteTableDataApi` returning `ApiResponseData<{ list, total }>`.
- **TypeScript interfaces**: Define in `config.ts` — `CreateOrUpdateXxxRequestData`, `XxxRequestData` (currentPage/size), `XxxData`, `XxxResponseData`.
- **Lint**: ESLint with `@typescript-eslint/no-unused-vars` — unused variables must be prefixed with `_`. Run `npx eslint <files> --fix` after edits.
- **Dialog pattern**: Use `ref` + `defineExpose({ open })` for parent to call `dialogRef.value?.open(row)`. Supports both add and edit modes.
- **Pagination**: `el-pagination` with `:total`, `:page-size`, `v-model:current-page` binding.
- **No vxe-table**: vxe-table has been removed from this project. Use el-table only.

## Scaffolding steps

### 1. Create `config.ts`

Define table columns and TypeScript interfaces:

```typescript
// Table column definitions
export const tableColumns = [
  { prop: "name", label: "名称", align: "center" },
  { prop: "status", label: "状态", align: "center" },
  // ...
]

// TypeScript interfaces
export interface XxxData {
  id: number
  name: string
  // ...
}

export interface XxxRequestData {
  currentPage: number
  size: number
  // search filters...
}

export interface XxxResponseData {
  list: XxxData[]
  total: number
}

export interface CreateOrUpdateXxxRequestData {
  id?: number
  name: string
  // ...
}
```

### 2. Create `index.vue`

Structure:
```
<template>
  <!-- SearchForm -->
  <!-- el-table with columns from config -->
  <!-- el-pagination -->
  <!-- el-dialog for add/edit -->
</template>

<script setup lang="ts">
// Imports: SearchForm, config.ts columns/types, ElMessage/ElMessageBox
// Reactive state: tableData, formData, pagination, dialog visibility
// Methods: handleSearch, handleReset, handleAdd, handleEdit, handleDelete, handleSave
// defineExpose({ open }) for dialog
</script>
```

Key patterns:
- `SearchForm` with `:form-items` array referencing config columns
- `el-table` with `:data` and `el-table-column` per config entry
- Dialog opens for add (empty form) or edit (pre-filled form)
- Delete uses `ElMessageBox.confirm` before removal
- Pagination resets to page 1 on search

### 3. Register route in `src/router/index.ts`

Add to the appropriate module's `children` array:

```typescript
{
  path: "feature-name",
  name: "FeatureName",
  component: () => import("@/views/module/feature-name/index.vue"),
  meta: { title: "功能名称", icon: "Setting" }
}
```

### 4. Run lint

```bash
npx eslint src/views/{module}/{feature}/config.ts src/views/{module}/{feature}/index.vue --fix
```

## Example references in codebase

- `src/views/system/param/` — flat table with typed param forms (switch, month_date, multi_select, text, json)
- `src/views/system/role/` — standard CRUD with SearchForm + el-table + dialog
- `src/views/system/user/` — CRUD with pagination
- `src/views/system/schedule-task-manage/` — table with el-switch toggle column
- `src/views/reconciliation/batch/` — multi-column table with config-driven columns

## Stopping condition

The new feature page renders correctly with search, table, pagination, and add/edit/delete dialog functionality. Lint passes (no new errors).
