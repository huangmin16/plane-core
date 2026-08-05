export type AsyncTreeKey = string | number

export type AsyncTreeRequestParams = {
  parentId?: AsyncTreeKey | null
  keyword?: string
  signal?: AbortSignal
  cancelToken?: AbortSignal
}

export type AsyncTreeRequest<TNode> = (params: AsyncTreeRequestParams) => Promise<TNode[]>
