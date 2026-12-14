// Producción: una sola dirección por sitio (antes lo hacía Vercel).
import app from "./custom-worker.js"
export * from "./custom-worker.js"

export default {
  ...app,
  fetch(request, env, ctx) {
    const u = new URL(request.url)
    if (u.hostname === "posty.com.ar") return Response.redirect("https://www.posty.com.ar" + u.pathname + u.search, 308)
    return app.fetch(request, env, ctx)
  },
}
