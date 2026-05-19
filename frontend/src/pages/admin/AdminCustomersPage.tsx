import React, { useState, useEffect } from 'react';
import { getCustomers, createCustomer, updateCustomer, deleteCustomer, getCustomerOrders, getPalette } from '../../api';
import { Customer, Order } from '../../types';
import { maskPhone } from '../../utils/masks';

function fmt(n: number | string) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function fmtDate(d: string) {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
}

const paymentLabels: Record<string, string> = { cash: 'Dinheiro', debit: 'Débito', credit: 'Crédito', pix: 'PIX' };
const statusLabels: Record<string, string> = { paid: 'Pago', partial: 'Parcial', unpaid: 'Não pago' };
const statusColors: Record<string, string> = { paid: 'bg-green-100 text-green-700', partial: 'bg-yellow-100 text-yellow-700', unpaid: 'bg-red-100 text-red-600' };

function printCustomerHistory(customer: Customer, orders: Order[], palette: { hex: string; name: string }[]) {
  const statusColorMap: Record<string, string> = { paid: '#16a34a', partial: '#d97706', unpaid: '#dc2626' };

  const ordersHtml = orders.map(o => {
    const itemsHtml = (o.items || []).map((item, i) => `
      <tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:7px 6px;">${i + 1}</td>
        <td style="padding:7px 6px;">${item.product_name || '—'}</td>
        <td style="padding:7px 6px;text-align:center;">${item.size || '—'}</td>
        <td style="padding:7px 6px;text-align:center;">${item.color
          ? `<span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:11px;height:11px;border-radius:50%;background:${item.color};border:1px solid #ccc;flex-shrink:0;display:inline-block;"></span>${palette.find(c => c.hex === item.color)?.name || item.color}</span>`
          : '—'}</td>
        <td style="padding:7px 6px;text-align:center;">${item.quantity}</td>
        <td style="padding:7px 6px;text-align:right;">${fmt(item.sold_price)}</td>
        <td style="padding:7px 6px;text-align:right;font-weight:600;">${fmt(item.sold_price * item.quantity)}</td>
      </tr>
    `).join('');

    const hasInterest = o.payment_method === 'credit' && o.installments && o.installments > 1 && o.interest_rate && o.interest_rate > 0;

    return `
      <div style="page-break-inside:avoid;border:1px solid #e5e7eb;border-radius:8px;padding:20px;margin-bottom:28px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">
          <div>
            <div style="font-size:16px;font-weight:700;color:#374151;">Pedido #${o.id}</div>
            <div style="font-size:12px;color:#6b7280;margin-top:2px;">${fmtDate(o.order_date)}</div>
          </div>
          <div style="text-align:right;">
            <div style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;color:white;background:${statusColorMap[o.payment_status] || '#6b7280'};">${statusLabels[o.payment_status] || o.payment_status}</div>
            <div style="font-size:13px;color:#6b7280;margin-top:4px;">${paymentLabels[o.payment_method] || o.payment_method}${o.installments && o.installments > 1 ? ` — ${o.installments}×` : ''}</div>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="border-bottom:2px solid #e5e7eb;">
              <th style="text-align:left;padding:6px;font-size:10px;text-transform:uppercase;color:#6b7280;">#</th>
              <th style="text-align:left;padding:6px;font-size:10px;text-transform:uppercase;color:#6b7280;">Produto</th>
              <th style="text-align:center;padding:6px;font-size:10px;text-transform:uppercase;color:#6b7280;">Tam.</th>
              <th style="text-align:center;padding:6px;font-size:10px;text-transform:uppercase;color:#6b7280;">Cor</th>
              <th style="text-align:center;padding:6px;font-size:10px;text-transform:uppercase;color:#6b7280;">Qtd</th>
              <th style="text-align:right;padding:6px;font-size:10px;text-transform:uppercase;color:#6b7280;">Preço unit.</th>
              <th style="text-align:right;padding:6px;font-size:10px;text-transform:uppercase;color:#6b7280;">Subtotal</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="display:flex;justify-content:flex-end;margin-top:10px;padding-top:10px;border-top:1px solid #e5e7eb;">
          <div style="min-width:200px;">
            ${hasInterest ? `
            <div style="display:flex;justify-content:space-between;font-size:12px;color:#6b7280;margin-bottom:4px;">
              <span>Subtotal</span><span>${fmt((o.items || []).reduce((s, i) => s + i.sold_price * i.quantity, 0))}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:#d97706;margin-bottom:6px;">
              <span>Juros (${o.interest_rate}%)</span><span>+ ${fmt(o.total_value - (o.items || []).reduce((s, i) => s + i.sold_price * i.quantity, 0))}</span>
            </div>` : ''}
            <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:700;color:#111827;">
              <span>Total</span><span>${fmt(o.total_value)}</span>
            </div>
            ${o.installments && o.installments > 1 ? `<div style="text-align:right;font-size:11px;color:#6b7280;margin-top:3px;">${o.installments}× de ${fmt(o.total_value / o.installments)}</div>` : ''}
          </div>
        </div>
        ${o.notes ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid #e5e7eb;font-size:12px;color:#4b5563;"><strong>Obs:</strong> ${o.notes}</div>` : ''}
      </div>
    `;
  }).join('');

  const grandTotal = orders.reduce((s, o) => s + Number(o.total_value), 0);

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8"/>
  <title>Histórico — ${customer.name}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family:Arial,sans-serif; font-size:13px; color:#1a1a1a; padding:32px; max-width:760px; margin:0 auto; }
    @media print { body { padding:16px; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;">
    <div>
      <h1 style="font-size:22px;font-weight:700;color:#be185d;">🦩 Flamingo Clothes</h1>
      <p style="color:#6b7280;font-size:12px;margin-top:4px;">Histórico de Compras</p>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:700;">${customer.name}</div>
      ${customer.phone ? `<div style="font-size:12px;color:#6b7280;margin-top:2px;">${customer.phone}</div>` : ''}
      ${customer.email ? `<div style="font-size:12px;color:#6b7280;">${customer.email}</div>` : ''}
    </div>
  </div>

  <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;">
    <span style="font-size:13px;color:#374151;">${orders.length} pedido${orders.length !== 1 ? 's' : ''} no histórico</span>
    <span style="font-size:15px;font-weight:700;color:#111827;">Total geral: ${fmt(grandTotal)}</span>
  </div>

  ${ordersHtml}

  <div style="text-align:center;color:#9ca3af;font-size:11px;margin-top:8px;">
    Flamingo Clothes — gerado em ${new Date().toLocaleString('pt-BR')}
  </div>
  <script>window.onload = () => { window.print(); }</script>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (win) { win.document.write(html); win.document.close(); }
}

interface FormData { name: string; email: string; phone: string; }
const empty: FormData = { name: '', email: '', phone: '' };

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterEmail, setFilterEmail] = useState('');
  const [filterPhone, setFilterPhone] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<FormData>(empty);
  const [saving, setSaving] = useState(false);

  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [palette, setPalette] = useState<{ hex: string; name: string }[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: '15' };
      if (search) params.name = search;
      if (filterEmail) params.email = filterEmail;
      if (filterPhone) params.phone = filterPhone;
      const data = await getCustomers(params);
      setCustomers(data.customers);
      setTotal(data.total);
      setPages(data.pages);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [page, search, filterEmail, filterPhone]);
  useEffect(() => { getPalette().then(setPalette).catch(() => {}); }, []);

  const openHistory = async (c: Customer) => {
    setHistoryCustomer(c);
    setLoadingOrders(true);
    try {
      const data = await getCustomerOrders(c.id);
      setOrders(data);
    } finally { setLoadingOrders(false); }
  };

  const openCreate = () => { setForm(empty); setEditCustomer(null); setShowModal(true); };
  const openEdit = (c: Customer) => {
    setEditCustomer(c);
    setForm({ name: c.name, email: c.email || '', phone: c.phone || '' });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name) { alert('Nome é obrigatório'); return; }
    setSaving(true);
    try {
      if (editCustomer) await updateCustomer(editCustomer.id, form);
      else await createCustomer(form);
      setShowModal(false);
      load();
    } catch { alert('Erro ao salvar cliente'); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl text-primary-900">Clientes</h1>
          <p className="text-sm text-primary-500 mt-1">{total} cliente{total !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Novo cliente
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-card grid grid-cols-1 md:grid-cols-3 gap-3">
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por nome..." className="input" />
        <input value={filterEmail} onChange={e => { setFilterEmail(e.target.value); setPage(1); }} placeholder="Buscar por email..." className="input" />
        <input value={filterPhone} onChange={e => { setFilterPhone(e.target.value); setPage(1); }} placeholder="Buscar por telefone..." className="input" />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        {loading ? <div className="p-12 text-center text-primary-400">Carregando...</div> : (
          customers.length === 0 ? <div className="p-12 text-center font-serif text-lg text-primary-500">Nenhum cliente encontrado</div> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-cream-200">
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Nome</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden md:table-cell">Email</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden sm:table-cell">Telefone</th>
                    <th className="text-left px-4 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden lg:table-cell">Cadastro</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {customers.map(c => (
                    <tr key={c.id} className="border-b border-cream-100 hover:bg-cream-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary-900 flex items-center justify-center text-cream-50 text-sm font-semibold flex-shrink-0">
                            {c.name[0].toUpperCase()}
                          </div>
                          <span className="font-medium text-sm text-primary-900">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-primary-600 hidden md:table-cell">{c.email || '—'}</td>
                      <td className="px-4 py-3 text-sm text-primary-600 hidden sm:table-cell">{c.phone || '—'}</td>
                      <td className="px-4 py-3 text-sm text-primary-500 hidden lg:table-cell">{c.created_at ? fmtDate(c.created_at) : '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <button onClick={() => openHistory(c)} title="Histórico de pedidos" className="p-1.5 text-primary-400 hover:text-primary-800 hover:bg-cream-100 rounded transition-colors">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                          </button>
                          <button onClick={() => openEdit(c)} className="p-1.5 text-primary-500 hover:text-primary-800 hover:bg-cream-100 rounded transition-colors">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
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

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex justify-center gap-1.5">
          {Array.from({ length: pages }, (_, i) => (
            <button key={i+1} onClick={() => setPage(i+1)}
              className={`w-8 h-8 rounded text-sm ${page === i+1 ? 'bg-primary-900 text-cream-50' : 'bg-white text-primary-700 border border-cream-300 hover:bg-cream-100'}`}
            >{i+1}</button>
          ))}
        </div>
      )}

      {/* Customer Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-cream-200">
              <h2 className="font-serif text-xl text-primary-900">{editCustomer ? 'Editar cliente' : 'Novo cliente'}</h2>
              <button onClick={() => setShowModal(false)} className="text-primary-400 hover:text-primary-700">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="label">Nome <span className="text-red-500">*</span></label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="input" placeholder="Nome completo" />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="input" placeholder="email@exemplo.com" />
              </div>
              <div>
                <label className="label">Telefone</label>
                <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: maskPhone(e.target.value) }))} className="input" placeholder="(47) 99999-9999" />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-cream-200">
              <button onClick={() => setShowModal(false)} className="btn-ghost">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">
                {saving ? 'Salvando...' : editCustomer ? 'Salvar' : 'Criar cliente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Orders History Modal */}
      {historyCustomer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-cream-200">
              <div>
                <h2 className="font-serif text-xl text-primary-900">Pedidos de {historyCustomer.name}</h2>
                <p className="text-sm text-primary-500 mt-0.5">{orders.length} pedido{orders.length !== 1 ? 's' : ''} no total</p>
              </div>
              <div className="flex items-center gap-2">
                {orders.length > 0 && (
                  <button
                    onClick={() => printCustomerHistory(historyCustomer, orders, palette)}
                    title="Imprimir histórico"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-primary-700 border border-cream-400 hover:border-primary-900 hover:text-primary-900 rounded-lg transition-colors"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6,9 6,2 18,2 18,9"/><path d="M6,18H4a2,2,0,0,1-2-2V11a2,2,0,0,1,2-2H20a2,2,0,0,1,2,2v5a2,2,0,0,1-2,2H18"/><rect x="6" y="14" width="12" height="8"/></svg>
                    Imprimir
                  </button>
                )}
                <button onClick={() => setHistoryCustomer(null)} className="text-primary-400 hover:text-primary-700">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-6 space-y-4 flex-1">
              {loadingOrders ? (
                <p className="text-center text-primary-400 py-8">Carregando pedidos...</p>
              ) : orders.length === 0 ? (
                <p className="text-center text-primary-500 py-8 font-serif">Nenhum pedido encontrado</p>
              ) : (
                orders.map(o => (
                  <div key={o.id} className="border border-cream-200 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-sm font-semibold text-primary-900">Pedido #{o.id}</p>
                        <p className="text-xs text-primary-500">{fmtDate(o.order_date)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary-900">{fmt(o.total_value)}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[o.payment_status]}`}>
                          {statusLabels[o.payment_status]}
                        </span>
                      </div>
                    </div>
                    {o.items && o.items.length > 0 && (
                      <div className="space-y-1.5">
                        {o.items.map((item, i) => (
                          <div key={i} className="flex items-center gap-2 text-sm text-primary-700">
                            <span className="text-primary-400">•</span>
                            <span>{item.product_name}</span>
                            {item.size && <span className="text-xs bg-cream-200 px-1.5 py-0.5 rounded">{item.size}</span>}
                            <span className="text-primary-500">×{item.quantity}</span>
                            <span className="ml-auto text-primary-600">{fmt(item.sold_price * item.quantity)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 pt-2 border-t border-cream-200 text-xs text-primary-500">
                      {paymentLabels[o.payment_method] || o.payment_method}
                      {o.installments && o.installments > 1 && ` — ${o.installments}×`}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
