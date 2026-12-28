const c = window.MOSTECHNO_CONFIG || {};
const configured = c.SUPABASE_URL?.startsWith("https://") && c.SUPABASE_ANON_KEY && !c.SUPABASE_ANON_KEY.startsWith("PASTE_");
const db = configured && window.supabase ? window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY, { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: "implicit" } }) : null;
const $ = id => document.getElementById(id);
const loginPanel = $("loginPanel"), dashboard = $("dashboard"), recoveryPanel = $("recoveryPanel");
const FREE_BUCKET = "software-files", PAID_BUCKET = "paid-software";
let editing = null, recoveryMode = false, lastIssuedCode = "";
function msg(id, text) { const el = $(id); if (el) el.textContent = text; }
function safeName(name) { return name.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").slice(-100) || "file"; }
function publicUrl(path) { return db.storage.from(FREE_BUCKET).getPublicUrl(path).data.publicUrl; }
function showDashboard() { recoveryMode = false; recoveryPanel.classList.add("hidden"); loginPanel.classList.add("hidden"); dashboard.classList.remove("hidden"); loadList(); }
function showLogin() { recoveryMode = false; dashboard.classList.add("hidden"); recoveryPanel.classList.add("hidden"); loginPanel.classList.remove("hidden"); }
function showRecovery() { recoveryMode = true; dashboard.classList.add("hidden"); loginPanel.classList.add("hidden"); recoveryPanel.classList.remove("hidden"); msg("recoveryStatus", ""); window.scrollTo({ top: 0, behavior: "smooth" }); }
if (!db) { $("setupWarning").classList.remove("hidden"); loginPanel.classList.add("hidden"); dashboard.classList.add("hidden"); recoveryPanel.classList.add("hidden"); }
if (db) {
  db.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") { showRecovery(); return; }
    if (recoveryMode) return;
    if (["SIGNED_IN", "INITIAL_SESSION", "TOKEN_REFRESHED"].includes(event) && session) showDashboard();
    if (event === "SIGNED_OUT") showLogin();
  });
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  if (params.get("type") === "recovery") showRecovery();
}
$("recoveryForm").addEventListener("submit", async e => {
  e.preventDefault(); if (!db) return;
  const password = $("newPassword").value, confirm = $("confirmPassword").value, btn = $("recoveryBtn");
  if (password.length < 8) return msg("recoveryStatus", "كلمة المرور يجب ألا تقل عن 8 أحرف.");
  if (password !== confirm) return msg("recoveryStatus", "كلمتا المرور غير متطابقتين.");
  btn.disabled = true; msg("recoveryStatus", "جارٍ تحديث كلمة المرور...");
  try {
    const { data, error } = await db.auth.getSession(); if (error) throw error;
    if (!data.session) throw new Error("جلسة الاستعادة غير موجودة أو انتهت صلاحيتها. اطلب رابط استعادة جديداً.");
    const { error: updateError } = await db.auth.updateUser({ password }); if (updateError) throw updateError;
    $("newPassword").value = ""; $("confirmPassword").value = ""; await db.auth.signOut(); showLogin(); msg("loginStatus", "تم تحديث كلمة المرور. سجل الدخول باستخدام كلمة المرور الجديدة.");
  } catch (error) { msg("recoveryStatus", "تعذر تغيير كلمة المرور: " + (error.message || "حدث خطأ.")); }
  finally { btn.disabled = false; }
});
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault(); if (!db) return; msg("loginStatus", "جارٍ التحقق...");
  const { error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
  if (error) return msg("loginStatus", "تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.");
  $("password").value = ""; showDashboard();
});
$("logoutBtn").addEventListener("click", async () => { if (!db) return; await db.auth.signOut(); showLogin(); });
$("isPaid").addEventListener("change", () => { $("priceSdg").required = $("isPaid").checked; $("priceField").classList.toggle("hidden", !$("isPaid").checked); });
$("resetBtn").addEventListener("click", resetForm);
$("copyCodeBtn").addEventListener("click", async () => { if (!lastIssuedCode) return; try { await navigator.clipboard.writeText(lastIssuedCode); msg("codeStatus", "تم نسخ الكود."); } catch { msg("codeStatus", "تعذر النسخ التلقائي. حدد الكود وانسخه يدوياً."); } });
$("closeCodeBtn").addEventListener("click", () => { lastIssuedCode = ""; $("issuedCodePanel").classList.add("hidden"); $("issuedCode").textContent = ""; });
function resetForm() {
  editing = null; $("programForm").reset(); $("programId").value = ""; $("oldPath").value = ""; $("oldBucket").value = FREE_BUCKET;
  $("formTitle").textContent = "إضافة برنامج جديد"; $("softwareFile").required = true; $("priceSdg").required = false; $("priceField").classList.add("hidden"); msg("formStatus", "");
}
$("programForm").addEventListener("submit", async e => {
  e.preventDefault(); if (!db) return;
  const btn = $("saveBtn"); btn.disabled = true; msg("formStatus", "جارٍ حفظ البيانات ورفع الملف...");
  let uploadedPath = null, targetBucket = $("isPaid").checked ? PAID_BUCKET : FREE_BUCKET;
  try {
    const title = $("title").value.trim(), id = $("programId").value || crypto.randomUUID();
    let filePath = $("oldPath").value || null, imageUrl = editing?.image_url || null;
    const oldBucket = $("oldBucket").value || FREE_BUCKET, file = $("softwareFile").files[0], image = $("imageFile").files[0];
    if ($("isPaid").checked && (!$("priceSdg").value || Number($("priceSdg").value) <= 0)) throw new Error("أدخل سعراً صحيحاً للبرنامج المدفوع.");
    if (file) {
      const path = `${id}/${Date.now()}-${safeName(file.name)}`;
      const { error } = await db.storage.from(targetBucket).upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" });
      if (error) throw error; filePath = path; uploadedPath = path;
    } else if (editing && oldBucket !== targetBucket) {
      throw new Error("عند تغيير البرنامج من مجاني إلى مدفوع أو العكس، ارفع ملف البرنامج من جديد لنقله إلى المخزن الصحيح.");
    }
    if (!filePath) throw new Error("اختر ملف البرنامج أولاً.");
    if (image) {
      const path = `${id}/cover-${Date.now()}-${safeName(image.name)}`;
      const { error } = await db.storage.from(FREE_BUCKET).upload(path, image, { upsert: false, contentType: image.type || "image/jpeg" });
      if (error) throw error; imageUrl = publicUrl(path);
    }
    const row = { id, title, category: $("category").value, version: $("version").value.trim(), platform: $("platform").value.trim(), file_size: $("fileSize").value.trim(), description: $("description").value.trim(), file_path: filePath, download_url: targetBucket === PAID_BUCKET ? null : publicUrl(filePath), image_url: imageUrl, status: $("status").value, is_paid: $("isPaid").checked, price_sdg: $("isPaid").checked ? Number($("priceSdg").value) : null, storage_bucket: targetBucket };
    const { error } = await db.from("programs").upsert(row); if (error) throw error;
    const oldPath = $("oldPath").value;
    if (oldPath && (oldPath !== filePath || oldBucket !== targetBucket)) await db.storage.from(oldBucket).remove([oldPath]);
    msg("formStatus", "تم حفظ البرنامج بنجاح."); resetForm(); await loadList();
  } catch (error) {
    if (uploadedPath) await db.storage.from(targetBucket).remove([uploadedPath]);
    msg("formStatus", "لم يتم الحفظ: " + (error.message || "حدث خطأ."));
  } finally { btn.disabled = false; }
});
async function loadList() {
  if (!db) return; const box = $("programList"); box.textContent = "جاري التحميل...";
  const { data, error } = await db.from("programs").select("*").order("created_at", { ascending: false });
  if (error) { box.textContent = "تعذر جلب البرامج: " + error.message; return; }
  if (!data?.length) { box.textContent = "لا توجد برامج مضافة بعد."; return; }
  box.innerHTML = data.map(p => `<div class="program-row"><div><b>${escapeHtml(p.title)}</b><small>${escapeHtml(p.category)} · ${escapeHtml(p.version || "بدون إصدار")} · ${p.status === "published" ? "منشور" : "مسودة"} · ${p.is_paid ? `مدفوع - ${escapeHtml(p.price_sdg)} جنيه` : "مجاني"} · المخزن: ${escapeHtml(p.storage_bucket || FREE_BUCKET)}</small></div><div class="admin-actions"><button class="admin-btn secondary" data-edit="${escapeHtml(p.id)}">تعديل</button>${p.is_paid && p.status === "published" ? `<button class="admin-btn gold" data-code="${escapeHtml(p.id)}">إنشاء كود شراء</button>` : ""}<button class="admin-btn danger" data-delete="${escapeHtml(p.id)}">حذف</button></div></div>`).join("");
  box.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => { const p = data.find(x => x.id === b.dataset.edit); if (p) editProgram(p); }));
  box.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => { const p = data.find(x => x.id === b.dataset.delete); if (p) deleteProgram(p); }));
  box.querySelectorAll("[data-code]").forEach(b => b.addEventListener("click", () => { const p = data.find(x => x.id === b.dataset.code); if (p) issueCode(p, b); }));
}
function escapeHtml(s = "") { return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]); }
function randomCode() { const bytes = crypto.getRandomValues(new Uint8Array(12)); return "MOST-" + Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("").toUpperCase(); }
async function sha256(value) { const bytes = new TextEncoder().encode(value.trim().toUpperCase()); const hash = await crypto.subtle.digest("SHA-256", bytes); return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join(""); }
async function issueCode(program, button) {
  if (!confirm(`إنشاء كود لمرة واحدة للبرنامج: ${program.title}؟`)) return;
  button.disabled = true;
  try {
    const rawCode = randomCode(), codeHash = await sha256(rawCode);
    const { error } = await db.from("download_codes").insert({ program_id: program.id, code_hash: codeHash, expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() });
    if (error) throw error;
    lastIssuedCode = rawCode; $("issuedCode").textContent = rawCode; msg("codeStatus", "الكود جاهز. انسخه وأرسله للمشتري الآن؛ لن يمكن استرجاع النص بعد إغلاق هذه اللوحة."); $("issuedCodePanel").classList.remove("hidden"); $("issuedCodePanel").scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (error) { alert("تعذر إنشاء الكود: " + (error.message || "خطأ غير معروف")); }
  finally { button.disabled = false; }
}
function editProgram(p) {
  editing = p; $("programId").value = p.id; $("oldPath").value = p.file_path; $("oldBucket").value = p.storage_bucket || FREE_BUCKET;
  $("title").value = p.title; $("category").value = p.category; $("version").value = p.version || ""; $("platform").value = p.platform || ""; $("fileSize").value = p.file_size || ""; $("description").value = p.description || ""; $("status").value = p.status;
  $("isPaid").checked = !!p.is_paid; $("priceSdg").value = p.price_sdg ?? ""; $("priceSdg").required = !!p.is_paid; $("priceField").classList.toggle("hidden", !p.is_paid);
  $("softwareFile").required = false; $("formTitle").textContent = "تعديل: " + p.title;
  msg("formStatus", "اترك ملف البرنامج فارغاً للاحتفاظ بالملف الحالي. إذا غيّرت نوع البرنامج، ارفع الملف من جديد."); window.scrollTo({ top: 0, behavior: "smooth" });
}
async function deleteProgram(p) {
  if (!confirm(`هل تريد حذف "${p.title}"؟`)) return;
  const { error } = await db.from("programs").delete().eq("id", p.id);
  if (error) { alert("تعذر حذف البرنامج: " + error.message); return; }
  await db.storage.from(p.storage_bucket || FREE_BUCKET).remove([p.file_path]);
  if (p.image_url) { const marker = `/object/public/${FREE_BUCKET}/`, i = p.image_url.indexOf(marker); if (i >= 0) await db.storage.from(FREE_BUCKET).remove([decodeURIComponent(p.image_url.slice(i + marker.length))]); }
  await loadList();
}
async function refreshSession() {
  if (!db) return; const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  if (params.get("type") === "recovery") { showRecovery(); return; }
  const { data, error } = await db.auth.getSession(); if (error) { msg("loginStatus", "تعذر التحقق من الجلسة."); return; }
  if (data.session) showDashboard(); else if (!recoveryMode) showLogin();
}
refreshSession();
