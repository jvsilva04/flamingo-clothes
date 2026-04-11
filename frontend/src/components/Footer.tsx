import React from 'react';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="bg-primary-900 text-cream-200 pt-14 pb-6 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div>
            <Logo light size="sm" />
            <p className="mt-4 text-sm text-cream-400 leading-relaxed">
              Moda feminina com elegância, atitude e estilo para todas as ocasiões.
            </p>
            <div className="flex gap-4 mt-5">
              {[
                { label: 'Instagram', href: '#', icon: <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z"/>, extra: <><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/></> },
                { label: 'WhatsApp', href: `https://wa.me/${import.meta.env.VITE_WHATSAPP_NUMBER || '5547992880120'}`, icon: <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>, fill: true },
                { label: 'Pinterest', href: '#', icon: <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 00-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0020 4.77 5.07 5.07 0 0019.91 1S18.73.65 16 2.48a13.38 13.38 0 00-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 005 4.77a5.44 5.44 0 00-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 009 18.13V22"/> },
              ].map(({ label, href, icon, extra, fill }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="text-cream-400 hover:text-cream-100 transition-colors"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="2">
                    {icon}{extra}
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Institucional */}
          <div>
            <h4 className="text-xs uppercase tracking-widest text-cream-500 font-semibold mb-5">Institucional</h4>
            <ul className="space-y-2.5">
              {['Sobre nós', 'Contato', 'Política de Privacidade', 'Trocas e Devoluções', 'Perguntas frequentes'].map(item => (
                <li key={item}><a href="#" className="text-sm text-cream-300 hover:text-cream-50 transition-colors">{item}</a></li>
              ))}
            </ul>
          </div>

          {/* Ajuda */}
          <div>
            <h4 className="text-xs uppercase tracking-widest text-cream-500 font-semibold mb-5">Ajuda</h4>
            <ul className="space-y-2.5">
              {['Minha conta', 'Rastrear pedido', 'Formas de pagamento', 'Prazo de entrega', 'Guia de medidas'].map(item => (
                <li key={item}><a href="#" className="text-sm text-cream-300 hover:text-cream-50 transition-colors">{item}</a></li>
              ))}
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h4 className="text-xs uppercase tracking-widest text-cream-500 font-semibold mb-5">Newsletter</h4>
            <p className="text-sm text-cream-400 mb-4">Assine nossa newsletter e receba novidades e ofertas exclusivas.</p>
            <form className="flex gap-2" onSubmit={e => e.preventDefault()}>
              <input
                type="email"
                placeholder="Seu melhor e-mail"
                className="flex-1 bg-white/10 text-cream-50 placeholder-cream-500 border border-cream-600/40 rounded px-3 py-2 text-sm focus:outline-none focus:border-cream-400 min-w-0"
              />
              <button type="submit" className="bg-cream-700 hover:bg-cream-600 text-white px-3 py-2 rounded transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12,5 19,12 12,19"/>
                </svg>
              </button>
            </form>
            <label className="flex items-center gap-2 mt-3 cursor-pointer">
              <input type="checkbox" className="rounded" />
              <span className="text-xs text-cream-500">Li e aceito a Política de Privacidade</span>
            </label>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-primary-700 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-cream-500">© 2024 Flamingo clothes. Todos os direitos reservados.</p>
          {/* Payment icons */}
          <div className="flex items-center gap-3">
            {['VISA', 'MC', 'ELO', 'HIPER', 'PIX', 'APPLE'].map(p => (
              <span key={p} className="text-xs bg-white/10 text-cream-400 px-2 py-1 rounded font-medium">{p}</span>
            ))}
          </div>
          <p className="text-xs text-cream-500">Desenvolvido para sua loja online</p>
        </div>
      </div>
    </footer>
  );
}
