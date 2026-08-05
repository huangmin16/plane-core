import { describe, expect, it, vi } from "vitest"
import { removeToken, setToken } from "@/utils/cache/cookies"

describe("首页无权限时默认跳转", () => {
  it("当 /dashboard 不存在时，访问 / 自动跳转到首个可访问页面", async () => {
    vi.resetModules()
    setToken("test-token")

    const { router } = await import("@/router")
    await import("@/router/permission")
    const { useUserStoreHook } = await import("@/store/modules/user")
    const { usePermissionStoreHook } = await import("@/store/modules/permission")

    const userStore = useUserStoreHook()
    const permissionStore = usePermissionStoreHook()

    userStore.roles = ["admin"]
    permissionStore.setAllRoutes()

    router.removeRoute("Dashboard")

    await router.push("/")
    await router.isReady()

    expect(router.currentRoute.value.path).toBe("/public-management/user")

    removeToken()
  })
})
