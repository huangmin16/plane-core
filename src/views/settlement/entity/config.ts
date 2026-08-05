export interface SettlementEntity {
  id: number
  code: string
  name: string
  status: 'active' | 'inactive'
  suppliers: string[]
  description: string
  createTime: string
  updateTime: string
  creator: string
  updater: string
}

export interface DataProcessTask {
  id: number
  entityCodes: string[]
  timeRange: [string, string]
  operationType: 'push' | 'export'
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  result: string
  createTime: string
  completeTime: string
}

export const tableColumns = [
  {
    prop: 'code',
    label: '主体编码',
    width: 150,
    align: 'center'
  },
  {
    prop: 'name',
    label: '主体名称',
    width: 180,
    align: 'center'
  },
  {
    prop: 'status',
    label: '状态',
    width: 100,
    align: 'center',
    slot: 'status'
  },
  {
    prop: 'suppliers',
    label: '关联供应商',
    minWidth: 200,
    align: 'center',
    slot: 'suppliers'
  },
  {
    prop: 'createTime',
    label: '创建时间',
    width: 180,
    align: 'center'
  },
  {
    prop: 'updateTime',
    label: '更新时间',
    width: 180,
    align: 'center'
  }
]

export const supplierOptions = [
  { label: '差壹', value: 'chaiyi' },
  { label: '梓如', value: 'ziru' }
]
