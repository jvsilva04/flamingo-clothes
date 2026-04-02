# 🦩 Flamingo Clothes

Loja virtual completa com painel administrativo para gerenciamento de produtos, clientes e pedidos.

## Stack
- **Frontend:** React + TypeScript + Tailwind CSS (Vite)
- **Backend:** Node.js + Express + TypeScript
- **Banco de Dados:** PostgreSQL
- **Deploy:** Docker + EasyPanel

---

## Deploy no EasyPanel

### 1. Variáveis de ambiente obrigatórias

#### Backend
| Variável | Valor |
|---|---|
| `DATABASE_URL` | `postgres://postgres:SenhaMestre1?@flamingo-clothes_postgres:5432/db-flamingo-clothes?sslmode=disable` |
| `PORT` | `3000` |
| `JWT_SECRET` | Gere uma chave aleatória segura |
| `FRONTEND_URL` | `https://flamingoclothes.com.br` |
| `API_URL` | `https://flamingoclothes.com.br` |
| `WHATSAPP_NUMBER` | `5547XXXXXXXXX` (com DDD e código do país 55) |
| `ADMIN_USERNAME` | `admin` |
| `ADMIN_PASSWORD` | Escolha uma senha segura |
| `NODE_ENV` | `production` |

#### Frontend (build args)
| Variável | Valor |
|---|---|
| `VITE_API_URL` | `/api` |
| `VITE_WHATSAPP_NUMBER` | `5547XXXXXXXXX` |

---

### 2. Criar serviço Backend no EasyPanel

1. No EasyPanel, clique em **+ Serviço → App**
2. Nome: `flamingo-backend`
3. Fonte: **GitHub** ou faça upload da pasta `backend/`
4. Dockerfile: `./Dockerfile`
5. Porta: `3000`
6. Configure as variáveis de ambiente acima
7. **Volume:** Monte `/app/uploads` em um volume persistente para guardar imagens e vídeos
8. **Rede interna:** Conecte ao serviço postgres existente

### 3. Criar serviço Frontend no EasyPanel

1. No EasyPanel, clique em **+ Serviço → App**
2. Nome: `flamingo-frontend`
3. Fonte: pasta `frontend/`
4. Dockerfile: `./Dockerfile`
5. Porta: `80`
6. Build args: `VITE_API_URL=/api` e `VITE_WHATSAPP_NUMBER=5547XXXXXXXXX`
7. **Domínio:** Configure `flamingoclothes.com.br` apontando para este serviço

> O nginx do frontend já está configurado para fazer proxy das rotas `/api/` e `/uploads/` para o serviço `backend` na porta 3000. O nome do host `backend` deve corresponder ao nome do serviço no EasyPanel.

---

### 4. Banco de dados

O banco já está criado. Na primeira inicialização do backend, ele cria automaticamente:
- Todas as tabelas necessárias
- Usuário admin padrão (conforme `ADMIN_USERNAME` e `ADMIN_PASSWORD`)
- 12 produtos de exemplo para popular o catálogo

---

### 5. DNS

Configure no seu provedor de domínio:
```
A flamingoclothes.com.br → IP do seu servidor EasyPanel
A www.flamingoclothes.com.br → IP do seu servidor EasyPanel
```

---

## Desenvolvimento local

### Pré-requisitos
- Node.js 20+
- PostgreSQL rodando (ou Docker)

### Backend
```bash
cd backend
cp .env.example .env
# Edite o .env com suas configurações locais
npm install
npm run dev
```

### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### Com Docker Compose (recomendado para testes locais)
```bash
# Na raiz do projeto
docker-compose up --build
```
Acesse: http://localhost

---

## Acesso ao sistema

| URL | Descrição |
|---|---|
| `flamingoclothes.com.br` | Loja pública |
| `flamingoclothes.com.br/admin` | Painel admin (redireciona para login) |
| `flamingoclothes.com.br/admin/login` | Login do administrador |

**Login padrão:** `admin` / `flamingo123` *(troque imediatamente em produção!)*

---

## Funcionalidades

### Loja Pública
- Catálogo com filtros por categoria, cor, tamanho e preço
- Busca por nome
- Ordenação (destaques, menor preço, maior preço, A-Z)
- Página de detalhes do produto com fotos e vídeos
- Carrinho lateral deslizante com edição de quantidades
- Finalizar pedido via WhatsApp com resumo completo

### Painel Admin (`/admin`)
- **Dashboard** com estatísticas e últimos pedidos
- **Produtos:** CRUD completo, upload de múltiplas fotos e vídeos, controle de estoque por tamanho
- **Clientes:** CRUD completo, histórico de pedidos por cliente
- **Pedidos:** CRUD completo, suporte a parcelamento com juros, status de pagamento

---

## Segurança em produção

1. Troque o `JWT_SECRET` por uma string aleatória longa
2. Troque a senha do admin (`ADMIN_PASSWORD`)
3. Configure HTTPS no EasyPanel (Let's Encrypt automático)
4. Considere configurar backup automático do PostgreSQL e do volume de uploads
