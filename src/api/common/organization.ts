export interface OrganizationNode {
  id: string
  label: string
  hasChildren?: boolean
  children?: OrganizationNode[]
}

const ORG_TREE: Record<string, string[]> = {
  root: ["集团总部", "北京分公司", "上海分公司", "广州分公司", "深圳分公司"],
  集团总部: ["财务部", "行政部", "信息部"],
  北京分公司: ["财务部", "运营部"],
  上海分公司: ["财务部", "销售部"],
  广州分公司: ["财务部"],
  深圳分公司: ["财务部", "采购部"],
  财务部: ["出纳组", "会计组"],
  行政部: ["综合组"],
  信息部: ["开发组", "运维组"]
}

const buildNode = (id: string): OrganizationNode => {
  const childrenIds = ORG_TREE[id] || []
  return {
    id,
    label: id,
    hasChildren: childrenIds.length > 0,
    children: childrenIds.map((childId) => ({
      id: childId,
      label: childId,
      hasChildren: (ORG_TREE[childId] || []).length > 0
    }))
  }
}

export function getOrganizationTreeLevelApi(params: {
  parentId?: string | null
  keyword?: string
  signal?: AbortSignal
  cancelToken?: AbortSignal
}) {
  const parentId = params.parentId ?? "root"
  const list = (ORG_TREE[parentId] || []).map(buildNode)
  const keyword = (params.keyword || "").trim()
  if (!keyword) return Promise.resolve(list)

  const filtered = list
    .filter((n) => n.label.includes(keyword) || (n.children || []).some((c) => c.label.includes(keyword)))
    .map((n) => {
      const next = { ...n }
      if (Array.isArray(next.children)) {
        next.children = next.children.filter((c) => c.label.includes(keyword))
        next.hasChildren = next.hasChildren || next.children.length > 0
      }
      return next
    })

  return Promise.resolve(filtered)
}
