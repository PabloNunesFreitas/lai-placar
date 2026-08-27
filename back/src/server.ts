import 'dotenv/config'
import http from 'node:http'
import { createApp } from './app'
import { initRealtime } from './realtime'

const origin = process.env.FRONT_ORIGIN ?? '*'
const app = createApp(origin)
const server = http.createServer(app)
initRealtime(server, origin)
const port = Number(process.env.PORT ?? 4100)
server.listen(port, () => console.log(`LAI Placar API on :${port}`))
