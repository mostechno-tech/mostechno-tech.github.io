const c=window.MOSTECHNO_CONFIG||{};
const configured=c.SUPABASE_URL?.startsWith("https://")&&c.SUPABASE_ANON_KEY&&!c.SUPABASE_ANON_KEY.startsWith("PASTE_");
const db=configured&&window.supabase?window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);
const loginPanel=$("loginPanel"),dashboard=$("dashboard");
const bucket="software-files";let editing=null;
function msg(id,t){$(id).textContent=t;}
function safeName(name){return name.normalize("NFKD").replace(/[^\w.-]+/g,"-").replace(/-+/g,"-").slice(-100)||"file";}
function publicUrl(path){return db.storage.from(bucket).getPublicUrl(path).data.publicUrl;}
function showDashboard(){loginPanel.classList.add("hidden");dashboard.classList.remove("hidden");loadList();}
function showLogin(){dashboard.classList.add("hidden");loginPanel.classList.remove("hidden");}
async function refreshSession(){if(!db){$("setupWarning").classList.remove("hidden");loginPanel.classList.add("hidden");return;}const {data}=await db.auth.getSession();if(data.session)showDashboard();}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();msg("loginStatus","جارٍ التحقق...");const {error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error){msg("loginStatus","تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور وصلاحية المدير.");return;}msg("loginStatus","تم تسجيل الدخول.");showDashboard();});
$("logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();showLogin();});
$("resetBtn").addEventListener("click",resetForm);
function resetForm(){editing=null;$("programForm").reset();$("programId").value="";$("oldPath").value="";$("formTitle").textContent="إضافة برنامج جديد";$("softwareFile").required=true;msg("formStatus","");}
$("programForm").addEventListener("submit",async e=>{
 e.preventDefault();const btn=$("saveBtn");btn.disabled=true;msg("formStatus","جارٍ حفظ البيانات ورفع الملف...");
 try{
  const title=$("title").value.trim(),id=$("programId").value||crypto.randomUUID();let filePath=$("oldPath").value||null,imageUrl=editing?.image_url||null;
  const file=$("softwareFile").files[0],image=$("imageFile").files[0];
  if(file){const path=`${id}/${Date.now()}-${safeName(file.name)}`;const {error}=await db.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});if(error)throw error;filePath=path;}
  if(image){const path=`${id}/cover-${Date.now()}-${safeName(image.name)}`;const {error}=await db.storage.from(bucket).upload(path,image,{upsert:false,contentType:image.type});if(error)throw error;imageUrl=publicUrl(path);}
  if(!filePath)throw new Error("اختر ملف البرنامج أولاً.");
  const row={id,title,category:$("category").value,version:$("version").value.trim(),platform:$("platform").value.trim(),file_size:$("fileSize").value.trim(),description:$("description").value.trim(),file_path:filePath,download_url:publicUrl(filePath),image_url:imageUrl,status:$("status").value};
  const {error}=await db.from("programs").upsert(row);if(error)throw error;
  const old=$("oldPath").value;if(old&&old!==filePath)await db.storage.from(bucket).remove([old]);
  msg("formStatus","تم حفظ البرنامج بنجاح.");resetForm();await loadList();
 }catch(err){msg("formStatus","لم يتم الحفظ: "+(err.message||"حدث خطأ."));}
 finally{btn.disabled=false;}
});
async function loadList(){const box=$("programList");box.textContent="جاري التحميل...";const {data,error}=await db.from("programs").select("*").order("created_at",{ascending:false});if(error){box.textContent="تعذر جلب البرامج. تحقق من إعدادات قاعدة البيانات.";return;}if(!data?.length){box.textContent="لا توجد برامج مضافة بعد.";return;}box.innerHTML=data.map(p=>`<div class="program-row"><div><b>${escapeHtml(p.title)}</b><small>${escapeHtml(p.category)} · ${escapeHtml(p.version||"بدون إصدار")} · ${p.status==="published"?"منشور":"مسودة"}</small></div><div class="admin-actions"><button class="admin-btn secondary" data-edit="${p.id}">تعديل</button><button class="admin-btn danger" data-delete="${p.id}">حذف</button></div></div>`).join("");box.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editProgram(data.find(p=>p.id===b.dataset.edit))));box.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteProgram(data.find(p=>p.id===b.dataset.delete))));}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function editProgram(p){editing=p;$("programId").value=p.id;$("oldPath").value=p.file_path;$("title").value=p.title;$("category").value=p.category;$("version").value=p.version||"";$("platform").value=p.platform||"";$("fileSize").value=p.file_size||"";$("description").value=p.description||"";$("status").value=p.status;$("softwareFile").required=false;$("formTitle").textContent="تعديل: "+p.title;msg("formStatus","اترك ملف البرنامج فارغاً للاحتفاظ بالملف الحالي.");window.scrollTo({top:0,behavior:"smooth"});}
async function deleteProgram(p){if(!confirm(`هل تريد حذف "${p.title}"؟`))return;const {error}=await db.from("programs").delete().eq("id",p.id);if(error){alert("تعذر حذف البرنامج.");return;}const paths=[p.file_path];if(p.image_url){const marker=`/object/public/${bucket}/`;const i=p.image_url.indexOf(marker);if(i>=0)paths.push(decodeURIComponent(p.image_url.slice(i+marker.length)));}await db.storage.from(bucket).remove(paths);loadList();}
refreshSession();
