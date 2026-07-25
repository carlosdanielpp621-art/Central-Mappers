// ============================================================
//  Horizonte Roleplay — Painel Mappers (frontend)
//  Auth + postagem integrados com Supabase.
// ============================================================

// -------- Toast --------
function showToast(msg, type = 'info') {
  const c = document.getElementById('toastContainer');
  if (!c) return;
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3400);
}

// -------- Sessão --------
const SESSION_KEY = 'hrp_session';

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
  catch { return null; }
}
function setSession(s) { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); }
function clearSession() { localStorage.removeItem(SESSION_KEY); }

function requireAuth() {
  const s = getSession();
  if (!s || !s.id) {
    window.location.href = 'index.html';
  }
}

function logout() {
  clearSession();
  window.location.href = 'index.html';
}

// -------- Sidebar toggle (mobile e desktop) --------
function initSidebar() {
  const body = document.body;
  const toggleBtn = document.getElementById('toggleSidebar');
  const overlay = document.getElementById('overlay');

  const isMobile = () => window.innerWidth <= 900;

  // Mobile sempre inicia com o painel fechado ao mudar de página.
  // Desktop respeita a última escolha salva do usuário.
  if (isMobile()) {
    body.classList.add('nav-collapsed');
  } else {
    const saved = localStorage.getItem('hrp_nav_collapsed');
    if (saved === '1') body.classList.add('nav-collapsed');
    else body.classList.remove('nav-collapsed');
  }

  const syncOverlay = () => {
    if (!overlay) return;
    if (isMobile() && !body.classList.contains('nav-collapsed')) {
      overlay.classList.add('mobile-active');
    } else {
      overlay.classList.remove('mobile-active');
    }
  };

  const toggle = () => {
    body.classList.toggle('nav-collapsed');
    if (!isMobile()) {
      localStorage.setItem('hrp_nav_collapsed',
        body.classList.contains('nav-collapsed') ? '1' : '0');
    }
    syncOverlay();
  };

  toggleBtn && toggleBtn.addEventListener('click', toggle);
  overlay   && overlay.addEventListener('click', () => {
    body.classList.add('nav-collapsed');
    syncOverlay();
  });

  window.addEventListener('resize', () => {
    if (isMobile()) body.classList.add('nav-collapsed');
    syncOverlay();
  });

  syncOverlay();
}

// -------- Login --------
async function doLogin(nick, senha) {
  const sb = window.sb;
  if (!sb) throw new Error('Supabase não inicializado.');
  const { data, error } = await sb.rpc('verify_site_login', { _nick: nick, _senha: senha });
  if (error) throw error;
  if (!data || !data.length) return null;
  return data[0];
}

// -------- Postagem --------
async function enviarPostagem({ descricao, files }) {
  const sb = window.sb;
  const sess = getSession();
  if (!sess) throw new Error('Sessão expirada. Faça login novamente.');

  // 1) upload das imagens em site-mappers
  const imagens = [];
  for (const file of files) {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const path = `postagens/${sess.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const up = await sb.storage.from('site-mappers').upload(path, file, {
      contentType: file.type || 'image/png',
      upsert: false,
    });
    if (up.error) throw up.error;

    // signed URL de longa duração (~10 anos)
    const signed = await sb.storage.from('site-mappers').createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    if (signed.error) throw signed.error;

    imagens.push({ path, url: signed.data.signedUrl, name: file.name });
  }

  // 2) insere a postagem — o bot recebe via Realtime e publica no Discord
  const { data, error } = await sb
    .from('site_postagens')
    .insert({
      user_id: sess.id,
      nick: sess.nick,
      descricao,
      imagens,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}
