// Configuração do Supabase para o site.
// Substitua se um dia mudar o projeto Supabase.
window.SUPABASE_URL = "https://jingfefihssragmwywej.supabase.co";
window.SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImppbmdmZWZpaHNzcmFnbXd5d2VqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM2NTI1OTAsImV4cCI6MjA5OTIyODU5MH0.v1ISjwY-1d2ZxnTaalzid8RGaVy1UY1__hysx0CEx-0";

// Cria cliente global (supabase-js precisa estar carregado via <script> antes deste arquivo).
window.sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
