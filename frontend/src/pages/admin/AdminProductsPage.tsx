import React, { useState, useEffect, useRef } from 'react';
import { getProducts, getProduct, createProduct, updateProduct, deleteProduct, uploadImages, uploadVideo, getPalette, addColor, removeColor } from '../../api';
import { Product, ProductSizeColor } from '../../types';

const CATEGORIES = ['Bata', 'Blusas', 'Body', 'Calças', 'Camiseta', 'Conjuntos', 'Jaqueta', 'Macacões', 'Regata', 'Saias', 'Shorts', 'Vestidos'];
const ALL_SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XGG', '34', '36', '38', '40', '42', '44', '46', 'U'];

function fmt(n: number | string) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

interface FormData {
  name: string; description: string; price: string; cost: string;
  category: string;
  images: string[]; videos: string[];
  sizeColors: ProductSizeColor[];
  active: boolean;
}

const empty: FormData = {
  name: '', description: '', price: '', cost: '',
  category: '', images: [], videos: [],
  sizeColors: [],
  active: true,
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  // Filters
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterColor, setFilterColor] = useState('');
  const [filterSize, setFilterSize] = useState('');
  const [filterMin, setFilterMin] = useState('');
  const [filterMax, setFilterMax] = useState('');
  const [filterStatus, setFilterStatus] = useState<'active' | 'inactive' | 'all'>('active');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<FormData>(empty);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadingVid, setUploadingVid] = useState(false);
  const imgRef = useRef<HTMLInputElement>(null);
  const vidRef = useRef<HTMLInputElement>(null);

  // Color palette (global)
  const [palette, setPalette] = useState<{ id: number; hex: string; name: string }[]>([]);
  const [newColor, setNewColor] = useState('#000000');
  const [newColorName, setNewColorName] = useState('');

  // New size+color row
  const [newSize, setNewSize] = useState('M');
  const [newSizeColor, setNewSizeColor] = useState('');
  const [newSizeQty, setNewSizeQty] = useState('0');

  // Delete confirm
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);

  useEffect(() => {
    getPalette().then(setPalette).catch(() => {});
  }, []);

  // Helper: resolve color name from palette
  const colorName = (hex: string) => {
    if (!hex) return 'Sem cor';
    return palette.find(c => c.hex === hex)?.name || hex;
  };

  const addColorToPalette = async () => {
    const hex = newColor.toLowerCase();
    const name = newColorName.trim();
    if (!name) { alert('Digite um nome para a cor antes de salvar'); return; }
    try {
      const saved = await addColor(hex, name);
      setPalette(prev =>
        prev.some(c => c.id === saved.id)
          ? prev.map(c => c.id === saved.id ? saved : c)
          : [...prev, saved]
      );
      setNewColorName('');
      setNewColor('#000000');
    } catch { alert('Erro ao salvar cor'); }
  };

  const removeFromPalette = async (id: number, name: string) => {
    if (!window.confirm(`Remover a cor "${name}" da paleta global?\n\nProdutos que usam essa cor continuarão com ela, mas o nome não será exibido.`)) return;
    try {
      await removeColor(id);
      setPalette(prev => prev.filter(c => c.id !== id));
    } catch { alert('Erro ao remover cor'); }
  };

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: '12' };
      if (filterStatus === 'all') params.showInactive = 'true';
      else if (filterStatus === 'inactive') { params.showInactive = 'true'; params.onlyInactive = 'true'; }
      if (search) params.search = search;
      if (filterCat) params.category = filterCat;
      if (filterColor) params.color = filterColor;
      if (filterSize) params.size = filterSize;
      if (filterMin) params.minPrice = filterMin;
      if (filterMax) params.maxPrice = filterMax;
      const data = await getProducts(params);
      setProducts(data.products);
      setTotal(data.total);
      setPages(data.pages);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page, search, filterCat, filterColor, filterSize, filterMin, filterMax, filterStatus]);

  const openCreate = () => {
    setForm(empty);
    setEditProduct(null);
    setNewSize('M');
    setNewSizeColor('');
    setNewSizeQty('0');
    setShowModal(true);
  };

  const openEdit = async (p: Product) => {
    setLoadingEdit(true);
    try {
      const fresh = await getProduct(p.id);
      setEditProduct(fresh);
      setForm({
        name: fresh.name,
        description: fresh.description,
        price: String(fresh.price),
        cost: String(fresh.cost || ''),
        category: fresh.category || '',
        images: fresh.images?.map((i: any) => i.url) || (fresh.primary_image ? [fresh.primary_image] : []),
        videos: fresh.videos?.map((v: any) => v.url) || [],
        sizeColors: (fresh.size_colors || []).map((sc: any) => ({
          size: sc.size,
          color: (sc.color || '').toLowerCase(),
          quantity: sc.quantity,
        })),
        active: fresh.active !== false,
      });
      setNewSize('M');
      setNewSizeColor('');
      setNewSizeQty('0');
      setShowModal(true);
    } catch {
      alert('Erro ao carregar produto');
    } finally {
      setLoadingEdit(false);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setForm(empty);
    setEditProduct(null);
  };

  const handleImgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploadingImg(true);
    try {
      const data = await uploadImages(Array.from(e.target.files));
      setForm(f => ({ ...f, images: [...f.images, ...data.urls] }));
    } catch { alert('Erro ao enviar imagens'); }
    finally { setUploadingImg(false); e.target.value = ''; }
  };

  const handleVidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    setUploadingVid(true);
    try {
      const data = await uploadVideo(e.target.files[0]);
      setForm(f => ({ ...f, videos: [...f.videos, data.url] }));
    } catch { alert('Erro ao enviar vídeo'); }
    finally { setUploadingVid(false); e.target.value = ''; }
  };

  const addSizeColorRow = () => {
    if (!newSize) return;
    const colorVal = newSizeColor.toLowerCase();
    const exists = form.sizeColors.find(sc => sc.size === newSize && sc.color === colorVal);
    if (exists) { alert('Essa combinação tamanho + cor já existe'); return; }
    setForm(f => ({
      ...f,
      sizeColors: [...f.sizeColors, { size: newSize, color: colorVal, quantity: parseInt(newSizeQty) || 0 }],
    }));
  };

  const removeSizeColorRow = (idx: number) => {
    setForm(f => ({ ...f, sizeColors: f.sizeColors.filter((_, i) => i !== idx) }));
  };

  const updateSizeColorRow = (idx: number, key: 'size' | 'color' | 'quantity', val: string | number) => {
    setForm(f => {
      const updated = f.sizeColors.map((sc, i) => i === idx ? { ...sc, [key]: val } : sc);
      // Check for duplicates after the update (excluding current row)
      const current = updated[idx];
      const duplicate = updated.some((sc, i) => i !== idx && sc.size === current.size && sc.color === current.color);
      if (duplicate) {
        alert('Já existe uma linha com esse tamanho e cor');
        return f; // revert
      }
      return { ...f, sizeColors: updated };
    });
  };

  const handleSave = async () => {
    if (!form.name || !form.description || !form.price || !form.cost) {
      alert('Preencha todos os campos obrigatórios'); return;
    }
    if (form.images.length === 0) { alert('Adicione pelo menos uma foto'); return; }
    if (form.sizeColors.length === 0) { alert('Adicione pelo menos uma combinação de tamanho e estoque'); return; }

    // Derive colors automatically from the size-color entries
    const derivedColors = [...new Set(form.sizeColors.map(sc => sc.color).filter(c => c !== ''))];

    setSaving(true);
    try {
      const payload = {
        ...form,
        colors: derivedColors,
        price: parseFloat(form.price),
        cost: parseFloat(form.cost),
      };
      if (editProduct) {
        await updateProduct(editProduct.id, payload);
      } else {
        await createProduct(payload);
      }
      closeModal();
      load();
    } catch (e: any) {
      alert(e.response?.data?.error || 'Erro ao salvar produto');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try { await deleteProduct(id); setDeleteId(null); load(); }
    catch (err: any) {
      const msg = err?.response?.data?.error || 'Erro ao excluir produto';
      alert(msg);
    }
  };

  const sizeTotals = (p: Product) => {
    if (!p.size_colors) return [];
    const map: Record<string, number> = {};
    for (const sc of p.size_colors) {
      map[sc.size] = (map[sc.size] || 0) + sc.quantity;
    }
    return Object.entries(map).map(([size, qty]) => ({ size, qty }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl text-primary-900">Produtos</h1>
          <p className="text-sm text-primary-500 mt-1">{total} produto{total !== 1 ? 's' : ''} cadastrado{total !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Novo produto
        </button>
      </div>

      {/* Global Color Palette Management */}
      <details className="bg-white rounded-xl shadow-card">
        <summary className="px-5 py-4 text-sm font-semibold text-primary-700 cursor-pointer select-none flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v8"/></svg>
          Paleta de cores global
          <span className="text-xs font-normal text-primary-400 ml-1">({palette.length} cor{palette.length !== 1 ? 'es' : ''})</span>
        </summary>
        <div className="px-5 pb-5 space-y-4 border-t border-cream-100 pt-4">
          <p className="text-xs text-primary-500">As cores cadastradas aqui ficam disponíveis para associar aos produtos via tabela de estoque. Remover uma cor da paleta não remove ela dos produtos.</p>

          {/* Add new color */}
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={newColor}
              onChange={e => setNewColor(e.target.value)}
              className="w-9 h-9 rounded cursor-pointer border border-cream-300 p-0.5 flex-shrink-0"
            />
            <input
              value={newColorName}
              onChange={e => setNewColorName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addColorToPalette()}
              placeholder="Nome da cor (ex: Rosa)"
              className="input flex-1 py-2 text-sm"
            />
            <button
              type="button"
              onClick={addColorToPalette}
              className="text-sm px-4 py-2 bg-primary-900 text-cream-50 rounded hover:bg-primary-700 whitespace-nowrap flex-shrink-0"
            >+ Adicionar</button>
          </div>

          {/* Existing colors */}
          {palette.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {palette.map(c => (
                <div key={c.id} className="flex items-center gap-1.5 bg-cream-50 border border-cream-300 rounded-full px-3 py-1.5">
                  <span className="w-4 h-4 rounded-full flex-shrink-0 border border-cream-300" style={{ backgroundColor: c.hex }} />
                  <span className="text-sm text-primary-800 font-medium">{c.name}</span>
                  <span className="text-xs text-primary-400">{c.hex}</span>
                  <button
                    type="button"
                    onClick={() => removeFromPalette(c.id, c.name)}
                    className="ml-1 text-red-400 hover:text-red-600 text-base leading-none"
                    title={`Remover "${c.name}" da paleta`}
                  >×</button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-primary-400 italic">Nenhuma cor cadastrada ainda.</p>
          )}
        </div>
      </details>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-card grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3">
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por nome..." className="input col-span-2 md:col-span-1" />
        <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value as any); setPage(1); }} className="input">
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
          <option value="all">Todos</option>
        </select>
        <select value={filterCat} onChange={e => { setFilterCat(e.target.value); setPage(1); }} className="input">
          <option value="">Todas categorias</option>
          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={filterColor} onChange={e => { setFilterColor(e.target.value); setPage(1); }} className="input">
          <option value="">Todas as cores</option>
          {palette.map(c => <option key={c.hex} value={c.hex}>{c.name}</option>)}
        </select>
        <select value={filterSize} onChange={e => { setFilterSize(e.target.value); setPage(1); }} className="input">
          <option value="">Todos tamanhos</option>
          {ALL_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <input type="number" value={filterMin} onChange={e => { setFilterMin(e.target.value); setPage(1); }} placeholder="Preço min." className="input" />
        <input type="number" value={filterMax} onChange={e => { setFilterMax(e.target.value); setPage(1); }} placeholder="Preço máx." className="input" />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-primary-400">Carregando...</div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-serif text-lg text-primary-600">Nenhum produto encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-cream-200">
                  <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Produto</th>
                  <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden md:table-cell">Categoria</th>
                  <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Preço</th>
                  <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden lg:table-cell">Estoque</th>
                  <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {products.map(p => {
                  const totals = sizeTotals(p);
                  const totalQty = totals.reduce((s, t) => s + t.qty, 0);
                  return (
                    <tr key={p.id} className="border-b border-cream-100 hover:bg-cream-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.primary_image}
                            alt={p.name}
                            className="w-12 h-14 object-cover rounded-lg bg-cream-100 flex-shrink-0"
                            onError={e => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=100&q=60'; }}
                          />
                          <div>
                            <p className="font-medium text-sm text-primary-900">{p.name}</p>
                            <div className="flex gap-1 mt-1 flex-wrap">
                              {p.colors?.slice(0, 5).map((c, i) => (
                                <span
                                  key={i}
                                  className="w-3.5 h-3.5 rounded-full border border-cream-300"
                                  style={{ backgroundColor: c }}
                                  title={colorName(c)}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-primary-700 hidden md:table-cell">{p.category || '—'}</td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-semibold text-primary-900">{fmt(p.price)}</p>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {totals.slice(0, 4).map(t => (
                            <span key={t.size} className={`text-xs px-1.5 py-0.5 rounded font-medium ${t.qty > 0 ? 'bg-cream-200 text-primary-700' : 'bg-red-100 text-red-500'}`}>
                              {t.size}: {t.qty}
                            </span>
                          ))}
                          {totals.length > 4 && <span className="text-xs text-primary-400">+{totals.length - 4}</span>}
                        </div>
                        <p className="text-xs text-primary-400 mt-0.5">Total: {totalQty} un.</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${p.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                          {p.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <button onClick={() => openEdit(p)} disabled={loadingEdit} className="p-1.5 text-primary-500 hover:text-primary-800 hover:bg-cream-100 rounded transition-colors disabled:opacity-40">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button onClick={() => setDeleteId(p.id)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3,6 5,6 21,6"/><path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6m3,0V4a1,1,0,0,1,1-1h4a1,1,0,0,1,1,1v2"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex justify-center gap-1.5">
          {Array.from({ length: pages }, (_, i) => (
            <button key={i + 1} onClick={() => setPage(i + 1)}
              className={`w-8 h-8 rounded text-sm ${page === i + 1 ? 'bg-primary-900 text-cream-50' : 'bg-white text-primary-700 border border-cream-300 hover:bg-cream-100'}`}
            >{i + 1}</button>
          ))}
        </div>
      )}

      {/* Delete confirm */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="font-serif text-xl text-primary-900 mb-2">Confirmar exclusão</h3>
            <p className="text-sm text-primary-600 mb-6">Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita.</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteId(null)} className="btn-ghost">Cancelar</button>
              <button onClick={() => handleDelete(deleteId)} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded text-sm font-medium transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}

      {/* Product Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl my-8 shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-cream-200">
              <h2 className="font-serif text-xl text-primary-900">{editProduct ? 'Editar produto' : 'Novo produto'}</h2>
              <button onClick={closeModal} className="text-primary-400 hover:text-primary-700 transition-colors">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Name */}
              <div>
                <label className="label">Nome <span className="text-red-500">*</span></label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="input" placeholder="Ex: Vestido Floral Midi" />
              </div>

              {/* Category */}
              <div>
                <label className="label">Categoria</label>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="input">
                  <option value="">Selecione...</option>
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>

              {/* Price & Cost */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Preço de venda <span className="text-red-500">*</span></label>
                  <input type="number" step="0.01" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} className="input" placeholder="99.90" />
                </div>
                <div>
                  <label className="label">Custo <span className="text-red-500">*</span></label>
                  <input type="number" step="0.01" value={form.cost} onChange={e => setForm(f => ({ ...f, cost: e.target.value }))} className="input" placeholder="45.00" />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="label">Descrição <span className="text-red-500">*</span></label>
                <textarea rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="input resize-none" placeholder="Descreva o produto..." />
              </div>

              {/* Images */}
              <div>
                <label className="label">Fotos <span className="text-red-500">*</span></label>
                <div className="flex flex-wrap gap-3 mb-3">
                  {form.images.map((url, i) => (
                    <div key={i} className="relative w-20 h-24 rounded-lg overflow-hidden border border-cream-300">
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      <button
                        onClick={() => setForm(f => ({ ...f, images: f.images.filter((_, idx) => idx !== i) }))}
                        className="absolute top-0.5 right-0.5 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center"
                      >×</button>
                      {i === 0 && <span className="absolute bottom-0 left-0 right-0 bg-primary-900/70 text-cream-50 text-xs text-center py-0.5">Principal</span>}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => imgRef.current?.click()}
                    disabled={uploadingImg}
                    className="w-20 h-24 border-2 border-dashed border-cream-400 rounded-lg flex flex-col items-center justify-center text-cream-500 hover:border-primary-700 hover:text-primary-700 transition-colors text-xs"
                  >
                    {uploadingImg ? '...' : <><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg><span className="mt-1">Foto</span></>}
                  </button>
                </div>
                <input ref={imgRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImgUpload} />
                <p className="text-xs text-primary-500">A primeira foto será a imagem principal.</p>
              </div>

              {/* Videos */}
              <div>
                <label className="label">Vídeos</label>
                <div className="space-y-2 mb-2">
                  {form.videos.map((url, i) => (
                    <div key={i} className="flex items-center gap-2 bg-cream-50 rounded-lg px-3 py-2">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary-500 flex-shrink-0">
                        <polygon points="23,7 16,12 23,17 23,7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
                      </svg>
                      <span className="text-xs text-primary-700 flex-1 truncate">{url.split('/').pop()}</span>
                      <button onClick={() => setForm(f => ({ ...f, videos: f.videos.filter((_, idx) => idx !== i) }))} className="text-red-400 hover:text-red-600">×</button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => vidRef.current?.click()} disabled={uploadingVid} className="btn-outline text-sm py-2">
                  {uploadingVid ? 'Enviando...' : '+ Adicionar vídeo'}
                </button>
                <input ref={vidRef} type="file" accept="video/*" className="hidden" onChange={handleVidUpload} />
              </div>

              {/* Stock per size + color */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label mb-0">Estoque por Tamanho e Cor <span className="text-red-500">*</span></label>
                </div>
                <p className="text-xs text-primary-500 mb-3">
                  As cores do produto são definidas aqui. Adicione uma linha para cada combinação de tamanho e cor.
                  {palette.length === 0 && (
                    <span className="text-amber-600 ml-1">Cadastre cores na paleta global antes de associar ao produto.</span>
                  )}
                </p>

                {/* Existing rows */}
                {form.sizeColors.length > 0 && (
                  <div className="mb-3 rounded-xl border border-cream-200 overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-cream-50 border-b border-cream-200">
                          <th className="text-left px-3 py-2 text-xs font-semibold text-primary-500">Tamanho</th>
                          <th className="text-left px-3 py-2 text-xs font-semibold text-primary-500">Cor</th>
                          <th className="text-left px-3 py-2 text-xs font-semibold text-primary-500">Qtd</th>
                          <th className="px-3 py-2 w-8" />
                        </tr>
                      </thead>
                      <tbody>
                        {form.sizeColors.map((sc, i) => (
                          <tr key={i} className="border-b border-cream-100 last:border-0">
                            <td className="px-3 py-2">
                              <select
                                value={sc.size}
                                onChange={e => updateSizeColorRow(i, 'size', e.target.value)}
                                className="input py-1 text-xs w-24"
                              >
                                {ALL_SIZES.map(s => <option key={s}>{s}</option>)}
                              </select>
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-2">
                                {sc.color && (
                                  <span className="w-5 h-5 rounded-full border border-cream-300 flex-shrink-0" style={{ backgroundColor: sc.color }} />
                                )}
                                <select
                                  value={sc.color}
                                  onChange={e => updateSizeColorRow(i, 'color', e.target.value)}
                                  className="input py-1 text-xs flex-1"
                                >
                                  <option value="">Sem cor</option>
                                  {palette.map(c => <option key={c.hex} value={c.hex}>{c.name}</option>)}
                                </select>
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min="0"
                                value={sc.quantity}
                                onChange={e => updateSizeColorRow(i, 'quantity', parseInt(e.target.value) || 0)}
                                className="input py-1 text-xs w-20"
                              />
                            </td>
                            <td className="px-3 py-2 text-center">
                              <button type="button" onClick={() => removeSizeColorRow(i)} className="text-red-400 hover:text-red-600">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3,6 5,6 21,6"/><path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6"/></svg>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Add new combination */}
                <div className="bg-cream-50 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-medium text-primary-600">Adicionar combinação</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <select value={newSize} onChange={e => setNewSize(e.target.value)} className="input py-1.5 text-sm w-28 flex-shrink-0">
                      {ALL_SIZES.map(s => <option key={s}>{s}</option>)}
                    </select>
                    <div className="flex items-center gap-1.5 flex-1 min-w-[140px]">
                      {newSizeColor && (
                        <span className="w-5 h-5 rounded-full border border-cream-300 flex-shrink-0" style={{ backgroundColor: newSizeColor }} />
                      )}
                      <select value={newSizeColor} onChange={e => setNewSizeColor(e.target.value)} className="input py-1.5 text-sm flex-1">
                        <option value="">Sem cor</option>
                        {palette.map(c => <option key={c.hex} value={c.hex}>{c.name}</option>)}
                      </select>
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={newSizeQty}
                      onChange={e => setNewSizeQty(e.target.value)}
                      className="input py-1.5 text-sm w-20 flex-shrink-0"
                      placeholder="Qtd"
                    />
                    <button
                      type="button"
                      onClick={addSizeColorRow}
                      className="px-3 py-1.5 bg-primary-900 text-cream-50 rounded text-sm hover:bg-primary-700 flex-shrink-0"
                    >+ Add</button>
                  </div>
                </div>

                {/* Summary of colors in this product */}
                {form.sizeColors.some(sc => sc.color) && (
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-primary-500">Cores neste produto:</span>
                    {[...new Set(form.sizeColors.map(sc => sc.color).filter(Boolean))].map(hex => (
                      <span key={hex} className="flex items-center gap-1 text-xs bg-cream-100 rounded-full px-2 py-0.5">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: hex }} />
                        {colorName(hex)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Status */}
              <label className="flex items-center gap-3 cursor-pointer">
                <div
                  onClick={() => setForm(f => ({ ...f, active: !f.active }))}
                  className={`w-11 h-6 rounded-full transition-colors relative ${form.active ? 'bg-primary-900' : 'bg-cream-400'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-all ${form.active ? 'right-0.5' : 'left-0.5'}`} />
                </div>
                <span className="text-sm font-medium text-primary-700">Produto ativo (visível no site)</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 p-6 border-t border-cream-200">
              <button onClick={closeModal} className="btn-ghost">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">
                {saving ? 'Salvando...' : editProduct ? 'Salvar alterações' : 'Criar produto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
