import { MockMethod } from 'vite-plugin-mock'
import mockjs from 'mockjs'

const { Random } = mockjs

const list: any[] = []
for (let i = 0; i < 50; i++) {
  list.push({
    id: Random.guid(),
    username: Random.name(),
    phone: Random.natural(13000000000, 19999999999).toString(),
    email: Random.email(),
    roles: Random.pick(['admin', 'editor']),
    status: Random.boolean(),
    createTime: Random.datetime()
  })
}

export default [
  {
    url: '/api/v1/table',
    method: 'get',
    response: ({ query }) => {
      const { currentPage = 1, size = 10, username, phone } = query
      let mockList = list.filter((item) => {
        if (username && item.username.indexOf(username) < 0) return false
        if (phone && item.phone.indexOf(phone) < 0) return false
        return true
      })
      const pageList = mockList.slice((currentPage - 1) * size, currentPage * size)
      return {
        code: 0,
        data: {
          list: pageList,
          total: mockList.length
        },
        message: '获取表格数据成功'
      }
    }
  },
  {
    url: '/api/v1/table',
    method: 'post',
    response: () => {
      return {
        code: 0,
        data: null,
        message: '创建成功'
      }
    }
  },
  {
    url: '/api/v1/table',
    method: 'put',
    response: () => {
      return {
        code: 0,
        data: null,
        message: '更新成功'
      }
    }
  },
  {
    url: new RegExp('/api/v1/table/.*'),
    method: 'delete',
    response: () => {
      return {
        code: 0,
        data: null,
        message: '删除成功'
      }
    }
  }
] as MockMethod[]
