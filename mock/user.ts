import { MockMethod } from 'vite-plugin-mock'

export default [
  {
    url: '/api/v1/login/code',
    method: 'get',
    response: () => {
      return {
        code: 0,
        data: 'mock-code-1234',
        message: '获取验证码成功'
      }
    }
  },
  {
    url: '/api/v1/users/login',
    method: 'post',
    response: ({ body }) => {
      return {
        code: 0,
        data: {
          token: body.username === 'admin' ? 'admin-token' : 'editor-token'
        },
        message: '登录成功'
      }
    }
  },
  {
    url: '/api/v1/users/info',
    method: 'get',
    response: ({ headers }) => {
      const token = headers.authorization
      if (token === 'Bearer admin-token') {
        return {
          code: 0,
          data: {
            username: 'admin',
            roles: ['admin']
          },
          message: '获取用户信息成功'
        }
      } else if (token === 'Bearer editor-token') {
        return {
          code: 0,
          data: {
            username: 'editor',
            roles: ['editor']
          },
          message: '获取用户信息成功'
        }
      }
      return {
        code: 401,
        data: null,
        message: '获取用户信息失败'
      }
    }
  }
] as MockMethod[]
