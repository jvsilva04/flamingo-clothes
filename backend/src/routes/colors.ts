import { Router, Request, Response } from 'express';
import { pool } from '../db';
import { requireAuth } from '../middleware/auth';

export const colorsRouter = Router();

// GET /api/colors - list all (public)
colorsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT id, hex, name FROM color_palette ORDER BY name');
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});

// POST /api/colors - add or update name (admin)
colorsRouter.post('/', requireAuth, async (req: Request, res: Response) => {
  const { hex, name } = req.body;
  if (!hex || !name) return res.status(400).json({ error: 'hex e name são obrigatórios' });
  try {
    const result = await pool.query(
      `INSERT INTO color_palette (hex, name) VALUES ($1, $2)
       ON CONFLICT (hex) DO UPDATE SET name = $2
       RETURNING *`,
      [hex.toLowerCase(), name.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});

// DELETE /api/colors/:id - remove (admin)
colorsRouter.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    await pool.query('DELETE FROM color_palette WHERE id = $1', [req.params.id]);
    res.json({ message: 'Cor removida' });
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});
