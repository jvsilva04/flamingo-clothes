import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getProducts, getColors } from '../api';
import { Product } from '../types';
import ProductCard from '../components/ProductCard';

const CATEGORIES = ['Bata', 'Blusas', 'Body', 'Calças', 'Camiseta', 'Conjuntos', 'Jaqueta', 'Macacões', 'Regata', 'Saias', 'Shorts', 'Vestidos'];
const SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XGG', '34', '36', '38', '40', '42', '44', '46', 'U'];

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters from URL
  const [selectedCats, setSelectedCats] = useState<string[]>(() => {
    const c = searchParams.get('category');
    return c ? [c] : [];
  });
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([20, 200]);
  const [sortBy, setSortBy] = useState('created_at');
  const [page, setPage] = useState(1);
  const [search] = useState(() => searchParams.get('search') || '');
  const [availableColors, setAvailableColors] = useState<{ hex: string; name: string }[]>([]);

  useEffect(() => {
    getColors().then(setAvailableColors).catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {
        page: String(page),
        limit: '9',
        sortBy,
        minPrice: String(priceRange[0]),
        maxPrice: String(priceRange[1]),
      };
      if (selectedCats.length === 1) params.category = selectedCats[0];
      if (selectedSizes.length === 1) params.size = selectedSizes[0];
      if (selectedColors.length === 1) params.color = selectedColors[0];
      if (search) params.search = search;

      const data = await getProducts(params);
      setProducts(data.products);
      setTotal(data.total);
      setPages(data.pages);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, selectedCats, selectedSizes, selectedColors, priceRange, search]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const toggleItem = (arr: string[], setArr: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setPage(1);
    setArr(prev => prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val]);
  };

  const clearFilters = () => {
    setSelectedCats([]); setSelectedSizes([]); setSelectedColors([]);
    setPriceRange([20, 200]); setPage(1);
    setSearchParams({});
  };

  const sortOptions = [
    { value: 'created_at', label: 'Destaques' },
    { value: 'price_asc', label: 'Menor preço' },
    { value: 'price_desc', label: 'Maior preço' },
    { value: 'name', label: 'A - Z' },
  ];

  return (
    <div className="min-h-screen bg-cream-50 pt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex gap-8">
          {/* Sidebar Filters */}
          <aside className="hidden lg:block w-60 flex-shrink-0">
            <div className="sticky top-24 space-y-8">
              {/* Categories */}
              <div>
                <h3 className="text-xs uppercase tracking-widest font-semibold text-primary-700 mb-4">Categorias</h3>
                <div className="space-y-2.5">
                  {CATEGORIES.map(cat => (
                    <label key={cat} className="flex items-center gap-2.5 cursor-pointer group">
                      <div
                        onClick={() => toggleItem(selectedCats, setSelectedCats, cat)}
                        className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors ${
                          selectedCats.includes(cat) ? 'bg-primary-900 border-primary-900' : 'border-cream-600 group-hover:border-primary-700'
                        }`}
                      >
                        {selectedCats.includes(cat) && (
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                            <path d="M1.5 5L4 7.5 8.5 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
                          </svg>
                        )}
                      </div>
                      <span
                        className="text-sm text-primary-700 group-hover:text-primary-900 cursor-pointer"
                        onClick={() => toggleItem(selectedCats, setSelectedCats, cat)}
                      >{cat}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-cream-300" />

              {/* Filters */}
              <div>
                <h3 className="text-xs uppercase tracking-widest font-semibold text-primary-700 mb-5">Filtrar por</h3>

                {/* Price */}
                <div className="mb-6">
                  <p className="text-sm font-medium text-primary-800 mb-3">Preço</p>
                  <input
                    type="range"
                    min={20} max={200}
                    value={priceRange[1]}
                    onChange={e => { setPriceRange([priceRange[0], parseInt(e.target.value)]); setPage(1); }}
                    className="w-full accent-primary-900"
                  />
                  <div className="flex justify-between text-xs text-primary-600 mt-1">
                    <span>R$ {priceRange[0]}</span>
                    <span>R$ {priceRange[1]}</span>
                  </div>
                </div>

                {/* Sizes */}
                <div className="mb-6">
                  <p className="text-sm font-medium text-primary-800 mb-3">Tamanho</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SIZES.map(s => (
                      <button
                        key={s}
                        onClick={() => toggleItem(selectedSizes, setSelectedSizes, s)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                          selectedSizes.includes(s)
                            ? 'bg-primary-900 text-cream-50 border-primary-900'
                            : 'border-cream-500 text-primary-700 hover:border-primary-700'
                        }`}
                      >{s}</button>
                    ))}
                  </div>
                </div>

                {/* Colors */}
                {availableColors.length > 0 && (
                  <div className="mb-6">
                    <p className="text-sm font-medium text-primary-800 mb-3">Cor</p>
                    <div className="flex flex-col gap-2">
                      {availableColors.map(c => {
                        const hasName = c.name && !c.name.startsWith('#');
                        return (
                          <button
                            key={c.hex}
                            onClick={() => toggleItem(selectedColors, setSelectedColors, c.hex)}
                            title={c.name}
                            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all text-left ${
                              selectedColors.includes(c.hex)
                                ? 'bg-primary-900 border-primary-900 text-cream-50'
                                : 'border-cream-400 text-primary-700 hover:border-primary-700 bg-white'
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full flex-shrink-0 border border-cream-300" style={{ backgroundColor: c.hex }} />
                            {hasName ? c.name : <span className="opacity-60 text-xs">{c.hex}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  onClick={clearFilters}
                  className="w-full border border-cream-500 text-primary-700 hover:border-primary-900 hover:text-primary-900 text-sm py-2 rounded-lg transition-colors"
                >
                  Limpar Filtros
                </button>
              </div>
            </div>
          </aside>

          {/* Main content */}
          <div className="flex-1 min-w-0">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-primary-600">
                {loading ? 'Carregando...' : `Mostrando ${total} produto${total !== 1 ? 's' : ''}`}
              </p>
              <select
                value={sortBy}
                onChange={e => { setSortBy(e.target.value); setPage(1); }}
                className="text-sm border border-cream-400 rounded-lg px-3 py-2 bg-white text-primary-800 focus:outline-none focus:ring-2 focus:ring-primary-600"
              >
                {sortOptions.map(o => (
                  <option key={o.value} value={o.value}>Ordenar: {o.label}</option>
                ))}
              </select>
            </div>

            {/* Grid */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="card animate-pulse">
                    <div className="bg-cream-200" style={{ aspectRatio: '3/4' }} />
                    <div className="p-4 space-y-2">
                      <div className="h-4 bg-cream-200 rounded w-3/4" />
                      <div className="h-5 bg-cream-200 rounded w-1/2" />
                      <div className="h-10 bg-cream-200 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-24">
                <svg className="mx-auto mb-4 text-cream-400" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                  <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
                </svg>
                <p className="font-serif text-xl text-primary-700">Nenhum produto encontrado</p>
                <p className="text-sm text-primary-500 mt-2">Tente ajustar os filtros de busca</p>
                <button onClick={clearFilters} className="mt-4 btn-outline">Limpar filtros</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 page-enter">
                {products.map(p => <ProductCard key={p.id} product={p} palette={availableColors} />)}
              </div>
            )}

            {/* Pagination */}
            {pages > 1 && (
              <div className="flex justify-center items-center gap-1.5 mt-10">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="w-9 h-9 rounded-lg border border-cream-400 flex items-center justify-center text-primary-700 hover:bg-cream-200 disabled:opacity-40 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15,18 9,12 15,6"/></svg>
                </button>
                {Array.from({ length: Math.min(5, pages) }, (_, i) => {
                  let p: number;
                  if (pages <= 5) p = i + 1;
                  else if (page <= 3) p = i + 1;
                  else if (page >= pages - 2) p = pages - 4 + i;
                  else p = page - 2 + i;
                  return (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                        page === p
                          ? 'bg-primary-900 text-cream-50'
                          : 'border border-cream-400 text-primary-700 hover:bg-cream-200'
                      }`}
                    >{p}</button>
                  );
                })}
                <button
                  onClick={() => setPage(p => Math.min(pages, p + 1))}
                  disabled={page === pages}
                  className="w-9 h-9 rounded-lg border border-cream-400 flex items-center justify-center text-primary-700 hover:bg-cream-200 disabled:opacity-40 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9,18 15,12 9,6"/></svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
