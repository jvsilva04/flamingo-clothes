import { Router, Request, Response } from 'express';
import { pool } from '../db';
import { requireAuth } from '../middleware/auth';

export const customersRouter = Router();

customersRouter.get('/', requireAuth, async (req: Request, res: Response) => {
  const { search, name, email, phone, page = '1', limit = '20' } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (search || name) {
    conditions.push(`name ILIKE $${idx++}`);
    params.push(`%${search || name}%`);
  }
  if (email) {
    conditions.push(`email ILIKE $${idx++}`);
    params.push(`%${email}%`);
  }
  if (phone) {
    conditions.push(`phone ILIKE $${idx++}`);
    params.push(`%${phone}%`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const countResult = await pool.query(`SELECT COUNT(*) FROM customers ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    const result = await pool.query(
      `SELECT * FROM customers ${where} ORDER BY name ASC LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, parseInt(limit), offset]
    );

    res.json({ customers: result.rows, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch {
    res.status(500).json({ error: 'Erro ao buscar clientes' });
  }
});

customersRouter.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT * FROM customers WHERE id = $1', [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Cliente não encontrado' });
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});

customersRouter.post('/', requireAuth, async (req: Request, res: Response) => {
  const { name, email, phone } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome é obrigatório' });
  try {
    const result = await pool.query(
      'INSERT INTO customers (name, email, phone) VALUES ($1, $2, $3) RETURNING *',
      [name, email || null, phone || null]
    );
    res.status(201).json(result.rows[0]);
  } catch {
    res.status(500).json({ error: 'Erro ao criar cliente' });
  }
});

customersRouter.put('/:id', requireAuth, async (req: Request, res: Response) => {
  const { name, email, phone } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome é obrigatório' });
  try {
    const result = await pool.query(
      'UPDATE customers SET name=$1, email=$2, phone=$3, updated_at=NOW() WHERE id=$4 RETURNING *',
      [name, email || null, phone || null, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Cliente não encontrado' });
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: 'Erro ao atualizar cliente' });
  }
});

customersRouter.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    await pool.query('DELETE FROM customers WHERE id = $1', [req.params.id]);
    res.json({ message: 'Cliente removido' });
  } catch {
    res.status(500).json({ error: 'Erro ao remover cliente' });
  }
});

customersRouter.get('/:id/orders', requireAuth, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT o.*, 
        (SELECT json_agg(json_build_object(
          'id', oi.id, 'product_id', oi.product_id, 'quantity', oi.quantity,
          'size', oi.size, 'color', oi.color, 'sold_price', oi.sold_price,
          'product_name', p.name
        )) FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = o.id) as items
       FROM orders o WHERE o.customer_id = $1 ORDER BY o.order_date DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: 'Erro ao buscar pedidos' });
  }
});
