import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Product } from '../types';
import { useCart } from '../context/CartContext';

interface Props {
  product: Product;
  palette?: { hex: string; name: string }[];
}

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function ProductCard({ product, palette = [] }: Props) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const colorNameMap: Record<string, string> = {};
  for (const c of palette) colorNameMap[c.hex] = c.name;

  const image = product.primary_image || product.images?.[0]?.url || '';

  // Aggregate available sizes from size_colors
  const sizeMap: Record<string, number> = {};
  for (const sc of product.size_colors || []) {
    sizeMap[sc.size] = (sizeMap[sc.size] || 0) + sc.quantity;
  }
  const availSizes = Object.entries(sizeMap).filter(([, qty]) => qty > 0).map(([size]) => size);

  // Unique colors with stock
  const colorSet = new Set<string>();
  for (const sc of product.size_colors || []) {
    if (sc.color && sc.quantity > 0) colorSet.add(sc.color);
  }
  const availColors = Array.from(colorSet);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    // If multiple colors or sizes need selection, go to product page
    if (availColors.length > 1 || !availSizes.length) {
      navigate(`/produto/${product.id}`);
      return;
    }
    const color = availColors.length === 1 ? availColors[0] : undefined;
    const colorName = color ? (colorNameMap[color] || color) : undefined;
    const defaultSize = availSizes[0];
    if (!defaultSize) { navigate(`/produto/${product.id}`); return; }
    addItem(product, defaultSize, 1, color, colorName);
  };

  return (
    <div
      className="card cursor-pointer group"
      onClick={() => navigate(`/produto/${product.id}`)}
    >
      {/* Image */}
      <div className="product-img-wrap relative overflow-hidden bg-cream-100" style={{ aspectRatio: '3/4' }}>
        <img
          src={image}
          alt={product.name}
          className="w-full h-full object-cover"
          onError={e => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=60'; }}
          loading="lazy"
        />
        {/* Color dots */}
        {product.colors && product.colors.length > 0 && (
          <div className="absolute bottom-3 right-3 flex gap-1.5">
            {product.colors.slice(0, 4).map((c, i) => (
              <span
                key={i}
                className="w-4 h-4 rounded-full border-2 border-white shadow"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        )}
        {/* Quick sizes overlay */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
          <div className="flex flex-wrap gap-1">
            {availSizes.slice(0, 6).map(s => (
              <span key={s} className="text-xs bg-white/90 text-primary-900 px-1.5 py-0.5 rounded font-medium">
                {s}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        {product.category && (
          <p className="text-xs text-primary-500 uppercase tracking-widest font-medium mb-1">{product.category}</p>
        )}
        <h3 className="font-serif text-base text-primary-900 leading-snug mb-1 line-clamp-2">{product.name}</h3>
        <p className="font-bold text-primary-800 text-lg">{fmt(product.price)}</p>
        <button
          onClick={handleAddToCart}
          className="mt-3 w-full bg-primary-900 hover:bg-primary-700 text-cream-50 text-sm py-2.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 01-8 0"/>
          </svg>
          Adicionar ao carrinho
        </button>
      </div>
    </div>
  );
}
