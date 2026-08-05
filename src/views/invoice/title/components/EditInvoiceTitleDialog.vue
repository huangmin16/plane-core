<script lang="ts" setup>
import { ref, reactive } from "vue"
import { FormInstance, FormRules } from "element-plus"

defineOptions({
  name: "EditInvoiceTitleDialog"
})

const visible = ref(false)
const formRef = ref<FormInstance>()
const currentEditIndex = ref(-1)

// 触发父组件更新数据
const emit = defineEmits(["save"])

// 编辑表单数据
const editForm = reactive({
  titleName: "",
  taxNumber: "",
  bankName: "",
  bankAccount: "",
  addressInfo: "",
  mailProvince: "",
  mailCity: "",
  zipCode: "",
  receiveEmail: "",
  contactPerson: "",
  phone: "",
  detailAddress: ""
})

// 表单校验规则
const rules = reactive<FormRules>({
  titleName: [{ required: true, message: "请输入发票抬头", trigger: "blur" }],
  taxNumber: [{ required: true, message: "请输入纳税识别号", trigger: "blur" }],
  bankName: [{ required: true, message: "请输入开户行", trigger: "blur" }],
  bankAccount: [{ required: true, message: "请输入银行账户", trigger: "blur" }],
  addressInfo: [{ required: true, message: "请输入地址信息", trigger: "blur" }],
  mailProvince: [{ required: true, message: "请输入邮寄省份", trigger: "blur" }],
  mailCity: [{ required: true, message: "请输入邮寄城市", trigger: "blur" }],
  receiveEmail: [
    { required: true, message: "请输入接收邮箱", trigger: "blur" },
    { type: "email", message: "请输入正确的邮箱格式", trigger: ["blur", "change"] }
  ],
  contactPerson: [{ required: true, message: "请输入联系人", trigger: "blur" }],
  phone: [{ required: true, message: "请输入电话", trigger: "blur" }],
  detailAddress: [{ required: true, message: "请输入详细地址", trigger: "blur" }]
})

const open = (row?: any, index?: number) => {
  if (row && index !== undefined) {
    // 编辑模式
    currentEditIndex.value = index
    Object.assign(editForm, row)
  } else {
    // 新增模式
    currentEditIndex.value = -1
    Object.keys(editForm).forEach((key) => {
      ;(editForm as any)[key] = ""
    })
  }
  visible.value = true
}

const handleCloseDialog = () => {
  visible.value = false
  if (formRef.value) {
    formRef.value.resetFields()
  }
}

const handleSave = () => {
  if (!formRef.value) return
  formRef.value.validate((valid) => {
    if (valid) {
      if (currentEditIndex.value !== -1) {
        emit("save", { ...editForm }, currentEditIndex.value)
      } else {
        const newData = {
          ...editForm,
          orgCode: `ORG-${Math.floor(Math.random() * 1000)
            .toString()
            .padStart(3, "0")}`,
          orgName: "新机构"
        }
        emit("save", newData, -1)
      }
      handleCloseDialog()
    }
  })
}

defineExpose({
  open
})
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="currentEditIndex === -1 ? '新增发票抬头' : '编辑发票抬头'"
    width="800px"
    :before-close="handleCloseDialog"
  >
    <el-form ref="formRef" :model="editForm" :rules="rules" label-width="120px" class="edit-form">
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="发票抬头" prop="titleName">
            <el-input v-model="editForm.titleName" placeholder="请输入发票抬头" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="纳税识别号" prop="taxNumber">
            <el-input v-model="editForm.taxNumber" placeholder="请输入纳税识别号" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="开户行" prop="bankName">
            <el-input v-model="editForm.bankName" placeholder="请输入开户行" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="银行账户" prop="bankAccount">
            <el-input v-model="editForm.bankAccount" placeholder="请输入银行账户" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="地址信息" prop="addressInfo">
            <el-input v-model="editForm.addressInfo" placeholder="请输入地址信息" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="邮寄省份" prop="mailProvince">
            <el-input v-model="editForm.mailProvince" placeholder="请输入邮寄省份" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="邮寄城市" prop="mailCity">
            <el-input v-model="editForm.mailCity" placeholder="请输入邮寄城市" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="邮编" prop="zipCode">
            <el-input v-model="editForm.zipCode" placeholder="请输入邮编" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="接收邮箱" prop="receiveEmail">
            <el-input v-model="editForm.receiveEmail" placeholder="请输入接收邮箱" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="联系人" prop="contactPerson">
            <el-input v-model="editForm.contactPerson" placeholder="请输入联系人" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="电话" prop="phone">
            <el-input v-model="editForm.phone" placeholder="请输入电话" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="详细地址" prop="detailAddress">
            <el-input v-model="editForm.detailAddress" placeholder="请输入详细地址" type="textarea" :rows="2" />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <span class="dialog-footer">
        <el-button @click="handleCloseDialog">取消</el-button>
        <el-button type="primary" @click="handleSave">确认保存</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped></style>
