import { type RouteRecordRaw, createRouter } from "vue-router"
import { history, flatMultiLevelRoutes } from "./helper"
import routeSettings from "@/config/route"
import { railwayPages } from "@/api/railway/reconciliation"

const Layouts = () => import("@/layouts/index.vue")

/**
 * 常驻路由
 * 除了 redirect/403/404/login 等隐藏页面，其他页面建议设置 Name 属性
 */
export const constantRoutes: RouteRecordRaw[] = [
  {
    path: "/site-management",
    component: Layouts,
    redirect: "/site-management/train-stations",
    name: "SiteManagement",
    meta: { title: "站点管理", elIcon: "Location" },
    children: [
      {
        path: "train-stations",
        component: () => import("@/views/site-management/index.vue"),
        name: "TrainStationManagement",
        meta: { title: "火车站点管理" }
      },
      {
        path: "cities",
        component: () => import("@/views/site-management/index.vue"),
        name: "CityDataManagement",
        meta: { title: "城市数据管理" }
      }
    ]
  },
  {
    path: "/redirect",
    component: Layouts,
    meta: {
      hidden: true
    },
    children: [
      {
        path: ":path(.*)",
        component: () => import("@/views/redirect/index.vue")
      }
    ]
  },
  {
    path: "/403",
    component: () => import("@/views/error-page/403.vue"),
    meta: {
      hidden: true
    }
  },
  {
    path: "/404",
    component: () => import("@/views/error-page/404.vue"),
    meta: {
      hidden: true
    },
    alias: "/:pathMatch(.*)*"
  },
  {
    path: "/login",
    component: () => import("@/views/login/index.vue"),
    meta: {
      hidden: true
    }
  },
  {
    path: "/",
    component: Layouts,
    redirect: "/dashboard",
    children: [
      {
        path: "dashboard",
        component: () => import("@/views/dashboard/index.vue"),
        name: "Dashboard",
        meta: {
          title: "首页",
          svgIcon: "dashboard",
          affix: true
        }
      }
    ]
  },
  {
    path: "/public-management",
    component: Layouts,
    redirect: "/public-management/user",
    name: "PublicManagement",
    meta: {
      title: "公共管理",
      elIcon: "Setting"
    },
    children: [
      {
        path: "user",
        component: () => import("@/views/system/user/index.vue"),
        name: "UserManagement",
        meta: {
          title: "用户管理"
        }
      },
      {
        path: "role",
        component: () => import("@/views/system/role/index.vue"),
        name: "RoleManagement",
        meta: {
          title: "角色管理"
        }
      },
      {
        path: "menu",
        component: () => import("@/views/system/menu/index.vue"),
        name: "MenuDetail",
        meta: {
          title: "菜单明细"
        }
      },
      {
        path: "log",
        component: () => import("@/views/system/log/index.vue"),
        name: "OperationLog",
        meta: {
          title: "操作日志"
        }
      },
      {
        path: "schedule-task-manage",
        component: () => import("@/views/system/schedule-task-manage/index.vue"),
        name: "ScheduleTaskManage",
        meta: {
          title: "定时任务维护"
        }
      },
      {
        path: "param",
        component: () => import("@/views/system/param/index.vue"),
        name: "ParamManagement",
        meta: {
          title: "参数管理"
        }
      }
    ]
  },
  {
    path: "/reconciliation",
    component: Layouts,
    redirect: "/reconciliation/batch",
    name: "Reconciliation",
    meta: {
      title: "对账管理",
      elIcon: "Document"
    },
    children: [
      {
        path: "invoice",
        component: () => import("@/views/reconciliation/invoice/index.vue"),
        name: "OrderInvoiceManagement",
        meta: {
          title: "发票核对"
        }
      },
      {
        path: "query",
        component: () => import("@/views/reconciliation/query/index.vue"),
        name: "OrderReconciliationQuery",
        meta: {
          title: "订单核对"
        }
      },
      {
        path: "batch",
        component: () => import("@/views/reconciliation/batch/index.vue"),
        name: "SettlementBatch",
        meta: {
          title: "账单核对"
        }
      }
    ]
  },
  {
    path: "/railway-reconciliation",
    component: Layouts,
    redirect: "/railway-reconciliation/prepayment",
    name: "RailwayReconciliation",
    meta: { title: "12306 对账管理", elIcon: "Tickets" },
    children: [
      {
        path: "prepayment",
        name: "Railway-prepayment",
        component: () => import("@/views/railway-reconciliation/index.vue"),
        props: { page: "prepayment" },
        meta: { title: railwayPages.prepayment.title }
      },
      {
        path: "order-management",
        name: "RailwayOrderManagement",
        component: () => import("@/views/railway-reconciliation/OrderManagement.vue"),
        meta: { title: "12306 订单管理" }
      },
      ...(["settlement", "service-fees", "daily-fees"] as const).map((page) => ({
        path: page,
        name: "Railway-" + page,
        component: () => import("@/views/railway-reconciliation/index.vue"),
        props: { page },
        meta: { title: railwayPages[page].title, hidden: page === "service-fees" }
      })),
      {
        path: "traffic-fees",
        name: "RailwayTrafficFees",
        component: () => import("@/views/railway-reconciliation/TrafficFees.vue"),
        meta: { title: "火车流量费核对" }
      },
      {
        path: "train-invoices",
        name: "RailwayTrainInvoiceQuery",
        component: () => import("@/views/railway-reconciliation/TrainInvoiceQuery.vue"),
        meta: { title: "火车发票查询" }
      }
    ]
  },
  {
    path: "/invoice",
    component: Layouts,
    redirect: "/invoice/service-fee",
    name: "Invoice",
    meta: {
      title: "发票管理",
      elIcon: "Tickets"
    },
    children: [
      {
        path: "service-fee",
        component: () => import("@/views/invoice/service-fee/index.vue"),
        name: "ServiceFeeInvoice",
        meta: {
          title: "服务费发票管理"
        }
      },
      {
        path: "title",
        component: () => import("@/views/invoice/title/index.vue"),
        name: "InvoiceTitle",
        meta: {
          title: "发票抬头管理"
        }
      }
    ]
  },
  {
    path: "/supplier",
    component: Layouts,
    redirect: "/supplier/rating",
    name: "Supplier",
    meta: {
      title: "供应商管理",
      elIcon: "OfficeBuilding"
    },
    children: [
      {
        path: "rating",
        component: () => import("@/views/supplier/rating/index.vue"),
        name: "SupplierRating",
        meta: {
          title: "供应商评分"
        }
      },
      {
        path: "overview",
        component: () => import("@/views/supplier/overview/index.vue"),
        name: "SupplierOverview",
        meta: {
          title: "供应商信息总览"
        }
      }
    ]
  },
  {
    path: "/settlement",
    component: Layouts,
    redirect: "/settlement/entity",
    name: "Settlement",
    meta: {
      title: "结算管理",
      elIcon: "Money"
    },
    children: [
      {
        path: "entity",
        component: () => import("@/views/settlement/entity/index.vue"),
        name: "SettlementEntity",
        meta: {
          title: "结算主体管理"
        }
      }
    ]
  }
]

/**
 * 动态路由
 * 用来放置有权限 (Roles 属性) 的路由
 * 必须带有 Name 属性
 */
export const dynamicRoutes: RouteRecordRaw[] = [
  // {
  //   path: "/permission",
  //   component: Layouts,
  //   redirect: "/permission/page",
  //   name: "Permission",
  //   meta: {
  //     title: "权限",
  //     svgIcon: "lock",
  //     roles: ["admin", "editor"], // 可以在根路由中设置角色
  //     alwaysShow: true // 将始终显示根菜单
  //   },
  //   children: [
  //     {
  //       path: "page",
  //       component: () => import("@/views/permission/page.vue"),
  //       name: "PagePermission",
  //       meta: {
  //         title: "页面级",
  //         roles: ["admin"] // 或者在子导航中设置角色
  //       }
  //     },
  //     {
  //       path: "directive",
  //       component: () => import("@/views/permission/directive.vue"),
  //       name: "DirectivePermission",
  //       meta: {
  //         title: "按钮级" // 如果未设置角色，则表示：该页面不需要权限，但会继承根路由的角色
  //       }
  //     }
  //   ]
  // }
]

export const router = createRouter({
  history,
  routes: routeSettings.thirdLevelRouteCache ? flatMultiLevelRoutes(constantRoutes) : constantRoutes
})

/** 重置路由 */
export function resetRouter() {
  // 注意：所有动态路由路由必须带有 Name 属性，否则可能会不能完全重置干净
  try {
    router.getRoutes().forEach((route) => {
      const { name, meta } = route
      if (name && meta.roles?.length) {
        router.hasRoute(name) && router.removeRoute(name)
      }
    })
  } catch {
    // 强制刷新浏览器也行，只是交互体验不是很好
    window.location.reload()
  }
}
