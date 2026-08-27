import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'

let io: Server | null = null

export function initRealtime(http: HttpServer, origin: string) {
  io = new Server(http, { cors: { origin, methods: ['GET', 'POST'] } })
  io.on('connection', (socket) => {
    socket.on('join', (campaignId: string) => {
      if (typeof campaignId === 'string') socket.join(`campaign:${campaignId}`)
    })
  })
  return io
}

/** Placar mudou (qualquer CRUD): TV refaz o GET do board. */
export function notifyBoardChanged(campaignId: string) {
  io?.to(`campaign:${campaignId}`).emit('board:changed', { campaignId })
}

/** Evento novo: TV abre o momento (card + música). */
export function notifySale(campaignId: string, payload: unknown) {
  io?.to(`campaign:${campaignId}`).emit('sale:new', payload)
}
