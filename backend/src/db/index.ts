import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=disable') ? false : undefined,
});

export async function initDb() {
  const client = await pool.connect();
  try {
    // ── Create tables ────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        cost DECIMAL(10,2) NOT NULL,
        category VARCHAR(100),
        colors TEXT[] DEFAULT '{}',
        active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS product_images (
        id SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
        url VARCHAR(500) NOT NULL,
        is_primary BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS product_videos (
        id SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
        url VARCHAR(500) NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS product_sizes (
        id SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
        size VARCHAR(20) NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS product_size_colors (
        id SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
        size VARCHAR(20) NOT NULL,
        color VARCHAR(20) NOT NULL DEFAULT '',
        quantity INTEGER NOT NULL DEFAULT 0,
        UNIQUE (product_id, size, color)
      );

      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        phone VARCHAR(50),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        customer_id INTEGER REFERENCES customers(id),
        total_value DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        installments INTEGER,
        interest_rate DECIMAL(5,2),
        order_date DATE NOT NULL,
        payment_status VARCHAR(50) DEFAULT 'unpaid',
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
        product_id INTEGER REFERENCES products(id),
        quantity INTEGER NOT NULL,
        size VARCHAR(20),
        color VARCHAR(20),
        sold_price DECIMAL(10,2) NOT NULL
      );

      CREATE TABLE IF NOT EXISTS color_palette (
        id SERIAL PRIMARY KEY,
        hex VARCHAR(20) UNIQUE NOT NULL,
        name VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // ── Migrations for existing databases ────────────────────────────────────

    // Migration: Add color column to order_items if it doesn't exist yet
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name='order_items' AND column_name='color'
        ) THEN
          ALTER TABLE order_items ADD COLUMN color VARCHAR(20);
        END IF;
      END$$;
    `);

    // Migration: Ensure UNIQUE constraint exists on product_size_colors
    // (older databases may have been created before the constraint was added)
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
          WHERE tc.table_name = 'product_size_colors'
            AND tc.constraint_type = 'UNIQUE'
            AND kcu.column_name = 'color'
        ) THEN
          -- Remove any duplicate rows first (keep the one with the lowest id)
          DELETE FROM product_size_colors a
          USING product_size_colors b
          WHERE a.id > b.id
            AND a.product_id = b.product_id
            AND a.size = b.size
            AND a.color = b.color;

          -- Now add the constraint
          ALTER TABLE product_size_colors
            ADD CONSTRAINT product_size_colors_product_id_size_color_key
            UNIQUE (product_id, size, color);
        END IF;
      END$$;
    `);

    // Migration: Migrate product_sizes → product_size_colors (one-time, then delete source rows)
    // Uses ON CONFLICT DO NOTHING to be safe, then removes migrated rows from product_sizes
    // so this migration is a no-op on subsequent server restarts.
    await client.query(`
      WITH inserted AS (
        INSERT INTO product_size_colors (product_id, size, color, quantity)
        SELECT ps.product_id, ps.size, '', ps.quantity
        FROM product_sizes ps
        ON CONFLICT (product_id, size, color) DO NOTHING
        RETURNING product_id, size
      )
      DELETE FROM product_sizes ps
      USING inserted i
      WHERE ps.product_id = i.product_id AND ps.size = i.size;
    `);

    // Migration: Remove legacy empty-color rows from the product_sizes migration
    // that are now orphaned because the product uses the color system.
    // Only removes color='' rows for products that have at least one row with a real color.
    await client.query(`
      DELETE FROM product_size_colors
      WHERE color = ''
        AND product_id IN (
          SELECT DISTINCT product_id
          FROM product_size_colors
          WHERE color != ''
        );
    `);

    // ── Seed admin user ───────────────────────────────────────────────────────
    const adminExists = await client.query(
      'SELECT id FROM admin_users WHERE username = $1',
      [process.env.ADMIN_USERNAME || 'admin']
    );
    if (adminExists.rows.length === 0) {
      const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'flamingo123', 10);
      await client.query(
        'INSERT INTO admin_users (username, password_hash) VALUES ($1, $2)',
        [process.env.ADMIN_USERNAME || 'admin', hash]
      );
      console.log('Default admin user created');
    }

    // ── Seed color palette ────────────────────────────────────────────────────
    const paletteExists = await client.query('SELECT id FROM color_palette LIMIT 1');
    if (paletteExists.rows.length === 0) {
      const defaultColors = [
        { hex: '#8b2020', name: 'Vinho' },
        { hex: '#a0522d', name: 'Cobre' },
        { hex: '#c8954a', name: 'Caramelo' },
        { hex: '#f5deb3', name: 'Bege' },
        { hex: '#1c1c1c', name: 'Preto' },
        { hex: '#2f2f2f', name: 'Grafite' },
      ];
      for (const c of defaultColors) {
        await client.query('INSERT INTO color_palette (hex, name) VALUES ($1, $2)', [c.hex, c.name]);
      }
    }

    // ── Seed sample products ──────────────────────────────────────────────────
    const productsExist = await client.query('SELECT id FROM products LIMIT 1');
    if (productsExist.rows.length === 0) {
      await seedProducts(client);
    }

    console.log('Database initialized successfully');
  } finally {
    client.release();
  }
}

async function seedProducts(client: any) {
  const sizes = ['PP', 'P', 'M', 'G', 'GG'];

  const products = [
    { name: 'Vestido Floral Midi', category: 'Vestidos', price: 99.90, cost: 45.00, colors: ['#8b2020', '#a0522d'], description: 'Vestido midi floral com tecido leve e fluido, perfeito para o dia a dia.' },
    { name: 'Vestido Canelado', category: 'Vestidos', price: 89.90, cost: 38.00, colors: ['#8b2020', '#1c1c1c'], description: 'Vestido canelado justo com alças finas.' },
    { name: 'Blazer Alfaiataria', category: 'Conjuntos', price: 149.90, cost: 65.00, colors: ['#f5deb3', '#1c1c1c'], description: 'Blazer de alfaiataria clássico com botões dourados.' },
    { name: 'Vestido Linho', category: 'Vestidos', price: 119.90, cost: 52.00, colors: ['#f5deb3', '#a0522d'], description: 'Vestido de linho com decote V e cinto tressê.' },
    { name: 'Vestido Slip Dress', category: 'Vestidos', price: 79.90, cost: 34.00, colors: ['#1c1c1c', '#8b2020'], description: 'Slip dress com alças ajustáveis e renda na barra.' },
    { name: 'Camisa Clássica', category: 'Blusas', price: 69.90, cost: 28.00, colors: ['#f5deb3', '#1c1c1c'], description: 'Camisa clássica com botões e colarinho.' },
    { name: 'Conjunto Alfaiataria', category: 'Conjuntos', price: 199.90, cost: 88.00, colors: ['#8b2020', '#1c1c1c'], description: 'Conjunto de blazer e calça de alfaiataria.' },
    { name: 'Saia Midi Plissada', category: 'Saias', price: 89.90, cost: 38.00, colors: ['#8b2020', '#a0522d'], description: 'Saia midi plissada com cós elástico.' },
    { name: 'Macacão Pantacourt', category: 'Macacões', price: 129.90, cost: 56.00, colors: ['#1c1c1c', '#8b2020'], description: 'Macacão pantacourt com decote V e manga curta.' },
    { name: 'Calça Pantalona', category: 'Calças', price: 99.90, cost: 44.00, colors: ['#1c1c1c', '#a0522d'], description: 'Calça pantalona de cintura alta com pernas largas.' },
  ];

  const placeholderImages: Record<string, string> = {
    'Vestido Floral Midi': 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400&q=80',
    'Vestido Canelado': 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&q=80',
    'Blazer Alfaiataria': 'https://images.unsplash.com/photo-1594938298603-c8148c4b5c7a?w=400&q=80',
    'Vestido Linho': 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400&q=80',
    'Vestido Slip Dress': 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=400&q=80',
    'Camisa Clássica': 'https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?w=400&q=80',
    'Conjunto Alfaiataria': 'https://images.unsplash.com/photo-1603400521630-9f2de124b33b?w=400&q=80',
    'Saia Midi Plissada': 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=400&q=80',
    'Macacão Pantacourt': 'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=400&q=80',
    'Calça Pantalona': 'https://images.unsplash.com/photo-1506629082955-511b1aa562c8?w=400&q=80',
  };

  for (const product of products) {
    const result = await client.query(
      `INSERT INTO products (name, description, price, cost, category, colors)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [product.name, product.description, product.price, product.cost, product.category, product.colors]
    );
    const productId = result.rows[0].id;

    const imgUrl = placeholderImages[product.name] || 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80';
    await client.query(
      'INSERT INTO product_images (product_id, url, is_primary) VALUES ($1, $2, TRUE)',
      [productId, imgUrl]
    );

    // Seed size+color combinations
    const productSizes = sizes.slice(0, Math.floor(Math.random() * 2) + 3);
    for (const size of productSizes) {
      for (const color of product.colors) {
        const qty = Math.floor(Math.random() * 8) + 1;
        await client.query(
          'INSERT INTO product_size_colors (product_id, size, color, quantity) VALUES ($1, $2, $3, $4)',
          [productId, size, color, qty]
        );
      }
    }
  }

  console.log('Sample products seeded');
}
