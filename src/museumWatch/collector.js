const validId = (value) => (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value ?? '') ? value : undefined)
const registryKey = Symbol.for('museum-watch.collector')
const safeLabel = (value, fallback) => (/^[a-zA-Z0-9_.:-]{1,100}$/.test(value ?? '') ? value : fallback)
function pathOnly(value) {
  if (!value) return undefined
  try {
    const url = new URL(value, location.href)
    if (!['https:', 'http:'].includes(url.protocol)) return undefined
    return url.pathname
      .replace(/\/[^/]*@[^/]+/g, '/[redacted]')
      .replace(/\/[0-9a-f-]{24,}(?=\/|$)/gi, '/[id]')
      .slice(0, 400)
  } catch {
    return undefined
  }
}
function safeFrames(error) {
  return error?.stack
    ?.split('\n')
    .slice(1, 9)
    .map((line) => {
      const frame = line.match(/((?:https?:\/\/)[^\s)]+):(\d+):(\d+)/)
      return frame ? pathOnly(frame[1]) + ':' + frame[2] + ':' + frame[3] : ''
    })
    .filter(Boolean)
    .join('\n')
}
function classify(error, fallback) {
  const message = String(error?.message ?? error ?? '')
  if (/dynamically imported|loading chunk|module script/i.test(message)) return 'DynamicImportError'
  if (/webgl/i.test(message)) return 'WebGLInitializationError'
  if (/undefined|null/i.test(message)) return 'UndefinedPropertyError'
  return fallback
}

export function installCollector({
  base,
  getRoom = () => 'unknown',
  environment = 'production',
  version,
  credentials = 'omit',
} = {}) {
  if (globalThis[registryKey]) return globalThis[registryKey]
  const nativeFetch = globalThis.fetch.bind(globalThis)
  const queue = []
  const recent = new Map()
  const seen = new WeakSet()
  let timer
  let active = false
  let failures = 0
  let stopped = false
  const endpoint = base === undefined ? null : new URL(base.replace(/\/$/, '') + '/api/events', location.href).href

  function schedule(delay = 0) {
    if (stopped || active || timer !== undefined || !queue.length) return
    timer = setTimeout(flush, delay)
  }
  async function flush() {
    timer = undefined
    if (stopped || !queue.length) return
    active = true
    try {
      const response = await nativeFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials,
        body: JSON.stringify(queue[0]),
        signal: AbortSignal.timeout(5000),
      })
      if (response.status === 429 || response.status >= 500) throw new Error('Collector unavailable')
      queue.shift()
      failures = 0
    } catch {
      failures++
      if (failures >= 8) {
        queue.shift()
        failures = 0
      }
    } finally {
      active = false
      schedule(failures ? Math.min(30000, 500 * 2 ** failures) : 0)
    }
  }

  function capture(error, details = {}) {
    if (!endpoint || stopped) return
    try {
      const {
        source = 'browser',
        component,
        type = 'RuntimeError',
        file,
        route,
        line,
        column,
        status,
        requestId,
        correlationId,
        severity = 'error',
      } = details
      const category = ['RuntimeError', 'ReactRenderError'].includes(type) ? classify(error, type) : type
      const stack = safeFrames(error)
      const record = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        source,
        room: safeLabel(getRoom(), 'unknown'),
        component: safeLabel(component ?? error?.watchComponent, source),
        type: category,
        message: category.replace(/([a-z])([A-Z])/g, '$1 $2') + (status ? ' (HTTP ' + status + ')' : ''),
        stack,
        file: pathOnly(file),
        route: pathOnly(route),
        line,
        column,
        status,
        requestId,
        correlationId,
        severity,
        environment,
        version,
      }
      const signature = JSON.stringify([
        record.room,
        record.type,
        record.file,
        record.line,
        record.route,
        record.stack,
        record.component,
      ])
      if (error && typeof error === 'object') {
        if (seen.has(error)) return
        seen.add(error)
      } else if ((recent.get(signature) ?? 0) > Date.now() - 1500) return
      recent.set(signature, Date.now())
      if (recent.size > 100) recent.delete(recent.keys().next().value)
      if (queue.length >= 50) queue.splice(active ? 1 : 0, 1)
      queue.push(record)
      schedule()
    } catch {
      /* Monitoring cannot interrupt the host application. */
    }
  }
  function onError(event) {
    if ('message' in event)
      capture(event.error ?? event.message, { file: event.filename, line: event.lineno, column: event.colno })
    else {
      const file = event.target?.currentSrc || event.target?.src || event.target?.href
      if (file)
        capture(undefined, { source: 'asset', type: 'AssetLoadError', file, component: event.target.tagName })
    }
  }
  function rejection(event) {
    capture(event.reason, { type: 'UnhandledPromiseRejection' })
  }
  function webgl(event) {
    event.preventDefault()
    capture(undefined, {
      source: 'webgl',
      type: 'WebGLContextLost',
      component: 'museum-canvas',
      severity: 'critical',
    })
  }
  function preload(event) {
    capture(event.payload, { type: 'DynamicImportError', component: 'vite-loader' })
  }
  const listeners = [
    ['error', onError, true],
    ['unhandledrejection', rejection, false],
    ['webglcontextlost', webgl, true],
    ['vite:preloadError', preload, false],
  ]
  for (const [name, handler, options] of listeners) addEventListener(name, handler, options)
  const api = {
    capture,
    async fetch(
      input,
      init,
      { component = 'museum-api', timeout, correlate = false, route, source = 'api' } = {},
    ) {
      const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url
      if (!endpoint || new URL(url, location.href).href === endpoint) return nativeFetch(input, init)
      const options = { ...init }
      let correlationId
      if (correlate) {
        options.headers = new Headers(init?.headers ?? input.headers)
        correlationId = crypto.randomUUID()
        options.headers.set('X-Correlation-ID', correlationId)
      }
      const callerSignal = init?.signal ?? input.signal
      const deadline = timeout ? AbortSignal.timeout(timeout) : undefined
      if (deadline) options.signal = callerSignal ? AbortSignal.any([deadline, callerSignal]) : deadline
      try {
        const response = await nativeFetch(input, options)
        if (!response.ok)
          capture(undefined, {
            source,
            component,
            route: route ?? url,
            status: response.status,
            type: source === 'asset' ? 'AssetLoadError' : 'HttpRequestError',
            severity: response.status >= 500 ? 'critical' : 'warning',
            requestId: validId(response.headers.get('X-Request-ID')),
            correlationId,
          })
        return response
      } catch (error) {
        if (!callerSignal?.aborted)
          capture(error, {
            source,
            component,
            route: route ?? url,
            correlationId,
            type: deadline?.aborted ? 'NetworkTimeout' : 'NetworkError',
          })
        throw error
      }
    },
    stop() {
      stopped = true
      clearTimeout(timer)
      for (const [name, handler, options] of listeners) removeEventListener(name, handler, options)
      delete globalThis[registryKey]
    },
  }
  globalThis[registryKey] = api
  return api
}
