import { router } from "@/router"
import { useUserStoreHook } from "@/store/modules/user"
import { usePermissionStoreHook } from "@/store/modules/permission"
import { ElMessage } from "element-plus"
import { setRouteChange } from "@/hooks/useRouteListener"
import { useTitle } from "@/hooks/useTitle"
import { getToken } from "@/utils/cache/cookies"
import routeSettings from "@/config/route"
import isWhiteList from "@/config/white-list"
import NProgress from "nprogress"
import "nprogress/nprogress.css"

NProgress.configure({ showSpinner: false })
const { setTitle } = useTitle()
const userStore = useUserStoreHook()
const permissionStore = usePermissionStoreHook()

const HOME_PATHS = new Set(["/", "/dashboard"])
const IGNORED_PATHS = new Set(["/redirect", "/login", "/403", "/404"])

const isNotFoundRoute = (matchedPaths: string[]) => matchedPaths.includes("/404")

const resolvePath = (basePath: string, routePath: string) => {
  if (routePath.startsWith("/")) return routePath
  const base = basePath === "" ? "" : basePath
  return `${base}/${routePath}`.replace(/\/+/g, "/")
}

const isPathInRoutes = (path: string, routes: any[], basePath = ""): boolean => {
  for (const route of routes) {
    if (route.meta?.hidden) continue
    const currentPath = resolvePath(basePath, route.path)
    if (currentPath === path) return true
    if (typeof route.redirect === "string" && route.redirect === path) return true
    if (Array.isArray(route.children) && route.children.length > 0) {
      if (isPathInRoutes(path, route.children, currentPath)) return true
    }
  }
  return false
}

const getFirstValidPath = (routes: any[], basePath = ""): string | null => {
  for (const route of routes) {
    if (route.meta?.hidden) continue
    const currentPath = resolvePath(basePath, route.path)
    if (IGNORED_PATHS.has(currentPath)) continue
    if (typeof route.redirect === "string" && !IGNORED_PATHS.has(route.redirect)) {
      const resolved = router.resolve(route.redirect)
      if (!isNotFoundRoute(resolved.matched.map((m) => m.path))) return route.redirect
    }
    if (Array.isArray(route.children) && route.children.length > 0) {
      const child = getFirstValidPath(route.children, currentPath)
      if (child) return child
    }
    const resolved = router.resolve(currentPath)
    if (!isNotFoundRoute(resolved.matched.map((m) => m.path))) return currentPath
  }
  return null
}

const shouldFallbackFromHome = (to: any) => {
  if (!HOME_PATHS.has(to.path)) return false
  const matchedPaths = to.matched.map((m: any) => m.path)
  if (isNotFoundRoute(matchedPaths)) return true
  return !isPathInRoutes(to.path, permissionStore.routes)
}

router.beforeEach(async (to, _from, next) => {
  NProgress.start()
  // 如果没有登陆
  if (!getToken()) {
    // 如果在免登录的白名单中，则直接进入
    if (isWhiteList(to)) return next()
    // 其他没有访问权限的页面将被重定向到登录页面
    return next("/login")
  }

  // 如果已经登录，并准备进入 Login 页面，则重定向到主页
  if (to.path === "/login") {
    return next({ path: "/" })
  }

  // 如果用户已经获得其权限角色
  if (userStore.roles.length !== 0) {
    if (shouldFallbackFromHome(to)) {
      const fallback = getFirstValidPath(permissionStore.routes)
      if (fallback && fallback !== to.path) return next({ path: fallback, replace: true })
    }
    return next()
  }

  // 否则要重新获取权限角色
  try {
    await userStore.getInfo()
    // 注意：角色必须是一个数组！ 例如: ["admin"] 或 ["developer", "editor"]
    const roles = userStore.roles
    // 生成可访问的 Routes
    routeSettings.dynamic ? permissionStore.setRoutes(roles) : permissionStore.setAllRoutes()
    // 将 "有访问权限的动态路由" 添加到 Router 中
    permissionStore.addRoutes.forEach((route) => router.addRoute(route))
    // 设置 replace: true, 因此导航将不会留下历史记录
    if (shouldFallbackFromHome(to)) {
      const fallback = getFirstValidPath(permissionStore.routes)
      if (fallback && fallback !== to.path) return next({ path: fallback, replace: true })
    }
    next({ ...to, replace: true })
  } catch (error) {
    // 过程中发生任何错误，都直接重置 Token，并重定向到登录页面
    userStore.resetToken()
    ElMessage.error((error as Error).message || "路由守卫过程发生错误")
    next("/login")
  }
})

router.afterEach((to) => {
  setRouteChange(to)
  setTitle(to.meta.title)
  NProgress.done()
})
