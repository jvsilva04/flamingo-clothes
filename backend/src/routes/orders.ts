import { Router, Request, Response } from 'express';
import { pool } from '../db';
import { requireAuth } from '../middleware/auth';

export const ordersRouter = Router();

const orderSelect = `
  SELECT o.*,
    c.name as customer_name, c.email as customer_email, c.phone as customer_phone,
    (SELECT json_agg(json_build_object(
      'id', oi.id, 'product_id', oi.product_id, 'quantity', oi.quantity,
      'size', oi.size, 'color', oi.color, 'sold_price', oi.sold_price,
      'product_name', p.name,
      'primary_image', (SELECT url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1)
    )) FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = o.id) as items
  FROM orders o
  LEFT JOIN customers c ON c.id = o.customer_id
`;

// Deduct stock for a list of order items
async function deductStock(client: any, items: any[]) {
  for (const item of items) {
    if (!item.size) continue;
    const color = item.color || '';
    await client.query(
      `UPDATE product_size_colors
       SET quantity = GREATEST(0, quantity - $1)
       WHERE product_id = $2 AND size = $3 AND color = $4`,
      [item.quantity, item.product_id, item.size, color]
    );
  }
}

// Restore stock for existing order items (before update or delete)
async function restoreStock(client: any, orderId: number) {
  const existing = await client.query(
    'SELECT product_id, size, color, quantity FROM order_items WHERE order_id = $1',
    [orderId]
  );
  for (const item of existing.rows) {
    if (!item.size) continue;
    const color = item.color || '';
    await client.query(
      `UPDATE product_size_colors
       SET quantity = quantity + $1
       WHERE product_id = $2 AND size = $3 AND color = $4`,
      [item.quantity, item.product_id, item.size, color]
    );
  }
}

ordersRouter.get('/', requireAuth, async (req: Request, res: Response) => {
  const { customer, product, minValue, maxValue, startDate, endDate, paymentStatus, page = '1', limit = '20' } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (customer) {
    conditions.push(`c.name ILIKE $${idx++}`);
    params.push(`%${customer}%`);
  }
  if (product) {
    conditions.push(`EXISTS (SELECT 1 FROM order_items oi2 JOIN products p2 ON p2.id = oi2.product_id WHERE oi2.order_id = o.id AND p2.name ILIKE $${idx++})`);
    params.push(`%${product}%`);
  }
  if (minValue) {
    conditions.push(`o.total_value >= $${idx++}`);
    params.push(parseFloat(minValue));
  }
  if (maxValue) {
    conditions.push(`o.total_value <= $${idx++}`);
    params.push(parseFloat(maxValue));
  }
  if (startDate) {
    conditions.push(`o.order_date >= $${idx++}`);
    params.push(startDate);
  }
  if (endDate) {
    conditions.push(`o.order_date <= $${idx++}`);
    params.push(endDate);
  }
  if (paymentStatus) {
    conditions.push(`o.payment_status = $${idx++}`);
    params.push(paymentStatus);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const countResult = await pool.query(
      `SELECT COUNT(DISTINCT o.id) FROM orders o LEFT JOIN customers c ON c.id = o.customer_id ${where}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    const result = await pool.query(
      `${orderSelect} ${where} ORDER BY o.order_date DESC, o.created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, parseInt(limit), offset]
    );

    res.json({ orders: result.rows, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao buscar pedidos' });
  }
});

ordersRouter.get('/revenue/monthly', requireAuth, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT
        EXTRACT(YEAR FROM order_date)::int  AS year,
        EXTRACT(MONTH FROM order_date)::int AS month,
        SUM(total_value)::float             AS total
      FROM orders
      WHERE payment_status = 'paid'
      GROUP BY year, month
      ORDER BY year DESC, month DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno' });
  }
});

ordersRouter.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`${orderSelect} WHERE o.id = $1`, [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Pedido não encontrado' });
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});

ordersRouter.post('/', requireAuth, async (req: Request, res: Response) => {
  const { customer_id, items, total_value, payment_method, installments, interest_rate, order_date, payment_status, notes } = req.body;

  if (!customer_id || !items?.length || !payment_method || !order_date) {
    return res.status(400).json({ error: 'Campos obrigatórios incompletos' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const orderResult = await client.query(
      `INSERT INTO orders (customer_id, total_value, payment_method, installments, interest_rate, order_date, payment_status, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [customer_id, parseFloat(total_value), payment_method, installments || null, interest_rate || null, order_date, payment_status || 'unpaid', notes || null]
    );
    const orderId = orderResult.rows[0].id;

    for (const item of items) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, size, color, sold_price) VALUES ($1, $2, $3, $4, $5, $6)',
        [orderId, item.product_id, item.quantity, item.size || null, item.color || null, parseFloat(item.sold_price)]
      );
    }

    // Deduct stock
    await deductStock(client, items);

    await client.query('COMMIT');
    const full = await pool.query(`${orderSelect} WHERE o.id = $1`, [orderId]);
    res.status(201).json(full.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar pedido' });
  } finally {
    client.release();
  }
});

ordersRouter.put('/:id', requireAuth, async (req: Request, res: Response) => {
  const { customer_id, items, total_value, payment_method, installments, interest_rate, order_date, payment_status, notes } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE orders SET customer_id=$1, total_value=$2, payment_method=$3, installments=$4, interest_rate=$5,
       order_date=$6, payment_status=$7, notes=$8, updated_at=NOW() WHERE id=$9`,
      [customer_id, parseFloat(total_value), payment_method, installments || null, interest_rate || null, order_date, payment_status || 'unpaid', notes || null, req.params.id]
    );

    if (items !== undefined) {
      // Restore stock for old items before replacing
      await restoreStock(client, parseInt(req.params.id));

      await client.query('DELETE FROM order_items WHERE order_id = $1', [req.params.id]);
      for (const item of items) {
        await client.query(
          'INSERT INTO order_items (order_id, product_id, quantity, size, color, sold_price) VALUES ($1, $2, $3, $4, $5, $6)',
          [req.params.id, item.product_id, item.quantity, item.size || null, item.color || null, parseFloat(item.sold_price)]
        );
      }

      // Deduct stock for new items
      await deductStock(client, items);
    }

    await client.query('COMMIT');
    const full = await pool.query(`${orderSelect} WHERE o.id = $1`, [req.params.id]);
    res.json(full.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar pedido' });
  } finally {
    client.release();
  }
});

ordersRouter.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Restore stock before deleting
    await restoreStock(client, parseInt(req.params.id));
    await client.query('DELETE FROM orders WHERE id = $1', [req.params.id]);
    await client.query('COMMIT');
    res.json({ message: 'Pedido removido' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover pedido' });
  } finally {
    client.release();
  }
});
