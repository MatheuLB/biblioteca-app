# Biblioteca Pessoal — Fichas de Leitura

App web para registrar suas fichas de leitura (capa, título, autor, editora, avaliação, temas, frase favorita, personagens, críticas etc.), com exportação em PDF. Pensado para rodar localmente no seu Raspberry Pi, com banco de dados próprio (SQLite) e proteção por senha.

## Stack

- Node.js + Express
- SQLite (`better-sqlite3`) — um único arquivo de banco, sem servidor externo
- Sessões protegidas por senha única (bcrypt + cookies httpOnly)
- Upload de capa (`multer`)
- Geração de PDF (`pdfkit`)
- Tema visual de biblioteca (EJS + CSS)

## Instalação (no Raspberry Pi)

1. Instale o Node.js (LTS) no Pi, se ainda não tiver:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

2. Copie a pasta `biblioteca-app` para o Pi (via `scp`, `git clone` ou pendrive).

3. Instale as dependências:
   ```bash
   cd biblioteca-app
   npm install
   ```

4. Configure o ambiente:
   ```bash
   cp .env.example .env
   ```
   Edite `.env` e defina um `SESSION_SECRET` aleatório longo (ex: gere com `openssl rand -hex 32`).

5. Defina a senha de acesso ao site:
   ```bash
   npm run set-password
   ```
   Essa senha é guardada com hash (bcrypt) no próprio banco — nunca em texto puro.

6. Inicie o servidor:
   ```bash
   npm start
   ```
   O site sobe em `http://localhost:3000` (ou na porta definida em `.env`).

## Rodar sempre ligado (systemd)

Crie `/etc/systemd/system/biblioteca.service`:

```ini
[Unit]
Description=Biblioteca Pessoal
After=network.target

[Service]
Type=simple
User=pi
WorkingDirectory=/home/pi/biblioteca-app
ExecStart=/usr/bin/node server.js
Restart=on-failure
EnvironmentFile=/home/pi/biblioteca-app/.env

[Install]
WantedBy=multi-user.target
```

Ative:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now biblioteca.service
sudo systemctl status biblioteca.service
```

## Acesso de fora de casa (recomendado: Cloudflare Tunnel)

Você pediu acesso externo. **Não recomendo abrir porta no roteador (port-forward)** — isso expõe o Raspberry Pi direto à internet e é o vetor mais comum de invasão de dispositivos domésticos. A alternativa segura é um túnel de saída, que não abre nenhuma porta de entrada:

1. Instale o `cloudflared` no Pi:
   ```bash
   curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb
   sudo dpkg -i cloudflared.deb
   ```
2. Autentique com uma conta Cloudflare gratuita:
   ```bash
   cloudflared tunnel login
   ```
3. Crie o túnel e aponte para o app local:
   ```bash
   cloudflared tunnel create biblioteca
   cloudflared tunnel route dns biblioteca biblioteca.seudominio.com
   ```
4. Configure `~/.cloudflared/config.yml`:
   ```yaml
   tunnel: biblioteca
   credentials-file: /home/pi/.cloudflared/<ID-DO-TUNEL>.json
   ingress:
     - hostname: biblioteca.seudominio.com
       service: http://localhost:3000
     - service: http_status:404
   ```
5. Rode como serviço:
   ```bash
   sudo cloudflared service install
   sudo systemctl enable --now cloudflared
   ```

Com isso você acessa `https://biblioteca.seudominio.com` de qualquer lugar, com HTTPS automático, sem expor o IP do seu roteador nem abrir portas. Se preferir não usar domínio próprio, o Cloudflare também oferece um "Quick Tunnel" temporário (`cloudflared tunnel --url http://localhost:3000`) para testes.

Antes de expor externamente, ative o cookie seguro no `.env`:
```
COOKIE_SECURE=true
```

## Segurança aplicada

- Senha armazenada com hash bcrypt (custo 12), nunca em texto puro
- Cookies de sessão `httpOnly` (não acessíveis via JavaScript) e `sameSite=lax`
- Cabeçalhos de segurança via `helmet` (CSP, etc.)
- Validação de extensão e tamanho máximo (8MB) no upload de capas
- Banco de dados local, sem exposição de portas além da aplicação web

## Backup

O banco fica em `data/library.db` e as capas em `uploads/covers/`. Para backup, basta copiar essas duas pastas periodicamente (ex: para um pendrive ou outro dispositivo na rede).
