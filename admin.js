
const c = window.MOSTECHNO_CONFIG || {};

const configured =
  c.SUPABASE_URL?.startsWith("https://") &&
  c.SUPABASE_ANON_KEY &&
  !c.SUPABASE_ANON_KEY.startsWith("PASTE_");

const db = configured && window.supabase
  ? window.supabase.createClient(
      c.SUPABASE_URL,
      c.SUPABASE_ANON_KEY,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: "implicit"
        }
      }
    )
  : null;

const $ = id => document.getElementById(id);

const loginPanel = $("loginPanel");
const dashboard = $("dashboard");
const recoveryPanel = $("recoveryPanel");

const bucket = "software-files";

let editing = null;
let recoveryMode = false;

function msg(id, text) {
  const el = $(id);
  if (el) el.textContent = text;
}

function safeName(name) {
  return name.normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-100) || "file";
}

function publicUrl(path) {
  return db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/* إظهار لوحة الإدارة */
function showDashboard() {
  recoveryMode = false;

  recoveryPanel.classList.add("hidden");
  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");

  loadList();
}

/* إظهار تسجيل الدخول */
function showLogin() {
  recoveryMode = false;

  dashboard.classList.add("hidden");
  recoveryPanel.classList.add("hidden");
  loginPanel.classList.remove("hidden");
}

/* إظهار تغيير كلمة المرور */
function showRecovery() {
  recoveryMode = true;

  dashboard.classList.add("hidden");
  loginPanel.classList.add("hidden");
  recoveryPanel.classList.remove("hidden");

  msg("recoveryStatus", "");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

/* فحص إعدادات Supabase */
if (!db) {
  $("setupWarning").classList.remove("hidden");
  loginPanel.classList.add("hidden");
  dashboard.classList.add("hidden");
  recoveryPanel.classList.add("hidden");
}

/* مراقبة جلسة المستخدم */
if (db) {
  db.auth.onAuthStateChange((event, session) => {

    if (event === "PASSWORD_RECOVERY") {
      showRecovery();
      return;
    }

    if (recoveryMode) return;

    if (
      event === "SIGNED_IN" ||
      event === "INITIAL_SESSION" ||
      event === "TOKEN_REFRESHED"
    ) {
      if (session) {
        showDashboard();
      }
    }

    if (event === "SIGNED_OUT") {
      showLogin();
    }
  });

  /* فحص رابط الاستعادة */
  const hash = window.location.hash;
  const params = new URLSearchParams(hash.replace(/^#/, ""));

  if (params.get("type") === "recovery") {
    showRecovery();
  }
}

/* حفظ كلمة المرور الجديدة */
$("recoveryForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!db) return;

  const password = $("newPassword").value;
  const confirm = $("confirmPassword").value;

  if (password.length < 8) {
    msg("recoveryStatus", "كلمة المرور يجب ألا تقل عن 8 أحرف.");
    return;
  }

  if (password !== confirm) {
    msg("recoveryStatus", "كلمتا المرور غير متطابقتين.");
    return;
  }

  const btn = $("recoveryBtn");

  btn.disabled = true;
  msg("recoveryStatus", "جارٍ تحديث كلمة المرور...");

  try {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    if (!data.session) {
      throw new Error(
        "جلسة الاستعادة غير موجودة أو انتهت صلاحيتها. اطلب رابط استعادة جديداً."
      );
    }

    const { error: updateError } = await db.auth.updateUser({
      password: password
    });

    if (updateError) throw updateError;

    $("newPassword").value = "";
    $("confirmPassword").value = "";

    msg(
      "recoveryStatus",
      "تم تغيير كلمة المرور بنجاح. جارٍ تسجيل الخروج..."
    );

    await db.auth.signOut();

    showLogin();

    msg(
      "loginStatus",
      "تم تحديث كلمة المرور. سجل الدخول باستخدام كلمة المرور الجديدة."
    );

  } catch (error) {
    msg(
      "recoveryStatus",
      "تعذر تغيير كلمة المرور: " + (error.message || "حدث خطأ.")
    );
  } finally {
    btn.disabled = false;
  }
});

/* تسجيل الدخول */
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!db) return;

  msg("loginStatus", "جارٍ التحقق...");

  const { error } = await db.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });

  if (error) {
    msg(
      "loginStatus",
      "تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور."
    );
    return;
  }

  $("password").value = "";

  showDashboard();
});

/* تسجيل الخروج */
$("logoutBtn").addEventListener("click", async () => {
  if (!db) return;

  await db.auth.signOut();
  showLogin();
});

/* تفريغ نموذج البرنامج */
$("resetBtn").addEventListener("click", resetForm);

function resetForm() {
  editing = null;

  $("programForm").reset();
  $("programId").value = "";
  $("oldPath").value = "";

  $("formTitle").textContent = "إضافة برنامج جديد";
  $("softwareFile").required = true;

  msg("formStatus", "");
}

/* إضافة وتعديل البرامج */
$("programForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!db) return;

  const btn = $("saveBtn");

  btn.disabled = true;
  msg("formStatus", "جارٍ حفظ البيانات ورفع الملف...");

  try {
    const title = $("title").value.trim();
    const id = $("programId").value || crypto.randomUUID();

    let filePath = $("oldPath").value || null;
    let imageUrl = editing?.image_url || null;

    const file = $("softwareFile").files[0];
    const image = $("imageFile").files[0];

    if (file) {
      const path =
        `${id}/${Date.now()}-${safeName(file.name)}`;

      const { error } = await db.storage
        .from(bucket)
        .upload(path, file, {
          upsert: false,
          contentType: file.type || "application/octet-stream"
        });

      if (error) throw error;

      filePath = path;
    }

    if (image) {
      const path =
        `${id}/cover-${Date.now()}-${safeName(image.name)}`;

      const { error } = await db.storage
        .from(bucket)
        .upload(path, image, {
          upsert: false,
          contentType: image.type
        });

      if (error) throw error;

      imageUrl = publicUrl(path);
    }

    if (!filePath) {
      throw new Error("اختر ملف البرنامج أولاً.");
    }

    const row = {
      id,
      title,
      category: $("category").value,
      version: $("version").value.trim(),
      platform: $("platform").value.trim(),
      file_size: $("fileSize").value.trim(),
      description: $("description").value.trim(),
      file_path: filePath,
      download_url: publicUrl(filePath),
      image_url: imageUrl,
      status: $("status").value
    };

    const { error } = await db
      .from("programs")
      .upsert(row);

    if (error) throw error;

    const old = $("oldPath").value;

    if (old && old !== filePath) {
      await db.storage.from(bucket).remove([old]);
    }

    msg("formStatus", "تم حفظ البرنامج بنجاح.");

    resetForm();
    await loadList();

  } catch (error) {
    msg(
      "formStatus",
      "لم يتم الحفظ: " + (error.message || "حدث خطأ.")
    );
  } finally {
    btn.disabled = false;
  }
});

/* عرض البرامج */
async function loadList() {
  if (!db) return;

  const box = $("programList");

  box.textContent = "جاري التحميل...";

  const { data, error } = await db
    .from("programs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    box.textContent =
      "تعذر جلب البرامج. تحقق من إعدادات قاعدة البيانات.";
    return;
  }

  if (!data?.length) {
    box.textContent = "لا توجد برامج مضافة بعد.";
    return;
  }

  box.innerHTML = data.map(p => `
    <div class="program-row">
      <div>
        <b>${escapeHtml(p.title)}</b>
        <small>
          ${escapeHtml(p.category)} ·
          ${escapeHtml(p.version || "بدون إصدار")} ·
          ${p.status === "published" ? "منشور" : "مسودة"}
        </small>
      </div>

      <div class="admin-actions">
        <button
          class="admin-btn secondary"
          data-edit="${escapeHtml(p.id)}">
          تعديل
        </button>

        <button
          class="admin-btn danger"
          data-delete="${escapeHtml(p.id)}">
          حذف
        </button>
      </div>
    </div>
  `).join("");

  box.querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", () => {
      const program = data.find(
        p => p.id === button.dataset.edit
      );

      if (program) editProgram(program);
    });
  });

  box.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => {
      const program = data.find(
        p => p.id === button.dataset.delete
      );

      if (program) deleteProgram(program);
    });
  });
}

/* حماية النصوص */
function escapeHtml(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

/* تعديل برنامج */
function editProgram(p) {
  editing = p;

  $("programId").value = p.id;
  $("oldPath").value = p.file_path;

  $("title").value = p.title;
  $("category").value = p.category;
  $("version").value = p.version || "";
  $("platform").value = p.platform || "";
  $("fileSize").value = p.file_size || "";
  $("description").value = p.description || "";
  $("status").value = p.status;

  $("softwareFile").required = false;

  $("formTitle").textContent = "تعديل: " + p.title;

  msg(
    "formStatus",
    "اترك ملف البرنامج فارغاً للاحتفاظ بالملف الحالي."
  );

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

/* حذف برنامج */
async function deleteProgram(p) {
  if (!confirm(`هل تريد حذف "${p.title}"؟`)) return;

  const { error } = await db
    .from("programs")
    .delete()
    .eq("id", p.id);

  if (error) {
    alert("تعذر حذف البرنامج.");
    return;
  }

  const paths = [p.file_path];

  if (p.image_url) {
    const marker = `/object/public/${bucket}/`;
    const i = p.image_url.indexOf(marker);

    if (i >= 0) {
      paths.push(
        decodeURIComponent(
          p.image_url.slice(i + marker.length)
        )
      );
    }
  }

  await db.storage.from(bucket).remove(paths);

  await loadList();
}

/* بدء التشغيل */
async function refreshSession() {
  if (!db) return;

  const hash = window.location.hash;
  const params = new URLSearchParams(hash.replace(/^#/, ""));

  if (params.get("type") === "recovery") {
    showRecovery();
    return;
  }

  const { data, error } = await db.auth.getSession();

  if (error) {
    msg("loginStatus", "تعذر التحقق من الجلسة.");
    return;
  }

  if (data.session) {
    showDashboard();
  } else if (!recoveryMode) {
    showLogin();
  }
}

refreshSession();
