import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth } from '../middleware/auth';

export const uploadRouter = Router();

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const imageUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp|gif/;
    cb(null, allowed.test(file.mimetype));
  }
});

const videoUpload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /mp4|mov|avi|webm/;
    cb(null, allowed.test(file.mimetype));
  }
});

const BASE_URL = process.env.API_URL || '';

uploadRouter.post('/image', requireAuth, imageUpload.single('file'), (req: Request, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhuma imagem enviada' });
  const url = `${BASE_URL}/uploads/${req.file.filename}`;
  res.json({ url });
});

uploadRouter.post('/images', requireAuth, imageUpload.array('files', 20), (req: Request, res: Response) => {
  const files = req.files as Express.Multer.File[];
  if (!files?.length) return res.status(400).json({ error: 'Nenhuma imagem enviada' });
  const urls = files.map(f => `${BASE_URL}/uploads/${f.filename}`);
  res.json({ urls });
});

uploadRouter.post('/video', requireAuth, videoUpload.single('file'), (req: Request, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum vídeo enviado' });
  const url = `${BASE_URL}/uploads/${req.file.filename}`;
  res.json({ url });
});

uploadRouter.delete('/:filename', requireAuth, (req: Request, res: Response) => {
  const filePath = path.join(uploadDir, req.params.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    res.json({ message: 'Arquivo removido' });
  } else {
    res.status(404).json({ error: 'Arquivo não encontrado' });
  }
});
