import { PrismaClient } from '@prisma/client'

const MIN_CONNECTION_LIMIT = 5
const MIN_POOL_TIMEOUT_SECONDS = 20
const MIN_CONNECT_TIMEOUT_SECONDS = 15

function parsePositiveInt(value: string | null): number | null {
  if (!value) return null
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function ensureMinNumericParam(url: URL, name: string, minValue: number): void {
  const values = url.searchParams.getAll(name)
  const lastValue = values.length > 0 ? values[values.length - 1] : null
  const parsed = parsePositiveInt(lastValue)

  if (parsed === null || parsed < minValue) {
    url.searchParams.set(name, String(minValue))
  } else if (values.length > 1) {
    url.searchParams.set(name, String(parsed))
  }
}

function buildNormalizedDatasourceUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined

  try {
    const url = new URL(rawUrl)
    const incomingParams = Array.from(url.searchParams.entries()).map(([k, v]) => `${k}=${v}`)

    ensureMinNumericParam(url, 'connection_limit', MIN_CONNECTION_LIMIT)
    ensureMinNumericParam(url, 'pool_timeout', MIN_POOL_TIMEOUT_SECONDS)
    ensureMinNumericParam(url, 'connect_timeout', MIN_CONNECT_TIMEOUT_SECONDS)

    if (url.port === '6543') {
      if (url.searchParams.get('pgbouncer') !== 'true') {
        url.searchParams.set('pgbouncer', 'true')
      }
      if (!url.searchParams.get('sslmode')) {
        url.searchParams.set('sslmode', 'require')
      }
    }

    if (!globalThis.prismaLoggedGlobal) {
      globalThis.prismaLoggedGlobal = true
      const normalizedParams = Array.from(url.searchParams.entries()).map(([k, v]) => `${k}=${v}`)
      console.info(
        '[prisma] datasource config',
        JSON.stringify({
          host: url.hostname,
          port: url.port || null,
          database: url.pathname.replace(/^\//, '') || null,
          vercelEnv: process.env.VERCEL_ENV ?? null,
          vercelRegion: process.env.VERCEL_REGION ?? null,
          nodeEnv: process.env.NODE_ENV ?? null,
          incomingParams,
          normalizedParams,
        })
      )
    }

    return url.toString()
  } catch {
    return rawUrl
  }
}

const prismaClientSingleton = () => {
  return new PrismaClient({
    datasourceUrl: buildNormalizedDatasourceUrl(process.env.DATABASE_URL),
  })
}

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>
  var prismaLoggedGlobal: boolean | undefined
}

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton()

globalThis.prismaGlobal = prisma

export default prisma
