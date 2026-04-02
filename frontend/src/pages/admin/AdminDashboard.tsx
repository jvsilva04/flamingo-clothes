import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts, getCustomers, getOrders } from '../../api';
import { useAuth } from '../../context/AuthContext';

function fmt(n: number) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

export default function AdminDashboard() {
  const { username } = useAuth();
  const [stats, setStats] = useState({ products: 0, customers: 0, orders: 0, revenue: 0 });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [p, c, o] = await Promise.all([
          getProducts({ limit: '1' }),
          getCustomers({ limit: '1' }),
          getOrders({ limit: '5' }),
        ]);
        const revenue = o.orders.reduce((s: number, ord: any) => ord.payment_status === 'paid' ? s + parseFloat(ord.total_value) : s, 0);
        setStats({ products: p.total, customers: c.total, orders: o.total, revenue });
        setRecentOrders(o.orders);
      } finally { setLoading(false); }
    };
    load();
  }, []);

  const statCards = [
    { label: 'Produtos ativos', value: stats.products, to: '/admin/products', color: 'bg-primary-900', icon: <><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></> },
    { label: 'Clientes', value: stats.customers, to: '/admin/customers', color: 'bg-primary-700', icon: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></> },
    { label: 'Pedidos', value: stats.orders, to: '/admin/orders', color: 'bg-primary-800', icon: <><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14,2 14,8 20,8"/></> },
    { label: 'Receita (pagos)', value: fmt(stats.revenue), to: '/admin/orders', color: 'bg-cream-700', icon: <><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></> },
  ];

  const statusLabels: Record<string, string> = { paid: 'Pago', partial: 'Parcial', unpaid: 'A pagar' };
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
        {statCards.map(({ label, value, to, color, icon }) => (
          <Link key={label} to={to} className="bg-white rounded-2xl shadow-card p-5 hover:shadow-card-hover transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-primary-500 uppercase tracking-wide font-medium">{label}</span>
              <div className={`${color} w-8 h-8 rounded-lg flex items-center justify-center`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">{icon}</svg>
              </div>
            </div>
            <p className="font-serif text-2xl font-bold text-primary-900">{loading ? '...' : value}</p>
          </Link>
        ))}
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
                      {new Date(o.order_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-6 py-3 text-sm font-semibold text-primary-900">{fmt(o.total_value)}</td>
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
