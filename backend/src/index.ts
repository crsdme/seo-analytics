import { createApp } from './app.js'
import { env } from './config/env.js'
import { ensureSchema } from './db/ensure-schema.js'
import { seedDefaultAdmin } from './db/seed.js'

async function main() {
  await ensureSchema()
  await seedDefaultAdmin()

  const app = createApp()
  app.listen(env.API_PORT, () => {
    console.log(`API listening on :${env.API_PORT}`)
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
