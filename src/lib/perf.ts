let hasCompletedFirstDbCall = false

export interface PerfMetric {
  route: string
  section: string
  coldPool: boolean
  dbMs: number
  renderMs: number
  totalMs: number
  queries: number
}

export async function measureDb<T>(fn: () => Promise<T>): Promise<{ data: T; dbMs: number; coldPool: boolean }> {
  const coldPool = !hasCompletedFirstDbCall
  const start = performance.now()
  try {
    const data = await fn()
    return { data, dbMs: Math.round((performance.now() - start) * 10) / 10, coldPool }
  } finally {
    hasCompletedFirstDbCall = true
  }
}

export function startPerfTimer(): number {
  return performance.now()
}

export function logPerf(metric: PerfMetric): void {
  console.info(
    `[perf] ${JSON.stringify({
      ...metric,
      dbMs: Math.round(metric.dbMs * 10) / 10,
      renderMs: Math.round(metric.renderMs * 10) / 10,
      totalMs: Math.round(metric.totalMs * 10) / 10,
    })}`
  )
}

export function logSectionPerf(params: {
  route: string
  section: string
  startedAt: number
  dbMs: number
  coldPool: boolean
  queries: number
}): void {
  const totalMs = performance.now() - params.startedAt
  logPerf({
    route: params.route,
    section: params.section,
    coldPool: params.coldPool,
    dbMs: params.dbMs,
    renderMs: Math.max(0, totalMs - params.dbMs),
    totalMs,
    queries: params.queries,
  })
}

export function buildServerTimingHeader(dbMs: number, totalMs: number, coldPool: boolean): string {
  const safeDb = Math.max(0, Math.round(dbMs * 10) / 10)
  const safeTotal = Math.max(0, Math.round(totalMs * 10) / 10)
  const safeRender = Math.max(0, Math.round((totalMs - dbMs) * 10) / 10)
  return `db;dur=${safeDb};desc="${coldPool ? "cold-pool" : "warm-pool"}", render;dur=${safeRender}, total;dur=${safeTotal}`
}
