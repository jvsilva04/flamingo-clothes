import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts, getCustomers, getOrders, getMonthlyRevenue } from '../../api';
import { useAuth } from '../../context/AuthContext';

function fmt(n: number | string) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function fmtDate(d: string) {
  if (!d) return '—';
  const date = new Date(d.includes('T') ? d : d + 'T00:00:00');
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
}

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const paymentLabels: Record<string, string> = { cash: 'Dinheiro', debit: 'Débito', credit: 'Crédito', pix: 'PIX' };
const statusLabels: Record<string, string> = { paid: 'Pago', partial: 'Parcial', unpaid: 'Não pago' };
const statusColorMap: Record<string, string> = { paid: '#16a34a', partial: '#d97706', unpaid: '#dc2626' };

function printMonthOrders(year: number, month: number, orders: any[], palette: { hex: string; name: string }[]) {
  const monthName = `${MONTHS[month - 1]} ${year}`;

  const ordersHtml = orders.map(o => {
    const itemsHtml = (o.items || []).map((item: any, i: number) => `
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
    const baseTotal = (o.items || []).reduce((s: number, i: any) => s + i.sold_price * i.quantity, 0);

    return `
      <div style="page-break-inside:avoid;border:1px solid #e5e7eb;border-radius:8px;padding:20px;margin-bottom:28px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">
          <div>
            <div style="font-size:16px;font-weight:700;color:#374151;">Pedido #${o.id}</div>
            <div style="font-size:12px;color:#6b7280;margin-top:2px;">${fmtDate(o.order_date)} — ${o.customer_name || '—'}</div>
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
              <span>Subtotal</span><span>${fmt(baseTotal)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:#d97706;margin-bottom:6px;">
              <span>Juros (${o.interest_rate}%)</span><span>+ ${fmt(Number(o.total_value) - baseTotal)}</span>
            </div>` : ''}
            <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:700;color:#111827;">
              <span>Total</span><span>${fmt(Number(o.total_value))}</span>
            </div>
            ${o.installments && o.installments > 1 ? `<div style="text-align:right;font-size:11px;color:#6b7280;margin-top:3px;">${o.installments}× de ${fmt(Number(o.total_value) / o.installments)}</div>` : ''}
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
  <title>Pedidos — ${monthName}</title>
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
      <p style="color:#6b7280;font-size:12px;margin-top:4px;">Relatório de Pedidos</p>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:700;">${monthName}</div>
    </div>
  </div>

  <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;">
    <span style="font-size:13px;color:#374151;">${orders.length} pedido${orders.length !== 1 ? 's' : ''} no período</span>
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

export default function AdminDashboard() {
  const { username } = useAuth();
  const [stats, setStats] = useState({ products: 0, customers: 0, orders: 0, revenue: 0 });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthlyRevenue, setMonthlyRevenue] = useState<{ year: number; month: number; total: number }[]>([]);
  const [showRevenueModal, setShowRevenueModal] = useState(false);
  const [printingMonth, setPrintingMonth] = useState<string | null>(null);
  const [palette, setPalette] = useState<{ hex: string; name: string }[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        const now = new Date();
        const { getPalette } = await import('../../api');
        const [p, c, o, monthly, pal] = await Promise.all([
          getProducts({ limit: '1' }),
          getCustomers({ limit: '1' }),
          getOrders({ limit: '5' }),
          getMonthlyRevenue(),
          getPalette(),
        ]);
        const currentMonth = monthly.find((m: any) => m.year === now.getFullYear() && m.month === now.getMonth() + 1);
        setStats({ products: p.total, customers: c.total, orders: o.total, revenue: currentMonth?.total || 0 });
        setRecentOrders(o.orders);
        setMonthlyRevenue(monthly);
        setPalette(pal);
      } finally { setLoading(false); }
    };
    load();
  }, []);

  const handlePrintMonth = async (year: number, month: number) => {
    const key = `${year}-${month}`;
    setPrintingMonth(key);
    try {
      const pad = (n: number) => String(n).padStart(2, '0');
      const startDate = `${year}-${pad(month)}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${year}-${pad(month)}-${pad(lastDay)}`;
      const data = await getOrders({ startDate, endDate, limit: '1000' });
      printMonthOrders(year, month, data.orders, palette);
    } finally {
      setPrintingMonth(null);
    }
  };

  const statCards = [
    { label: 'Produtos ativos', value: stats.products, to: '/admin/products', color: 'bg-primary-900', icon: <><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></> },
    { label: 'Clientes', value: stats.customers, to: '/admin/customers', color: 'bg-primary-700', icon: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></> },
    { label: 'Pedidos', value: stats.orders, to: '/admin/orders', color: 'bg-primary-800', icon: <><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14,2 14,8 20,8"/></> },
    { label: 'Receita do mês (pagos)', value: fmt(stats.revenue), to: null, color: 'bg-cream-700', icon: <><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></> },
  ];

  const statusColors: Record<string, string> = { paid: 'bg-green-100 text-green-700', partial: 'bg-yellow-100 text-yellow-700', unpaid: 'bg-red-100 text-red-600' };

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="font-serif text-2xl text-primary-900">Olá, {username}! 👋</h1>
        <p className="text-sm text-primary-500 mt-1">Bem-vindo ao painel da Flamingo Clothes</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, to, color, icon }) => {
          const inner = (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-primary-500 uppercase tracking-wide font-medium">{label}</span>
                <div className={`${color} w-8 h-8 rounded-lg flex items-center justify-center`}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">{icon}</svg>
                </div>
              </div>
              <p className="font-serif text-2xl font-bold text-primary-900">{loading ? '...' : value}</p>
              {!to && (
                <button
                  onClick={e => { e.stopPropagation(); setShowRevenueModal(true); }}
                  className="mt-3 text-xs text-primary-500 hover:text-primary-900 underline underline-offset-2 transition-colors"
                >
                  Histórico
                </button>
              )}
            </>
          );
          return to ? (
            <Link key={label} to={to} className="bg-white rounded-2xl shadow-card p-5 hover:shadow-card-hover transition-shadow">
              {inner}
            </Link>
          ) : (
            <div key={label} className="bg-white rounded-2xl shadow-card p-5">
              {inner}
            </div>
          );
        })}
      </div>

      {/* Recent orders */}
      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-cream-200">
          <h2 className="font-serif text-lg text-primary-900">Últimos pedidos</h2>
          <Link to="/admin/orders" className="text-sm text-primary-600 hover:text-primary-900 transition-colors">Ver todos →</Link>
        </div>
        {loading ? (
          <div className="p-8 text-center text-primary-400">Carregando...</div>
        ) : recentOrders.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-primary-500 font-serif">Nenhum pedido ainda</p>
            <Link to="/admin/orders" className="mt-3 btn-primary inline-flex">Criar primeiro pedido</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-cream-100">
                  <th className="text-left px-6 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">#</th>
                  <th className="text-left px-6 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Cliente</th>
                  <th className="text-left px-6 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold hidden md:table-cell">Data</th>
                  <th className="text-left px-6 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Total</th>
                  <th className="text-left px-6 py-3 text-xs uppercase tracking-wide text-primary-500 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o: any) => (
                  <tr key={o.id} className="border-b border-cream-50 hover:bg-cream-50 transition-colors">
                    <td className="px-6 py-3 text-sm text-primary-500 font-medium">#{o.id}</td>
                    <td className="px-6 py-3 text-sm font-medium text-primary-900">{o.customer_name || '—'}</td>
                    <td className="px-6 py-3 text-sm text-primary-500 hidden md:table-cell">
                      {(() => { const d = new Date(o.order_date.includes('T') ? o.order_date : o.order_date + 'T00:00:00'); return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR'); })()}
                    </td>
                    <td className="px-6 py-3 text-sm font-semibold text-primary-900">{fmt(parseFloat(o.total_value))}</td>
                    <td className="px-6 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColors[o.payment_status]}`}>
                        {statusLabels[o.payment_status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Monthly Revenue Modal */}
      {showRevenueModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-cream-200">
              <h2 className="font-serif text-xl text-primary-900">Histórico de Receitas</h2>
              <button onClick={() => setShowRevenueModal(false)} className="text-primary-400 hover:text-primary-700">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto">
              {monthlyRevenue.length === 0 ? (
                <p className="text-center text-primary-500 font-serif py-4">Nenhuma receita registrada</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-cream-200">
                      <th className="text-left pb-2 text-xs uppercase tracking-wide text-primary-500 font-semibold">Mês</th>
                      <th className="text-right pb-2 text-xs uppercase tracking-wide text-primary-500 font-semibold">Total (pagos)</th>
                      <th className="w-8 pb-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyRevenue.map((m, i) => {
                      const now = new Date();
                      const isCurrent = m.year === now.getFullYear() && m.month === now.getMonth() + 1;
                      const key = `${m.year}-${m.month}`;
                      const isPrinting = printingMonth === key;
                      return (
                        <tr key={i} className={`border-b border-cream-100 last:border-0 ${isCurrent ? 'bg-cream-50' : ''}`}>
                          <td className="py-2.5 text-primary-700 font-medium">
                            {MONTHS[m.month - 1]} {m.year}
                            {isCurrent && <span className="ml-2 text-xs text-primary-400">(atual)</span>}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-primary-900">{fmt(m.total)}</td>
                          <td className="py-2.5 pl-3">
                            <button
                              onClick={() => handlePrintMonth(m.year, m.month)}
                              disabled={isPrinting}
                              title={`Imprimir pedidos de ${MONTHS[m.month - 1]} ${m.year}`}
                              className="p-1 text-primary-400 hover:text-primary-800 transition-colors disabled:opacity-40"
                            >
                              {isPrinting
                                ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="animate-spin"><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeDasharray="60" strokeDashoffset="20"/></svg>
                                : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6,9 6,2 18,2 18,9"/><path d="M6,18H4a2,2,0,0,1-2-2V11a2,2,0,0,1,2-2H20a2,2,0,0,1,2,2v5a2,2,0,0,1-2,2H18"/><rect x="6" y="14" width="12" height="8"/></svg>
                              }
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { to: '/admin/products', label: 'Adicionar produto', desc: 'Cadastre novas peças no catálogo', icon: '👗' },
          { to: '/admin/customers', label: 'Novo cliente', desc: 'Registre um novo cliente', icon: '👤' },
          { to: '/admin/orders', label: 'Registrar pedido', desc: 'Adicione um pedido manualmente', icon: '📋' },
        ].map(({ to, label, desc, icon }) => (
          <Link key={to} to={to} className="bg-white rounded-xl shadow-card p-5 hover:shadow-card-hover transition-all hover:-translate-y-0.5">
            <div className="text-2xl mb-3">{icon}</div>
            <p className="font-medium text-primary-900">{label}</p>
            <p className="text-xs text-primary-500 mt-1">{desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
