<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { supplierOptions } from '../config'
import type { SettlementEntity } from '../config'

const props = defineProps<{
  visible: boolean
  mode: 'add' | 'edit'
  entity: SettlementEntity | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'saved'): void
}>()

const formData = ref({
  code: '',
  name: '',
  status: 'active' as 'active' | 'inactive',
  suppliers: [] as string[],
  description: ''
})

const nextId = ref(100)

const dialogTitle = computed(() => (props.mode === 'add' ? '新增结算主体' : '编辑结算主体'))

watch(
  () => props.visible,
  (val) => {
    if (val) {
      if (props.mode === 'edit' && props.entity) {
        formData.value = {
          code: props.entity.code,
          name: props.entity.name,
          status: props.entity.status,
          suppliers: [...props.entity.suppliers],
          description: props.entity.description
        }
      } else {
        formData.value = {
          code: '',
          name: '',
          status: 'active',
          suppliers: [],
          description: ''
        }
      }
    }
  }
)

const handleClose = () => {
  emit('update:visible', false)
}

const handleConfirm = () => {
  if (!formData.value.code.trim()) {
    ElMessage.error('主体编码不能为空')
    return
  }
  if (!formData.value.name.trim()) {
    ElMessage.error('主体名称不能为空')
    return
  }

  const now = new Date().toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).replace(/\//g, '-')

  if (props.mode === 'add') {
    ElMessage.success('新增成功')
  } else {
    ElMessage.success('编辑成功')
  }

  emit('saved')
}
</script>

<template>
  <el-dialog :model-value="visible" :title="dialogTitle" width="600px" @close="handleClose">
    <el-form :model="formData" label-width="100px">
      <el-form-item label="主体编码">
        <el-input
          v-model="formData.code"
          :disabled="mode === 'edit'"
          placeholder="请输入主体编码"
        />
      </el-form-item>
      <el-form-item label="主体名称">
        <el-input
          v-model="formData.name"
          :disabled="mode === 'edit'"
          placeholder="请输入主体名称"
        />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="formData.status" placeholder="请选择状态">
          <el-option label="启用" value="active" />
          <el-option label="停用" value="inactive" />
        </el-select>
      </el-form-item>
      <el-form-item label="关联供应商">
        <el-select
          v-model="formData.suppliers"
          multiple
          collapse-tags
          collapse-tags-tooltip
          placeholder="请选择关联供应商"
          style="width: 100%"
        >
          <el-option
            v-for="item in supplierOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="备注">
        <el-input
          v-model="formData.description"
          type="textarea"
          :rows="3"
          placeholder="请输入备注"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <span class="dialog-footer">
        <el-button @click="handleClose">取消</el-button>
        <el-button type="primary" @click="handleConfirm">确定</el-button>
      </span>
    </template>
  </el-dialog>
</template>
