import React, { useState, useEffect } from 'react';
import { getOrders, createOrder, updateOrder, deleteOrder, getCustomers, getProducts } from '../../api';
import { Order, Customer, Product } from '../../types';

function fmt(n: number) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function fmtDate(d: string) { return new Date(d + 'T00:00:00').toLocaleDateString('pt-BR'); }

const paymentMethods = [
  { value: 'cash', label: 'Dinheiro' },
  { value: 'debit', label: 'Cartão débito' },
  { value: 'credit', label: 'Cartão crédito' },
  { value: 'pix', label: 'PIX' },
];
const paymentStatusOptions = [
  { value: 'paid', label: 'Pago' },
  { value: 'partial', label: 'Pago parcialmente' },
  { value: 'unpaid', label: 'Não pago' },
];
const statusColors: Record<string, string> = { paid: 'bg-green-100 text-green-700', partial: 'bg-yellow-100 text-yellow-700', unpaid: 'bg-red-100 text-red-600' };

interface OrderItemForm {
  product_id: string; product_name: string;
  quantity: string; size: string; color: string; sold_price: string;
}

interface FormData {
  customer_id: string; items: OrderItemForm[];
  payment_method: string; installments: string; interest_rate: string;
  order_date: string; payment_status: string; notes: string;
}

const emptyItem = (): OrderItemForm => ({ product_id: '', product_name: '', quantity: '1', size: '', color: '', sold_price: '' });

const emptyForm: FormData = {
  customer_id: '', items: [emptyItem()],
  payment_method: 'pix', installments: '1', interest_rate: '',
  order_date: new Date().toISOString().split('T')[0], payment_status: 'unpaid', notes: '',
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterProduct, setFilterProduct] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd, setFilterEnd] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: '15' };
      if (filterCustomer) params.customer = filterCustomer;
      if (filterProduct) params.product = filterProduct;
      if (filterStatus) params.paymentStatus = filterStatus;
      if (filterStart) params.startDate = filterStart;
      if (filterEnd) params.endDate = filterEnd;
      const data = await getOrders(params);
      setOrders(data.orders); setTotal(data.total); setPages(data.pages);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [page, filterCustomer, filterProduct, filterStatus, filterStart, filterEnd]);

  const loadSelectData = async () => {
    const [c, p] = await Promise.all([
      getCustomers({ limit: '200' }),
      getProducts({ limit: '200' }),
    ]);
    setCustomers(c.customers);
    setProducts(p.products);
  };

  const openCreate = () => {
    loadSelectData();
    setForm(emptyForm);
    setEditOrder(null);
    setShowModal(true);
  };

  const openEdit = (o: Order) => {
    loadSelectData();
    setEditOrder(o);
    setForm({
      customer_id: String(o.customer_id),
      items: o.items?.map(i => ({
        product_id: String(i.product_id),
        product_name: i.product_name || '',
        quantity: String(i.quantity),
        size: i.size || '',
        color: i.color || '',
        sold_price: String(i.sold_price),
      })) || [],
      payment_method: o.payment_method,
      installments: String(o.installments || 1),
      interest_rate: String(o.interest_rate || ''),
      order_date: o.order_date,
      payment_status: o.payment_status,
      notes: o.notes || '',
    });
    setShowModal(true);
  };

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, emptyItem()] }));
  const removeItemRow = (i: number) => setForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const updateItem = (i: number, key: keyof OrderItemForm, val: string) =>
    setForm(f => ({ ...f, items: f.items.map((it, idx) => idx === i ? { ...it, [key]: val } : it) }));

  const onProductSelect = (i: number, productId: string) => {
    const p = products.find(pr => String(pr.id) === productId);
    updateItem(i, 'product_id', productId);
    updateItem(i, 'size', '');
    updateItem(i, 'color', '');
    if (p) {
      updateItem(i, 'product_name', p.name);
      updateItem(i, 'sold_price', String(p.price));
      // Auto-select first color if product has colors
      const colors = getProductColorsForOrder(p);
      if (colors.length === 1) updateItem(i, 'color', colors[0]);
    }
  };

  const onColorSelect = (i: number, color: string) => {
    updateItem(i, 'color', color);
    updateItem(i, 'size', ''); // reset size when color changes
  };

  // Get unique colors from product's size_colors
  function getProductColorsForOrder(p: Product): string[] {
    if (!p.size_colors) return p.colors || [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const sc of p.size_colors) {
      if (sc.color && sc.quantity > 0 && !seen.has(sc.color)) {
        seen.add(sc.color);
        result.push(sc.color);
      }
    }
    return result;
  }

  // Get available sizes for a product+color combo
  function getSizesForColor(p: Product, color: string) {
    if (!p.size_colors) return [];
    return p.size_colors
      .filter(sc => sc.color === color && sc.quantity > 0)
      .map(sc => ({ size: sc.size, quantity: sc.quantity }));
  }

  const computedTotal = form.items.reduce((s, it) => {
    const base = parseFloat(it.sold_price || '0') * parseInt(it.quantity || '1');
    return s + (isNaN(base) ? 0 : base);
  }, 0);

  const finalTotal = form.payment_method === 'credit' && parseInt(form.installments) > 1 && parseFloat(form.interest_rate) > 0
    ? computedTotal * (1 + parseFloat(form.interest_rate) / 100)
    : computedTotal;

  const handleSave = async () => {
    if (!form.customer_id) { alert('Selecione um cliente'); return; }
    if (form.items.some(i => !i.product_id)) { alert('Selecione todos os produtos'); return; }
    setSaving(true);
    try {
      const payload = {
        customer_id: parseInt(form.customer_id),
        items: form.items.map(i => ({
          product_id: parseInt(i.product_id),
          quantity: parseInt(i.quantity),
          size: i.size || null,
          color: i.color || null,
          sold_price: parseFloat(i.sold_price),
        })),
        total_value: finalTotal,
        payment_method: form.payment_method,
        installments: form.payment_method === 'credit' ? parseInt(form.installments) : null,
        interest_rate: form.payment_method === 'credit' && parseFloat(form.interest_rate) > 0 ? parseFloat(form.interest_rate) : null,
        order_date: form.order_date,
        payment_status: form.payment_status,
        notes: form.notes,
      };
      if (editOrder) await updateOrder(editOrder.id, payload);
      else await createOrder(payload);
      setShowModal(false);
      load();
    } catch (e: any) {
      alert(e.response?.data?.error || 'Erro ao salvar pedido');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    try { await deleteOrder(id); setDeleteId(null); load(); }
    catch { alert('Erro ao excluir pedido'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl text-primary-900">Pedidos</h1>
          <p className="text-sm text-primary-500 mt-1">{total} pedido{total !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Novo pedido
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-card grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <input value={filterCustomer} onChange={e => { setFilterCustomer(e.target.value); setPage(1); }} placeholder="Cliente..." className="input" />
        <input value={filterProduct} onChange={e => { setFilterProduct(e.target.value); setPage(1); }} placeholder="Produto..." className="input" />
        <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }} className="input">
          <option value="">Todos status</option>
          {paymentStatusOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <input type="date" value={filterStart} onChange={e => { setFilterStart(e.target.value); setPage(1); }} className="input" />
        <input type="date" value={filterEnd} onChange={e => { setFilterEnd(e.target.value); setPage(1); }} className="input" />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        {loading ? <div className="p-12 text-center text-primary-400">Carregando...</div> : (
          orders.length === 0 ? <div className="p-12 text-center font-serif text-lg text-primary-500">Nenhum pedido encontrado</div> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-cream-200">
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">#</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Cliente</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden md:table-cell">Data</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Total</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden sm:table-cell">Pagamento</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Status</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {orders.map(o => (
                    <tr key={o.id} className="border-b border-cream-100 hover:bg-cream-50 transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-primary-500">#{o.id}</td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-primary-900">{o.customer_name || '—'}</p>
                        {o.customer_phone && <p className="text-xs text-primary-500">{o.customer_phone}</p>}
                      </td>
                      <td className="px-4 py-3 text-sm text-primary-600 hidden md:table-cell">{fmtDate(o.order_date)}</td>
                      <td className="px-4 py-3 font-semibold text-primary-900 text-sm">{fmt(o.total_value)}</td>
                      <td className="px-4 py-3 text-sm text-primary-600 hidden sm:table-cell">
                        {paymentMethods.find(m => m.value === o.payment_method)?.label || o.payment_method}
                        {o.installments && o.installments > 1 && ` ${o.installments}×`}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColors[o.payment_status]}`}>
                          {paymentStatusOptions.find(s => s.value === o.payment_status)?.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <button onClick={() => openEdit(o)} className="p-1.5 text-primary-500 hover:text-primary-800 hover:bg-cream-100 rounded transition-colors">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button onClick={() => setDeleteId(o.id)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3,6 5,6 21,6"/><path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6m3,0V4a1,1,0,0,1,1-1h4a1,1,0,0,1,1,1v2"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {pages > 1 && (
        <div className="flex justify-center gap-1.5">
          {Array.from({ length: pages }, (_, i) => (
            <button key={i+1} onClick={() => setPage(i+1)}
              className={`w-8 h-8 rounded text-sm ${page === i+1 ? 'bg-primary-900 text-cream-50' : 'bg-white text-primary-700 border border-cream-300 hover:bg-cream-100'}`}
            >{i+1}</button>
          ))}
        </div>
      )}

      {/* Delete confirm */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="font-serif text-xl text-primary-900 mb-2">Confirmar exclusão</h3>
            <p className="text-sm text-primary-600 mb-6">Tem certeza que deseja excluir este pedido?</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteId(null)} className="btn-ghost">Cancelar</button>
              <button onClick={() => handleDelete(deleteId)} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded text-sm font-medium transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}

      {/* Order Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl my-8 shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-cream-200">
              <h2 className="font-serif text-xl text-primary-900">{editOrder ? 'Editar pedido' : 'Novo pedido'}</h2>
              <button onClick={() => setShowModal(false)} className="text-primary-400 hover:text-primary-700">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Customer */}
              <div>
                <label className="label">Cliente <span className="text-red-500">*</span></label>
                <select value={form.customer_id} onChange={e => setForm(f => ({ ...f, customer_id: e.target.value }))} className="input">
                  <option value="">Selecione o cliente...</option>
                  {customers.map(c => <option key={c.id} value={String(c.id)}>{c.name} {c.phone ? `— ${c.phone}` : ''}</option>)}
                </select>
              </div>

              {/* Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label mb-0">Produtos <span className="text-red-500">*</span></label>
                  <button type="button" onClick={addItem} className="text-xs text-primary-600 hover:text-primary-900 flex items-center gap-1">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    Adicionar produto
                  </button>
                </div>
                <div className="space-y-3">
                  {form.items.map((item, i) => {
                    const selectedProduct = products.find(p => String(p.id) === item.product_id);
                    const availColors = selectedProduct ? getProductColorsForOrder(selectedProduct) : [];
                    const hasColors = availColors.length > 0;
                    const availSizes = selectedProduct && item.color
                      ? getSizesForColor(selectedProduct, item.color)
                      : (selectedProduct?.size_colors
                          ?.filter(sc => !sc.color && sc.quantity > 0)
                          .map(sc => ({ size: sc.size, quantity: sc.quantity })) || []);

                    return (
                      <div key={i} className="bg-cream-50 rounded-xl p-3 space-y-2">
                        <div className="flex items-start gap-2">
                          <div className="flex-1 space-y-2">
                            {/* Product select */}
                            <select value={item.product_id} onChange={e => onProductSelect(i, e.target.value)} className="input text-sm">
                              <option value="">Selecione o produto...</option>
                              {products.map(p => <option key={p.id} value={String(p.id)}>{p.name} — {fmt(p.price)}</option>)}
                            </select>

                            {/* Color + Size + Qty + Price */}
                            <div className={`grid gap-2 ${hasColors ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                              {/* Color selector (only if product has colors) */}
                              {hasColors && (
                                <div className="flex items-center gap-1">
                                  {item.color && (
                                    <span className="w-5 h-5 rounded-full border border-cream-300 flex-shrink-0" style={{ backgroundColor: item.color }} />
                                  )}
                                  <select
                                    value={item.color}
                                    onChange={e => onColorSelect(i, e.target.value)}
                                    className="input text-sm flex-1"
                                  >
                                    <option value="">Cor</option>
                                    {availColors.map(c => <option key={c} value={c}>{c}</option>)}
                                  </select>
                                </div>
                              )}

                              {/* Size selector */}
                              <select
                                value={item.size}
                                onChange={e => updateItem(i, 'size', e.target.value)}
                                className="input text-sm"
                              >
                                <option value="">Tamanho</option>
                                {availSizes.map(s => (
                                  <option key={s.size} value={s.size}>{s.size} ({s.quantity} un.)</option>
                                ))}
                              </select>

                              <input
                                type="number" min="1"
                                value={item.quantity}
                                onChange={e => updateItem(i, 'quantity', e.target.value)}
                                className="input text-sm"
                                placeholder="Qtd"
                              />
                              <input
                                type="number" step="0.01"
                                value={item.sold_price}
                                onChange={e => updateItem(i, 'sold_price', e.target.value)}
                                className="input text-sm"
                                placeholder="Preço"
                              />
                            </div>
                          </div>
                          <button type="button" onClick={() => removeItemRow(i)} className="text-red-400 hover:text-red-600 p-1.5 mt-1 flex-shrink-0">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3,6 5,6 21,6"/><path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6"/></svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 bg-primary-50 rounded-lg px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-primary-700">Total dos itens</span>
                  <span className="font-bold text-primary-900">{fmt(computedTotal)}</span>
                </div>
              </div>

              {/* Payment */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Forma de pagamento</label>
                  <select value={form.payment_method} onChange={e => setForm(f => ({ ...f, payment_method: e.target.value }))} className="input">
                    {paymentMethods.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Data do pedido</label>
                  <input type="date" value={form.order_date} onChange={e => setForm(f => ({ ...f, order_date: e.target.value }))} className="input" />
                </div>
              </div>

              {form.payment_method === 'credit' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Parcelas</label>
                    <select value={form.installments} onChange={e => setForm(f => ({ ...f, installments: e.target.value }))} className="input">
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n} value={String(n)}>{n}×</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Juros da maquininha (%)</label>
                    <input type="number" step="0.01" value={form.interest_rate} onChange={e => setForm(f => ({ ...f, interest_rate: e.target.value }))} className="input" placeholder="Ex: 2.99" />
                  </div>
                </div>
              )}

              {form.payment_method === 'credit' && parseInt(form.installments) > 1 && parseFloat(form.interest_rate) > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm">
                  <p className="text-amber-800 font-medium">Total com juros: <span className="font-bold">{fmt(finalTotal)}</span></p>
                  <p className="text-amber-600 text-xs mt-0.5">{parseInt(form.installments)}× de {fmt(finalTotal / parseInt(form.installments))}</p>
                </div>
              )}

              <div>
                <label className="label">Status de pagamento</label>
                <select value={form.payment_status} onChange={e => setForm(f => ({ ...f, payment_status: e.target.value }))} className="input">
                  {paymentStatusOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>

              <div>
                <label className="label">Observações</label>
                <textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="input resize-none" placeholder="Anotações sobre o pedido..." />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-cream-200">
              <button onClick={() => setShowModal(false)} className="btn-ghost">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">
                {saving ? 'Salvando...' : editOrder ? 'Salvar alterações' : 'Criar pedido'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
