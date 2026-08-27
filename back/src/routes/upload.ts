import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import crypto from 'node:crypto'
import { adminAuth } from '../auth'

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads')

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase() || '.jpg'}`),
})
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype)),
})

export const uploadRouter = Router()
uploadRouter.use(adminAuth)

/** POST /api/admin/upload (multipart, campo "file") → { url } — foto de perfil do vendedor. */
uploadRouter.post('/', upload.single('file'), (req, res) => {
  if (!req.file) { res.status(400).json({ error: 'imagem inválida (png/jpg/webp/gif, até 5MB)' }); return }
  res.status(201).json({ url: `/uploads/${req.file.filename}` })
})
