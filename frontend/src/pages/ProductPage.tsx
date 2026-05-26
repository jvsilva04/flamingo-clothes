import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getProduct, getColors } from '../api';
import { Product, ProductSizeColor } from '../types';
import { useCart } from '../context/CartContext';

function fmt(n: number | string) {
  return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addItem, items } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [colorNames, setColorNames] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [selectedImg, setSelectedImg] = useState(0);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);

  useEffect(() => {
    getColors().then(palette => {
      const map: Record<string, string> = {};
      palette.forEach(c => { map[c.hex] = c.name; });
      setColorNames(map);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getProduct(parseInt(id))
      .then(p => {
        setProduct(p);
        // Auto-select if only one color
        const colors = getProductColors(p);
        if (colors.length === 1) setSelectedColor(colors[0]);
      })
      .catch(() => navigate('/'))
      .finally(() => setLoading(false));
  }, [id]);

  // Derive unique colors that have at least some stock
  function getProductColors(p: Product): string[] {
    if (!p.size_colors) return [];
    const colorMap: Record<string, number> = {};
    for (const sc of p.size_colors) {
      if (!sc.color) continue;
      colorMap[sc.color] = (colorMap[sc.color] || 0) + sc.quantity;
    }
    // Return colors in the order they appear in product.colors (palette order)
    const palette = p.colors || [];
    const ordered = palette.filter(c => colorMap[c] !== undefined);
    // Also add any color in size_colors not in palette
    for (const c of Object.keys(colorMap)) {
      if (!ordered.includes(c)) ordered.push(c);
    }
    return ordered;
  }

  // Total stock for a specific color
  function colorTotalStock(color: string): number {
    return product?.size_colors
      ?.filter(sc => sc.color === color)
      .reduce((s, sc) => s + sc.quantity, 0) ?? 0;
  }

  // Available sizes given selected color (or all sizes if no color selected)
  function availableSizesForColor(color: string): ProductSizeColor[] {
    if (!product?.size_colors) return [];
    if (!color) {
      // Aggregate by size across all colors
      const map: Record<string, number> = {};
      for (const sc of product.size_colors) {
        map[sc.size] = (map[sc.size] || 0) + sc.quantity;
      }
      return Object.entries(map).map(([size, quantity]) => ({ size, color: '', quantity }));
    }
    return product.size_colors.filter(sc => sc.color === color);
  }

  // Stock for a specific size+color combination
  function sizeColorStock(size: string, color: string): number {
    if (!product?.size_colors) return 0;
    return product.size_colors
      .filter(sc => sc.size === size && sc.color === color)
      .reduce((s, sc) => s + sc.quantity, 0);
  }

  const handleAdd = () => {
    if (!product) return;
    const colors = getProductColors(product);
    if (colors.length > 0 && !selectedColor) {
      setError('Selecione uma cor'); return;
    }
    if (!selectedSize) { setError('Selecione um tamanho'); return; }
    if (qty < 1) { setError('Informe a quantidade'); return; }

    const stock = selectedColor
      ? sizeColorStock(selectedSize, selectedColor)
      : (sizesForColor.find(s => s.size === selectedSize)?.quantity ?? 0);

    if (stock === 0) { setError('Combinação sem estoque'); return; }

    // Check how much is already in the cart for this same combo
    const inCart = items.find(
      i => i.product.id === product.id && i.size === selectedSize && (i.color || '') === (selectedColor || '')
    )?.quantity ?? 0;

    if (inCart + qty > stock) {
      const available = stock - inCart;
      if (available <= 0) {
        setError(`Você já adicionou todo o estoque disponível (${stock} unidade${stock > 1 ? 's' : ''}) ao carrinho`);
      } else {
        setError(`Quantidade excede o estoque. Você pode adicionar ainda ${available} unidade${available > 1 ? 's' : ''} (estoque: ${stock})`);
      }
      return;
    }

    setError('');
    addItem(product, selectedSize, qty, selectedColor || undefined, selectedColor ? (colorNames[selectedColor] || selectedColor) : undefined);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  if (loading) return (
    <div className="min-h-screen pt-16 bg-cream-50">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 animate-pulse">
          <div className="bg-cream-200 rounded-2xl" style={{ aspectRatio: '3/4' }} />
          <div className="space-y-4 pt-4">
            <div className="h-8 bg-cream-200 rounded w-3/4" />
            <div className="h-6 bg-cream-200 rounded w-1/3" />
            <div className="h-32 bg-cream-200 rounded" />
          </div>
        </div>
      </div>
    </div>
  );

  if (!product) return null;

  const images = product.images || (product.primary_image ? [{ url: product.primary_image, is_primary: true }] : []);
  const productColors = getProductColors(product);
  const sizesForColor = availableSizesForColor(selectedColor);
  const totalStock = (product.size_colors || []).reduce((s, sc) => s + sc.quantity, 0);
  const soldOut = product.size_colors && product.size_colors.length > 0 && totalStock === 0;
  const currentSizeInfo = sizesForColor.find(s => s.size === selectedSize);

  // When color changes, reset size if it's no longer available in the new color
  const handleColorSelect = (c: string) => {
    setSelectedColor(c);
    setError('');
    const sizesInNewColor = availableSizesForColor(c);
    const stillAvail = sizesInNewColor.find(s => s.size === selectedSize && s.quantity > 0);
    if (!stillAvail) setSelectedSize('');
  };

  return (
    <div className="min-h-screen pt-16 bg-cream-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-primary-500 mb-8">
          <button onClick={() => navigate('/')} className="hover:text-primary-800 transition-colors">Home</button>
          <span>/</span>
          {product.category && (
            <>
              <button onClick={() => navigate(`/?category=${product.category}`)} className="hover:text-primary-800 transition-colors">{product.category}</button>
              <span>/</span>
            </>
          )}
          <span className="text-primary-800 font-medium">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 page-enter">
          {/* Images */}
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-cream-100" style={{ aspectRatio: '3/4' }}>
              <img
                src={images[selectedImg]?.url}
                alt={product.name}
                className="w-full h-full object-cover"
                onError={e => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=70'; }}
              />
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setSelectedImg(i => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
                    aria-label="Imagem anterior"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => setSelectedImg(i => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
                    aria-label="Próxima imagem"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6"/>
                    </svg>
                  </button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedImg(i)}
                    className={`flex-shrink-0 w-20 h-24 rounded-lg overflow-hidden border-2 transition-all ${
                      selectedImg === i ? 'border-primary-900 opacity-100' : 'border-transparent opacity-60 hover:opacity-80'
                    }`}
                  >
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            {product.videos && product.videos.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-primary-700">Vídeos do produto</p>
                {product.videos.map((v, i) => (
                  <video key={i} src={v.url} controls className="w-full rounded-xl" />
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="lg:pt-4">
            {product.category && (
              <span className="text-xs uppercase tracking-widest text-primary-500 font-semibold">{product.category}</span>
            )}
            <h1 className="font-serif text-3xl text-primary-900 mt-2 leading-tight">{product.name}</h1>
            <p className="text-3xl font-bold text-primary-800 mt-4">{fmt(product.price)}</p>

            {/* Color selector */}
            {productColors.length > 0 && (
              <div className="mt-5">
                <p className="text-sm font-medium text-primary-700 mb-2">Cor</p>
                <div className="flex gap-2 flex-wrap">
                  {productColors.map((c, i) => {
                    const stock = colorTotalStock(c);
                    const outOfStock = stock === 0;
                    const name = colorNames[c] || c;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => !outOfStock && handleColorSelect(c)}
                        disabled={outOfStock}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-full border-2 text-sm font-medium transition-all ${
                          outOfStock
                            ? 'opacity-30 cursor-not-allowed border-cream-300 text-primary-400'
                            : selectedColor === c
                            ? 'border-primary-900 bg-primary-900 text-cream-50'
                            : 'border-cream-400 text-primary-700 hover:border-primary-700 bg-white'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full flex-shrink-0 border border-white/30"
                          style={{ backgroundColor: c }}
                        />
                        <span className={outOfStock ? 'line-through' : ''}>{name}</span>
                        {outOfStock && <span className="text-xs">(esgotado)</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size selector */}
            {sizesForColor.length > 0 && (
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-primary-700">Tamanho</p>
                  {currentSizeInfo && currentSizeInfo.quantity > 0 && (
                    <span className="text-xs text-primary-500">
                      {currentSizeInfo.quantity} disponível{currentSizeInfo.quantity > 1 ? 'is' : ''}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizesForColor.map(s => {
                    const avail = s.quantity > 0;
                    return (
                      <button
                        key={s.size}
                        onClick={() => { if (avail) { setSelectedSize(s.size); setError(''); } }}
                        disabled={!avail}
                        className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all ${
                          selectedSize === s.size
                            ? 'bg-primary-900 text-cream-50 border-primary-900'
                            : avail
                            ? 'border-cream-500 text-primary-700 hover:border-primary-900'
                            : 'border-cream-300 text-cream-400 cursor-not-allowed line-through opacity-40'
                        }`}
                      >{s.size}</button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity */}
            <div className="mt-6">
              <p className="text-sm font-medium text-primary-700 mb-2">Quantidade</p>
              <div className="flex items-center border border-cream-400 rounded-lg w-fit overflow-hidden">
                <button onClick={() => setQty(q => Math.max(1, q - 1))} className="px-4 py-2.5 text-primary-700 hover:bg-cream-200 transition-colors font-medium">−</button>
                <span className="px-5 py-2.5 text-primary-900 font-medium min-w-[3rem] text-center">{qty}</span>
                <button onClick={() => setQty(q => q + 1)} className="px-4 py-2.5 text-primary-700 hover:bg-cream-200 transition-colors font-medium">+</button>
              </div>
            </div>

            {/* Error */}
            {error && <p className="mt-3 text-red-500 text-sm font-medium">{error}</p>}

            {/* Add to cart */}
            <div className="mt-6 space-y-3">
              {soldOut ? (
                <div className="w-full py-4 rounded-xl font-medium text-base flex items-center justify-center gap-3 bg-cream-200 text-primary-400 cursor-not-allowed select-none">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                  </svg>
                  Produto Esgotado
                </div>
              ) : (
                <button
                  onClick={handleAdd}
                  className={`w-full py-4 rounded-xl font-medium text-base flex items-center justify-center gap-3 transition-all ${
                    added
                      ? 'bg-green-600 text-white'
                      : 'bg-primary-900 hover:bg-primary-700 text-cream-50'
                  }`}
                >
                  {added ? (
                    <>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20,6 9,17 4,12"/>
                      </svg>
                      Adicionado ao carrinho!
                    </>
                  ) : (
                    <>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                        <line x1="3" y1="6" x2="21" y2="6"/>
                        <path d="M16 10a4 4 0 01-8 0"/>
                      </svg>
                      Adicionar ao carrinho
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Description */}
            <div className="mt-8 pt-8 border-t border-cream-300">
              <h3 className="font-serif text-lg text-primary-900 mb-3">Descrição</h3>
              <p className="text-sm text-primary-600 leading-relaxed">{product.description}</p>
            </div>

            {/* Policies */}
            <div className="mt-6 space-y-3">
              {[
                { icon: '🚚', text: 'Frete calculado no checkout' },
                { icon: '↩️', text: 'Troca em até 7 dias' },
                { icon: '🔒', text: 'Compra 100% segura' },
              ].map(({ icon, text }) => (
                <div key={text} className="flex items-center gap-3 text-sm text-primary-600">
                  <span className="text-base">{icon}</span>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
