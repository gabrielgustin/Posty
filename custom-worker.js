// Worker propio: el de OpenNext más la tarea diaria que en Vercel era `crons` de vercel.json.
import worker from './.open-next/worker.js'

export * from './.open-next/worker.js'

export default {
  fetch: worker.fetch,
  // Cron Trigger: llama a la misma ruta que llamaba Vercel, con la clave CRON_SECRET. Es segura si corre dos veces.
  async scheduled(controller, env, ctx) {
    const pedido = new Request('https://posty.invalid/api/cron/suscripciones', { headers: { Authorization: `Bearer ${env.CRON_SECRET}` } })
    ctx.waitUntil(worker.fetch(pedido, env, ctx).then((r) => console.log('cron suscripciones', r.status)))
  },
}
