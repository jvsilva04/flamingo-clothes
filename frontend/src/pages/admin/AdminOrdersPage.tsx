import React, { useState, useEffect } from 'react';
import { getOrders, createOrder, updateOrder, deleteOrder, getCustomers, getProducts, createCustomer, getPalette } from '../../api';
import { Order, Customer, Product } from '../../types';
import { maskPhone } from '../../utils/masks';

function fmt(n: number | string) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function fmtDate(d: string) {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
}

function printOrder(o: Order, palette: { hex: string; name: string }[]) {
  const paymentLabels: Record<string, string> = { cash: 'Dinheiro', debit: 'Cartão débito', credit: 'Cartão crédito', pix: 'PIX' };
  const statusLabels: Record<string, string> = { paid: 'Pago', partial: 'Pago parcialmente', unpaid: 'Não pago' };
  const statusColors: Record<string, string> = { paid: '#16a34a', partial: '#d97706', unpaid: '#dc2626' };

  const itemsHtml = (o.items || []).map((item, i) => `
    <tr style="border-bottom:1px solid #e5e7eb;">
      <td style="padding:8px 6px;">${i + 1}</td>
      <td style="padding:8px 6px;">${item.product_name || '—'}</td>
      <td style="padding:8px 6px;text-align:center;">${item.size || '—'}</td>
      <td style="padding:8px 6px;text-align:center;">${item.color ? `<span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:12px;height:12px;border-radius:50%;background:${item.color};border:1px solid #ccc;flex-shrink:0;display:inline-block;"></span>${palette.find(c => c.hex === item.color)?.name || item.color}</span>` : '—'}</td>
      <td style="padding:8px 6px;text-align:center;">${item.quantity}</td>
      <td style="padding:8px 6px;text-align:right;">${fmt(item.sold_price)}</td>
      <td style="padding:8px 6px;text-align:right;font-weight:600;">${fmt(item.sold_price * item.quantity)}</td>
    </tr>
  `).join('');

  const hasInterest = o.payment_method === 'credit' && o.installments && o.installments > 1 && o.interest_rate && o.interest_rate > 0;
  const baseTotal = (o.items || []).reduce((s, i) => s + i.sold_price * i.quantity, 0);

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8"/>
  <title>Pedido #${o.id} — Flamingo Clothes</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: Arial, sans-serif; font-size:13px; color:#1a1a1a; padding:32px; max-width:720px; margin:0 auto; }
    h1 { font-size:22px; font-weight:700; }
    h2 { font-size:13px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:#6b7280; margin-bottom:8px; }
    table { width:100%; border-collapse:collapse; }
    th { text-align:left; padding:8px 6px; font-size:11px; text-transform:uppercase; letter-spacing:0.05em; color:#6b7280; border-bottom:2px solid #e5e7eb; }
    th.right { text-align:right; }
    th.center { text-align:center; }
    .divider { border:none; border-top:1px solid #e5e7eb; margin:20px 0; }
    .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:24px; }
    .label { font-size:11px; color:#6b7280; text-transform:uppercase; letter-spacing:0.05em; }
    .value { font-size:14px; font-weight:600; margin-top:2px; }
    .total-row { display:flex; justify-content:space-between; align-items:center; padding:6px 0; }
    .grand-total { font-size:18px; font-weight:700; }
    @media print {
      body { padding:16px; }
      button { display:none; }
    }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;">
    <div>
      <h1 style="color:#be185d;">🦩 Flamingo Clothes</h1>
      <p style="color:#6b7280;margin-top:4px;font-size:12px;">Nota de Pedido</p>
    </div>
    <div style="text-align:right;">
      <div style="font-size:22px;font-weight:700;color:#374151;">#${o.id}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:2px;">${fmtDate(o.order_date)}</div>
      <div style="margin-top:6px;display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;color:white;background:${statusColors[o.payment_status] || '#6b7280'};">${statusLabels[o.payment_status] || o.payment_status}</div>
    </div>
  </div>

  <hr class="divider"/>

  <div class="grid2" style="margin-bottom:20px;">
    <div>
      <h2>Cliente</h2>
      <div class="value">${o.customer_name || '—'}</div>
      ${o.customer_phone ? `<div style="margin-top:4px;color:#4b5563;">${o.customer_phone}</div>` : ''}
      ${o.customer_email ? `<div style="color:#4b5563;">${o.customer_email}</div>` : ''}
    </div>
    <div>
      <h2>Pagamento</h2>
      <div class="value">${paymentLabels[o.payment_method] || o.payment_method}</div>
      ${o.installments && o.installments > 1 ? `<div style="margin-top:4px;color:#4b5563;">${o.installments}× ${o.interest_rate ? `(${o.interest_rate}% juros)` : 'sem juros'}</div>` : ''}
    </div>
  </div>

  <hr class="divider"/>

  <h2 style="margin-bottom:12px;">Itens do Pedido</h2>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Produto</th>
        <th class="center">Tam.</th>
        <th class="center">Cor</th>
        <th class="center">Qtd</th>
        <th class="right">Preço unit.</th>
        <th class="right">Subtotal</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>

  <hr class="divider"/>

  <div style="max-width:280px;margin-left:auto;">
    ${hasInterest ? `
    <div class="total-row" style="color:#6b7280;">
      <span>Subtotal</span><span>${fmt(baseTotal)}</span>
    </div>
    <div class="total-row" style="color:#d97706;">
      <span>Juros (${o.interest_rate}%)</span><span>+ ${fmt(o.total_value - baseTotal)}</span>
    </div>` : ''}
    <div class="total-row" style="border-top:2px solid #e5e7eb;padding-top:10px;margin-top:4px;">
      <span class="grand-total">Total</span>
      <span class="grand-total">${fmt(o.total_value)}</span>
    </div>
    ${o.installments && o.installments > 1 ? `<div style="text-align:right;color:#6b7280;font-size:12px;margin-top:4px;">${o.installments}× de ${fmt(o.total_value / o.installments)}</div>` : ''}
  </div>

  ${o.notes ? `<hr class="divider"/><h2>Observações</h2><p style="margin-top:6px;color:#4b5563;">${o.notes}</p>` : ''}

  <hr class="divider"/>
  <p style="text-align:center;color:#9ca3af;font-size:11px;">Flamingo Clothes — gerado em ${new Date().toLocaleString('pt-BR')}</p>

  <script>window.onload = () => { window.print(); }</script>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (win) { win.document.write(html); win.document.close(); }
}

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
  const [showWhatsAppImport, setShowWhatsAppImport] = useState(false);
  const [whatsAppText, setWhatsAppText] = useState('');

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
  const [palette, setPalette] = useState<{ hex: string; name: string }[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', email: '', phone: '' });
  const [savingCustomer, setSavingCustomer] = useState(false);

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
  useEffect(() => { getPalette().then(setPalette).catch(() => {}); }, []);

  const parseWhatsAppText = () => {
    if (!whatsAppText.trim()) return;
    const parsed: OrderItemForm[] = [];
    const blocks = whatsAppText.split(/\*\d+\.\s+/);
    for (const block of blocks.slice(1)) {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      const productName = lines[0]?.replace(/\*$/, '').trim();
      let colorLabel = '', size = '', quantity = '1', soldPrice = '';
      for (const line of lines) {
        if (line.startsWith('Cor:')) colorLabel = line.replace('Cor:', '').trim();
        if (line.startsWith('Tamanho:')) size = line.replace('Tamanho:', '').trim();
        if (line.startsWith('Qtd:')) quantity = line.replace('Qtd:', '').trim();
        if (line.startsWith('Preço unit.:')) {
          soldPrice = line.replace('Preço unit.:', '').trim()
            .replace('R$', '').replace(/\u00a0/g, '').replace(/\./g, '').replace(',', '.').trim();
        }
      }
      const product = products.find(p => p.name.toLowerCase() === productName?.toLowerCase());
      const colorHex = colorLabel
        ? (palette.find(c => c.name.toLowerCase() === colorLabel.toLowerCase())?.hex || colorLabel)
        : '';
      parsed.push({
        product_id: product ? String(product.id) : '',
        product_name: productName || '',
        size,
        color: colorHex,
        quantity,
        sold_price: soldPrice || (product ? String(product.price) : ''),
      });
    }
    if (parsed.length === 0) { alert('Nenhum item encontrado. Verifique o texto colado.'); return; }
    setForm(f => ({ ...f, items: parsed }));
    setShowWhatsAppImport(false);
    setWhatsAppText('');
  };

  const loadSelectData = async () => {
    const [c, p] = await Promise.all([
      getCustomers({ limit: '200' }),
      getProducts({ limit: '200' }),
    ]);
    setCustomers(c.customers);
    setProducts(p.products);
    return { customers: c.customers, products: p.products as Product[] };
  };

  const handleSaveNewCustomer = async () => {
    if (!newCustomer.name.trim()) { alert('Informe o nome do cliente'); return; }
    setSavingCustomer(true);
    try {
      const saved = await createCustomer(newCustomer);
      setCustomers(prev => [...prev, saved]);
      setForm(f => ({ ...f, customer_id: String(saved.id) }));
      setNewCustomer({ name: '', email: '', phone: '' });
      setShowNewCustomer(false);
    } catch {
      alert('Erro ao cadastrar cliente');
    } finally {
      setSavingCustomer(false);
    }
  };

  const openCreate = () => {
    loadSelectData();
    setForm(emptyForm);
    setEditOrder(null);
    setShowWhatsAppImport(false);
    setWhatsAppText('');
    setShowNewCustomer(false);
    setNewCustomer({ name: '', email: '', phone: '' });
    setShowModal(true);
  };

  const openEdit = (o: Order) => {
    loadSelectData();
    setShowWhatsAppImport(false);
    setWhatsAppText('');
    setShowNewCustomer(false);
    setNewCustomer({ name: '', email: '', phone: '' });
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
      .filter(sc => sc.color.toLowerCase() === color.toLowerCase() && sc.quantity > 0)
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
                          <button onClick={() => printOrder(o, palette)} title="Imprimir" className="p-1.5 text-primary-500 hover:text-primary-800 hover:bg-cream-100 rounded transition-colors">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6,9 6,2 18,2 18,9"/><path d="M6,18H4a2,2,0,0,1-2-2V11a2,2,0,0,1,2-2H20a2,2,0,0,1,2,2v5a2,2,0,0,1-2,2H18"/><rect x="6" y="14" width="12" height="8"/></svg>
                          </button>
                          <button onClick={() => openEdit(o)} title="Editar" className="p-1.5 text-primary-500 hover:text-primary-800 hover:bg-cream-100 rounded transition-colors">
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
              {/* WhatsApp import */}
              {!editOrder && (
                <div>
                  <button
                    type="button"
                    onClick={() => { setShowWhatsAppImport(v => !v); setWhatsAppText(''); }}
                    className="flex items-center gap-2 text-sm text-green-700 border border-green-300 bg-green-50 hover:bg-green-100 px-3 py-2 rounded-lg transition-colors w-full"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    {showWhatsAppImport ? 'Cancelar importação' : 'Importar pedido do WhatsApp'}
                  </button>
                  {showWhatsAppImport && (
                    <div className="mt-2 space-y-2">
                      <textarea
                        value={whatsAppText}
                        onChange={e => setWhatsAppText(e.target.value)}
                        rows={6}
                        placeholder="Cole aqui a mensagem do pedido recebida no WhatsApp..."
                        className="input resize-none text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={parseWhatsAppText}
                        className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg text-sm font-medium transition-colors"
                      >
                        Processar e preencher itens
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Customer */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label mb-0">Cliente <span className="text-red-500">*</span></label>
                  <button
                    type="button"
                    onClick={() => { setShowNewCustomer(v => !v); setNewCustomer({ name: '', email: '', phone: '' }); }}
                    className="text-xs text-primary-600 hover:text-primary-900 flex items-center gap-1"
                  >
                    {showNewCustomer ? (
                      <><span className="text-lg leading-none">×</span> Cancelar</>
                    ) : (
                      <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Novo cliente</>
                    )}
                  </button>
                </div>

                {showNewCustomer ? (
                  <div className="bg-cream-50 border border-cream-300 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-primary-600 uppercase tracking-wide">Cadastrar novo cliente</p>
                    <input
                      value={newCustomer.name}
                      onChange={e => setNewCustomer(c => ({ ...c, name: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && handleSaveNewCustomer()}
                      placeholder="Nome *"
                      className="input"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        value={newCustomer.phone}
                        onChange={e => setNewCustomer(c => ({ ...c, phone: maskPhone(e.target.value) }))}
                        placeholder="(47) 99999-9999"
                        className="input"
                      />
                      <input
                        value={newCustomer.email}
                        onChange={e => setNewCustomer(c => ({ ...c, email: e.target.value }))}
                        placeholder="E-mail"
                        className="input"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveNewCustomer}
                      disabled={savingCustomer}
                      className="w-full btn-primary py-2 text-sm"
                    >
                      {savingCustomer ? 'Salvando...' : 'Salvar e selecionar cliente'}
                    </button>
                  </div>
                ) : (
                  <select value={form.customer_id} onChange={e => setForm(f => ({ ...f, customer_id: e.target.value }))} className="input">
                    <option value="">Selecione o cliente...</option>
                    {customers.map(c => <option key={c.id} value={String(c.id)}>{c.name} {c.phone ? `— ${c.phone}` : ''}</option>)}
                  </select>
                )}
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
                                    {availColors.map(c => <option key={c} value={c}>{palette.find(p => p.hex.toLowerCase() === c.toLowerCase())?.name || c}</option>)}
                                  </select>
                                </div>
                              )}

                              {/* Size selector */}
                              <select
                                value={item.size}
                                onChange={e => updateItem(i, 'size', e.target.value)}
                                className="input text-sm"
                                disabled={hasColors && !item.color}
                              >
                                <option value="">{hasColors && !item.color ? 'Selecione a cor' : 'Tamanho'}</option>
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
