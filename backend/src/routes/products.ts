import { Router, Request, Response } from 'express';
import { pool } from '../db';
import { requireAuth } from '../middleware/auth';

export const productsRouter = Router();

// Subquery that returns size_colors for a product
const sizeColorsSubquery = (alias: string) => `
  (SELECT json_agg(json_build_object('id', psc.id, 'size', psc.size, 'color', psc.color, 'quantity', psc.quantity)
           ORDER BY psc.size, psc.color)
   FROM product_size_colors psc WHERE psc.product_id = ${alias}.id)
`;

// Aggregate sizes (total per size) for listing
const sizesAggSubquery = (alias: string) => `
  (SELECT json_agg(json_build_object('size', sub.size, 'quantity', sub.total) ORDER BY sub.size)
   FROM (SELECT size, SUM(quantity) AS total
         FROM product_size_colors WHERE product_id = ${alias}.id GROUP BY size) sub)
`;

// GET /api/products - list with filters
productsRouter.get('/', async (req: Request, res: Response) => {
  const {
    search, category, color, size,
    minPrice, maxPrice, page = '1', limit = '9', sortBy = 'created_at', order = 'DESC',
    showInactive, onlyInactive
  } = req.query as Record<string, string>;

  const offset = (parseInt(page) - 1) * parseInt(limit);
  const conditions: string[] = onlyInactive === 'true'
    ? ['p.active = FALSE']
    : showInactive === 'true' ? [] : ['p.active = TRUE'];
  const params: any[] = [];
  let paramIdx = 1;

  if (search) {
    conditions.push(`p.name ILIKE $${paramIdx++}`);
    params.push(`%${search}%`);
  }
  if (category) {
    conditions.push(`p.category = $${paramIdx++}`);
    params.push(category);
  }
  if (color) {
    conditions.push(`$${paramIdx++} = ANY(p.colors)`);
    params.push(color);
  }
  if (minPrice) {
    conditions.push(`p.price >= $${paramIdx++}`);
    params.push(parseFloat(minPrice));
  }
  if (maxPrice) {
    conditions.push(`p.price <= $${paramIdx++}`);
    params.push(parseFloat(maxPrice));
  }
  if (size) {
    conditions.push(`EXISTS (
      SELECT 1 FROM product_size_colors psc
      WHERE psc.product_id = p.id AND psc.size = $${paramIdx++} AND psc.quantity > 0
    )`);
    params.push(size);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const allowedSort: Record<string, string> = {
    created_at: 'p.created_at',
    price_asc: 'p.price',
    price_desc: 'p.price',
    name: 'p.name'
  };
  const sortColumn = allowedSort[sortBy] || 'p.created_at';
  const sortOrder = sortBy === 'price_asc' ? 'ASC' : order === 'ASC' ? 'ASC' : 'DESC';

  try {
    const countResult = await pool.query(
      `SELECT COUNT(DISTINCT p.id) FROM products p ${where}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    const result = await pool.query(
      `SELECT p.*,
        (SELECT url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as primary_image,
        ${sizesAggSubquery('p')} as sizes,
        ${sizeColorsSubquery('p')} as size_colors
       FROM products p
       ${where}
       GROUP BY p.id
       ORDER BY ${sortColumn} ${sortOrder}
       LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      products: result.rows,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao buscar produtos' });
  }
});

// GET /api/products/meta/categories
productsRouter.get('/meta/categories', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT DISTINCT category FROM products WHERE active = TRUE AND category IS NOT NULL ORDER BY category'
    );
    res.json(result.rows.map(r => r.category));
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});

// GET /api/products/meta/colors
productsRouter.get('/meta/colors', async (_req: Request, res: Response) => {
  try {
    // Derive colors from actual stock entries (product_size_colors) — source of truth
    const result = await pool.query(`
      WITH used AS (
        SELECT DISTINCT LOWER(psc.color) AS hex
        FROM product_size_colors psc
        JOIN products p ON psc.product_id = p.id
        WHERE p.active = TRUE AND psc.color != ''
      )
      SELECT u.hex, COALESCE(cp.name, u.hex) AS name
      FROM used u
      LEFT JOIN color_palette cp ON LOWER(cp.hex) = u.hex
      ORDER BY COALESCE(cp.name, u.hex)
    `);
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});

// GET /api/products/:id - single product with all details
productsRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT p.*,
        (SELECT json_agg(json_build_object('id', pi.id, 'url', pi.url, 'is_primary', pi.is_primary) ORDER BY pi.is_primary DESC, pi.id)
         FROM product_images pi WHERE pi.product_id = p.id) as images,
        (SELECT json_agg(json_build_object('id', pv.id, 'url', pv.url) ORDER BY pv.id)
         FROM product_videos pv WHERE pv.product_id = p.id) as videos,
        ${sizeColorsSubquery('p')} as size_colors
      FROM products p WHERE p.id = $1
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: 'Erro interno' });
  }
});

// POST /api/products - create (admin)
productsRouter.post('/', requireAuth, async (req: Request, res: Response) => {
  const { name, description, price, cost, category, colors, images, videos, sizeColors } = req.body;

  if (!name || !description || !price || !cost) {
    return res.status(400).json({ error: 'Campos obrigatórios: nome, descrição, preço, custo' });
  }
  if (!sizeColors || sizeColors.length === 0) {
    return res.status(400).json({ error: 'Adicione pelo menos um tamanho e cor' });
  }
  if (!images || images.length === 0) {
    return res.status(400).json({ error: 'Adicione pelo menos uma foto' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const productResult = await client.query(
      `INSERT INTO products (name, description, price, cost, category, colors)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [name, description, parseFloat(price), parseFloat(cost), category || null, colors || []]
    );
    const productId = productResult.rows[0].id;

    for (let i = 0; i < images.length; i++) {
      await client.query(
        'INSERT INTO product_images (product_id, url, is_primary) VALUES ($1, $2, $3)',
        [productId, images[i], i === 0]
      );
    }

    if (videos && videos.length > 0) {
      for (const video of videos) {
        await client.query(
          'INSERT INTO product_videos (product_id, url) VALUES ($1, $2)',
          [productId, video]
        );
      }
    }

    for (const sc of sizeColors) {
      await client.query(
        'INSERT INTO product_size_colors (product_id, size, color, quantity) VALUES ($1, $2, $3, $4)',
        [productId, sc.size, sc.color || '', parseInt(sc.quantity)]
      );
    }

    await client.query('COMMIT');

    const full = await pool.query(`
      SELECT p.*,
        (SELECT json_agg(json_build_object('id', pi.id, 'url', pi.url, 'is_primary', pi.is_primary))
         FROM product_images pi WHERE pi.product_id = p.id) as images,
        (SELECT json_agg(json_build_object('id', pv.id, 'url', pv.url))
         FROM product_videos pv WHERE pv.product_id = p.id) as videos,
        ${sizeColorsSubquery('p')} as size_colors
      FROM products p WHERE p.id = $1
    `, [productId]);

    res.status(201).json(full.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar produto' });
  } finally {
    client.release();
  }
});

// PUT /api/products/:id - update (admin)
productsRouter.put('/:id', requireAuth, async (req: Request, res: Response) => {
  const { name, description, price, cost, category, colors, images, videos, sizeColors, active } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE products SET name=$1, description=$2, price=$3, cost=$4, category=$5, colors=$6, active=$7, updated_at=NOW()
       WHERE id=$8`,
      [name, description, parseFloat(price), parseFloat(cost), category || null, colors || [], active !== false, req.params.id]
    );

    if (images !== undefined) {
      await client.query('DELETE FROM product_images WHERE product_id = $1', [req.params.id]);
      for (let i = 0; i < images.length; i++) {
        await client.query(
          'INSERT INTO product_images (product_id, url, is_primary) VALUES ($1, $2, $3)',
          [req.params.id, images[i], i === 0]
        );
      }
    }

    if (videos !== undefined) {
      await client.query('DELETE FROM product_videos WHERE product_id = $1', [req.params.id]);
      for (const video of videos) {
        await client.query('INSERT INTO product_videos (product_id, url) VALUES ($1, $2)', [req.params.id, video]);
      }
    }

    if (sizeColors !== undefined) {
      await client.query('DELETE FROM product_size_colors WHERE product_id = $1', [req.params.id]);
      for (const sc of sizeColors) {
        await client.query(
          'INSERT INTO product_size_colors (product_id, size, color, quantity) VALUES ($1, $2, $3, $4)',
          [req.params.id, sc.size, sc.color || '', parseInt(sc.quantity)]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ message: 'Produto atualizado' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar produto' });
  } finally {
    client.release();
  }
});

// DELETE /api/products/:id (admin)
productsRouter.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const linked = await pool.query(
      'SELECT COUNT(*) FROM order_items WHERE product_id = $1',
      [req.params.id]
    );
    if (parseInt(linked.rows[0].count) > 0) {
      return res.status(409).json({ error: 'Este produto possui pedidos vinculados e não pode ser excluído.' });
    }
    await pool.query('DELETE FROM products WHERE id = $1', [req.params.id]);
    res.json({ message: 'Produto excluído com sucesso' });
  } catch {
    res.status(500).json({ error: 'Erro ao excluir produto' });
  }
});
