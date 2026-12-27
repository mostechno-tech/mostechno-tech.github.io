const cfg=window.MOSTECHNO_CONFIG||{};
const ready=cfg.SUPABASE_URL?.startsWith("https://")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.startsWith("PASTE_");
const supabaseClient=ready&&window.supabase?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
let activeFilter="all", allPrograms=[];
const grid=document.getElementById("softwareGrid"), empty=document.getElementById("emptyState");
const labels={windows:"برامج الكمبيوتر",android:"تطبيقات Android",playstation:"PlayStation",tools:"أدوات وسوفتوير"};
document.getElementById("year").textContent=new Date().getFullYear();
document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("nav").classList.toggle("open"));
document.querySelectorAll("#nav a").forEach(a=>a.addEventListener("click",()=>document.getElementById("nav").classList.remove("open")));
document.querySelectorAll("[data-filter-link]").forEach(a=>a.addEventListener("click",()=>setFilter(a.dataset.filterLink)));
document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>setFilter(b.dataset.filter)));
document.getElementById("searchInput").addEventListener("input",render);
function setFilter(f){activeFilter=f;document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter===f));render();}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function loadPrograms(){
 if(!supabaseClient){grid.innerHTML='<div class="loading-state">المكتبة جاهزة للتفعيل. أكمل ربط Supabase حسب ملف SETUP.md لإظهار البرامج المنشورة.</div>';return;}
 const {data,error}=await supabaseClient.from("programs").select("*").eq("status","published").order("created_at",{ascending:false});
 if(error){grid.innerHTML='<div class="loading-state">تعذر تحميل المكتبة حالياً. حاول مرة أخرى لاحقاً.</div>';return;}
 allPrograms=data||[];render();
}
function render(){
 if(!grid)return;
 const q=(document.getElementById("searchInput")?.value||"").trim().toLowerCase();
 const rows=allPrograms.filter(p=>(activeFilter==="all"||p.category===activeFilter)&&(!q||`${p.title} ${p.description||""} ${p.version||""}`.toLowerCase().includes(q)));
 grid.innerHTML=rows.map(p=>`<article class="software-card"><div class="software-image">${p.image_url?`<img loading="lazy" src="${esc(p.image_url)}" alt="${esc(p.title)}">`:"⌘"}</div><div class="software-content"><div class="software-meta"><span>${esc(labels[p.category]||"ملف تقني")}</span><span>${esc(p.platform||"")}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.description||"ملف متاح للتحميل من MOSTECHNO.")}</p><div class="software-foot"><span>الإصدار ${esc(p.version||"—")} · ${esc(p.file_size||"الحجم غير محدد")}</span><a class="download-btn" href="${esc(p.download_url)}" target="_blank" rel="noopener noreferrer">تحميل الآن ↓</a></div></div></article>`).join("");
 empty.classList.toggle("hidden",rows.length!==0);
}
loadPrograms();
