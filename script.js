(() => {
"use strict";
const API=window.WBF_CONFIG?.API_URL||"";
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const classNames={"11":"1/1","12":"1/2","13":"1/3"};
const pageNames={home:"الرئيسية",ai:"WBF AI",announcements:"الإعلانات",exams:"الامتحانات",results:"النتائج",files:"ملفات الفصل",upload:"رفع ملف",calculator:"الآلة الحاسبة",calendar:"مواعيدي",about:"عن WBF"};
let token="",account=null,activeClass="",currentPage="home",questionCount=0,notifications=[],angleMode="DEG",blobUrls=[];
let notificationTimer=null,clockTimer=null;
function showStatus(id,message,error=false){const el=$(id);if(!el)return;el.textContent=message||"";el.classList.toggle("error",!!error)}
async function api(path,options={}){
 const headers={Authorization:"Bearer "+token,...(options.headers||{})};
 const body=options.body;
 if(body!==undefined && typeof body==="string" && !headers["Content-Type"])headers["Content-Type"]="application/json";
 const response=await fetch(API+path,{...options,headers});
 const type=response.headers.get("content-type")||"";
 const data=type.includes("application/json")?await response.json():null;
 if(!response.ok)throw Error(data?.error||"تعذر تنفيذ الطلب، حاول مرة أخرى.");
 return data||{};
}
function classLabel(id){return classNames[String(id)]||String(id||"");}
function scopeLabel(id){return String(id)==="all"?"عام":classLabel(id)}
function revokeBlobs(){blobUrls.forEach(url=>URL.revokeObjectURL(url));blobUrls=[];}
function imageMarkup(id,alt="صورة الإعلان"){return '<img data-image-id="'+esc(id)+'" alt="'+esc(alt)+'" loading="lazy">'}
async function loadImages(root){
 if(!root)return;
 for(const img of root.querySelectorAll("[data-image-id]")){
  if(img.dataset.loaded)continue;
  img.dataset.loaded="1";
  try{const r=await fetch(API+"/api/announcements/"+encodeURIComponent(img.dataset.imageId)+"/image",{headers:{Authorization:"Bearer "+token}});if(!r.ok)throw Error();const url=URL.createObjectURL(await r.blob());blobUrls.push(url);img.src=url}catch(e){img.remove()}
 }
}
function setPage(page){
 if(!pageNames[page])page="home";
 currentPage=page;
 $("pageTitle").textContent=pageNames[page];
 document.querySelectorAll("[data-page]").forEach(btn=>btn.classList.toggle("active",btn.dataset.page===page));
 $("sidebar").classList.remove("open");$("sidebarShade").hidden=true;
 revokeBlobs();
 renderPage();
}
function heading(title,desc){return '<div class="page-intro"><div><span class="eyebrow-small">WBF TEACHER WORKSPACE</span><h2>'+esc(title)+'</h2><p>'+esc(desc||"")+'</p></div></div>'}
function empty(text){return '<div class="empty-state">'+esc(text)+'</div>'}
function pageError(message){$("pageContent").innerHTML='<div class="panel">'+empty(message)+'</div>'}
async function login(event){
 event?.preventDefault();
 showStatus("loginError","");
 if(!API){showStatus("loginError","إعدادات الاتصال بالخادم غير موجودة.",true);return}
 const username=$("username").value.trim(),password=$("password").value;
 if(!username||!password){showStatus("loginError","اكتب اسم المستخدم وكلمة المرور.",true);return}
 const btn=$("loginButton");btn.disabled=true;btn.textContent="جارٍ التحقق...";
 try{
  const response=await fetch(API+"/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username,password,role:"teacher"})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.error||"بيانات الدخول غير صحيحة");
  if(!data.token||data.role!=="teacher")throw Error("الحساب ليس حساب مدرس معتمدًا.");
  token=data.token;
  account={...(data.account||{}),display_name:data.account?.display_name||data.name||username,username,subject:data.subject||data.account?.subject||"",classes:(data.classes||data.account?.classes||[data.class_id]).filter(Boolean).map(String)};
  if(!account.classes.length)throw Error("لم يتم ربط حساب المدرس بأي فصل.");
  activeClass=account.classes[0];
  $("loginScreen").hidden=true;$("appShell").hidden=false;
  $("sidebarName").textContent=account.display_name;$("sidebarSubject").textContent=account.subject||"مدرس";
  $("sidebarAvatar").textContent=(account.display_name||"م").trim().charAt(0);
  $("classSelect").innerHTML=account.classes.map(c=>'<option value="'+esc(c)+'">'+esc(classLabel(c))+'</option>').join("");
  $("classSelect").value=activeClass;
  $("password").value="";
  startClock();
  setPage("home");
  await refreshNotifications();
  clearInterval(notificationTimer);notificationTimer=setInterval(refreshNotifications,60000);
 }catch(error){showStatus("loginError",error.message,true)}
 finally{btn.disabled=false;btn.innerHTML='دخول إلى البوابة <span>←</span>'}
}
function logout(){
 clearInterval(notificationTimer);clearInterval(clockTimer);token="";account=null;activeClass="";notifications=[];revokeBlobs();
 $("appShell").hidden=true;$("loginScreen").hidden=false;$("username").value="";$("password").value="";showStatus("loginError","");
}
async function refreshNotifications(){
 if(!token||!account)return;
 try{
  const ann=await api("/api/announcements?class_id="+encodeURIComponent(activeClass));
  notifications=(ann.announcements||[]).filter(a=>!a.image_url).map(a=>({...a,kind:"إعلان نصي",stamp:a.created_at||""})).sort((a,b)=>String(b.stamp).localeCompare(String(a.stamp)));
  const latest=notifications[0]?.id||notifications[0]?.stamp||"";
  const key="wbf_teacher_notifications_"+account.id+"_"+activeClass;
  const seen=localStorage.getItem(key);
  $("bellDot").hidden=!(latest&&latest!==seen);
  $("notificationList").innerHTML=notifications.length?notifications.map(n=>'<article class="notice-item"><small>'+esc(n.kind)+' · '+esc(n.created_at||"")+'</small><b>'+esc(n.title||"")+'</b><p>'+esc(n.body||"")+'</p><small>'+esc(n.sender_name||"")+'</small></article>').join(""):empty("لا توجد إعلانات نصية لهذا الفصل.");
 }catch(error){$("notificationList").innerHTML=empty("تعذر تحميل الإعلانات: "+error.message)}
}
function toggleNotifications(){
 const panel=$("notificationPanel");panel.hidden=!panel.hidden;
 if(!panel.hidden){const latest=notifications[0]?.id||notifications[0]?.stamp||"";if(latest)localStorage.setItem("wbf_teacher_notifications_"+account.id+"_"+activeClass,latest);$("bellDot").hidden=true}
}
async function renderPage(){
 const area=$("pageContent");
 area.innerHTML='<div class="panel">'+empty("جارٍ تحميل الصفحة...")+'</div>';
 try{
  if(currentPage==="home")await homePage();
  else if(currentPage==="ai")aiPage();
  else if(currentPage==="announcements")await announcementsPage();
  else if(currentPage==="exams")await examsPage();
  else if(currentPage==="results")await resultsPage();
  else if(currentPage==="files")await filesPage();
  else if(currentPage==="upload")uploadPage();
  else if(currentPage==="calculator")calculatorPage();
  else if(currentPage==="calendar")calendarPage();
  else if(currentPage==="about")aboutPage();
 }catch(error){pageError(error.message)}
}
async function homePage(){
 const ann=await api("/api/announcements?class_id="+encodeURIComponent(activeClass));
 const rows=ann.announcements||[];
 const images=rows.filter(a=>a.image_url&&a.sender_role==="admin").slice(0,6);
 const ticker=rows.filter(a=>!a.image_url).slice(0,8);
 $("pageContent").innerHTML=
 '<section class="hero-panel"><div><span class="eyebrow-small">أهلاً بك في WBF</span><h2>مرحبًا أستاذ '+esc(account.display_name)+'</h2><p>مساحتك التعليمية جاهزة. تابع طلابك، أنشئ تقييماتك، وشارك الملفات والإعلانات بسهولة.</p></div><div class="hero-badge">W</div></section>'+
 '<div class="ticker"><span class="ticker-track">'+(ticker.length?ticker.map(a=>esc(a.title||a.body||"إعلان")).join("　　◆　　"):"أهلاً بك في بوابة المعلمين — كل أدواتك في مكان واحد.")+'</span></div>'+
 '<div class="quick-grid">'+
 '<button class="quick-card" data-go="ai"><span>✦</span><b>WBF AI</b><small>مساعد ذكي للتدريس والتعلّم</small></button>'+
 '<button class="quick-card" data-go="exams"><span>▣</span><b>إنشاء امتحان</b><small>اختبارات اختيار من متعدد</small></button>'+
 '<button class="quick-card" data-go="upload"><span>↑</span><b>رفع ملفات</b><small>نشر ملفات PDF للفصل</small></button>'+
 '<button class="quick-card" data-go="results"><span>▥</span><b>متابعة النتائج</b><small>درجات الطلاب وأداؤهم</small></button>'+
 '</div>'+
 '<div class="content-grid"><section class="panel"><div class="panel-header"><h3>المساحة الإعلانية</h3><small>الإعلانات المصوّرة</small></div><div id="homeImageAds" class="ad-grid">'+(images.length?images.map(a=>'<article class="ad-card">'+imageMarkup(a.id)+'<div class="ad-card-body"><b>'+esc(a.title||"إعلان مصوّر")+'</b><small>'+esc(a.sender_name||"WBF")+'</small></div></article>').join(""):empty("لا توجد إعلانات مصوّرة حاليًا."))+'</div></section>'+
 '<section class="panel"><div class="panel-header"><h3>بيانات مساحة العمل</h3><small>الفصل الحالي</small></div><div class="stack"><div class="data-card"><small class="data-meta">المادة</small><h4>'+esc(account.subject||"غير محددة")+'</h4></div><div class="data-card"><small class="data-meta">الفصول المرتبطة بحسابك</small><h4>'+account.classes.map(classLabel).join(" ، ")+'</h4></div><div class="data-card"><small class="data-meta">التاريخ والوقت</small><h4 id="homeDate">'+new Date().toLocaleDateString("ar-EG",{weekday:"long",year:"numeric",month:"long",day:"numeric"})+'</h4></div></div></section></div>';
 await loadImages($("homeImageAds"));
 $("pageContent").querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.go)));
}
async function announcementsPage(){
 $("pageContent").innerHTML=heading("الإعلانات","انشر إعلانًا نصيًا عامًا أو خصّصه لفصل من الفصول المرتبطة بحسابك.")+
 '<div class="content-grid"><section class="panel"><h3>إنشاء إعلان نصي</h3><form id="announcementForm" class="stack"><div><label>نطاق الإعلان</label><select id="announcementClass"><option value="all">كل المنظومة</option>'+account.classes.map(c=>'<option value="'+esc(c)+'">فصل '+esc(classLabel(c))+'</option>').join("")+'</select></div><div><label>عنوان الإعلان</label><input id="announcementTitle" maxlength="160" placeholder="عنوان واضح ومختصر"></div><div><label>نص الإعلان</label><textarea id="announcementBody" maxlength="3000" placeholder="اكتب تفاصيل الإعلان"></textarea></div><p class="helper-text">الإعلانات النصية تظهر في جرس الإشعارات. نشر الصور والبوسترات متاح لمايسترو فقط.</p><button class="primary-action" type="submit">نشر الإعلان النصي</button><p id="announcementStatus" class="form-status"></p></form></section><section class="panel"><div class="panel-header"><h3>الإعلانات المنشورة</h3><button id="reloadAnnouncements" class="secondary-action" type="button">تحديث</button></div><div id="announcementList" class="list-stack">جارٍ تحميل الإعلانات...</div></section></div>';
 $("announcementForm").addEventListener("submit",publishAnnouncement);
 $("reloadAnnouncements").addEventListener("click",loadAnnouncements);
 await loadAnnouncements();
}
async function publishAnnouncement(event){
 event.preventDefault();
 try{
  const title=$("announcementTitle").value.trim(),body=$("announcementBody").value.trim();
  if(!title&&!body)throw Error("اكتب عنوان الإعلان أو نصه.");
  await api("/api/announcements",{method:"POST",body:JSON.stringify({class_id:$("announcementClass").value,title,body})});
  $("announcementForm").reset();showStatus("announcementStatus","تم نشر الإعلان النصي بنجاح، وسيظهر في جرس الإشعارات.");await loadAnnouncements();await refreshNotifications();
 }catch(error){showStatus("announcementStatus",error.message,true)}
}
async function loadAnnouncements(){
 const list=$("announcementList");if(!list)return;list.innerHTML=empty("جارٍ تحميل الإعلانات...");
 try{
  const data=await api("/api/announcements?class_id="+encodeURIComponent(activeClass)),rows=data.announcements||[];
  list.innerHTML=rows.length?rows.map(a=>'<article class="data-card"><div class="data-card-head"><h4>'+esc(a.title||"إعلان")+'</h4><small>'+esc(scopeLabel(a.class_id)||"عام")+'</small></div>'+(a.image_url?imageMarkup(a.id):"")+'<p>'+esc(a.body||"")+'</p><div class="data-meta">نشره: '+esc(a.sender_name||"مستخدم")+' · '+esc(a.created_at||"")+'</div>'+(a.sender_id===account.id?'<div class="form-actions"><button type="button" class="danger-action" data-delete-announcement="'+esc(a.id)+'">حذف إعلاني</button></div>':"")+'</article>').join(""):empty("لا توجد إعلانات لهذا الفصل.");
  await loadImages(list);
  list.querySelectorAll("[data-delete-announcement]").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm("هل تريد حذف الإعلان الذي نشرته؟"))return;try{await api("/api/announcements/"+encodeURIComponent(btn.dataset.deleteAnnouncement),{method:"DELETE"});await loadAnnouncements();await refreshNotifications()}catch(e){alert(e.message)}}));
 }catch(error){list.textContent=error.message}
}
async function examsPage(){
 $("pageContent").innerHTML=heading("الامتحانات","أنشئ اختبار اختيار من متعدد وتابع الاختبارات المنشورة لهذا الفصل.")+
 '<div class="content-grid"><section class="panel"><h3>إنشاء امتحان</h3><form id="examForm" class="stack"><div><label>عنوان الامتحان</label><input id="examTitle" maxlength="160" required placeholder="مثال: اختبار الوحدة الأولى"></div><div class="panel-header"><h3>الأسئلة</h3><small>حتى 50 سؤالًا</small></div><div id="questionList" class="stack"></div><div class="form-actions"><button type="button" class="secondary-action" id="addQuestion">＋ إضافة سؤال</button><button type="submit" class="primary-action">نشر الامتحان</button></div><p id="examStatus" class="form-status"></p></form></section><section class="panel"><div class="panel-header"><h3>امتحانات الفصل</h3><button type="button" id="reloadExams" class="secondary-action">تحديث</button></div><div id="examList" class="list-stack">جارٍ تحميل الامتحانات...</div></section></div>';
 questionCount=0;addQuestion();
 $("addQuestion").addEventListener("click",addQuestion);
 $("examForm").addEventListener("submit",publishExam);
 $("reloadExams").addEventListener("click",loadExams);
 await loadExams();
}
function addQuestion(){
 if(questionCount>=50){showStatus("examStatus","وصلت للحد الأقصى: 50 سؤالًا.",true);return}
 questionCount++;const number=questionCount;
 const card=document.createElement("article");card.className="question-card";card.dataset.question=String(number);
 card.innerHTML='<div class="question-head"><b>السؤال '+number+'</b><button class="danger-action" type="button" data-remove-question>حذف</button></div><label>نص السؤال</label><input class="question-text" required maxlength="500" placeholder="اكتب السؤال هنا"><div class="option-grid">'+[0,1,2,3].map(i=>'<div><label>الاختيار '+(i+1)+'</label><input class="question-option" required maxlength="250" placeholder="الاختيار '+(i+1)+'"></div>').join("")+'</div><label>الإجابة الصحيحة</label><select class="question-correct"><option value="0">الاختيار الأول</option><option value="1">الاختيار الثاني</option><option value="2">الاختيار الثالث</option><option value="3">الاختيار الرابع</option></select>';
 card.querySelector("[data-remove-question]").addEventListener("click",()=>{card.remove();renumberQuestions()});
 $("questionList").appendChild(card);renumberQuestions();
}
function renumberQuestions(){[...$("questionList").children].forEach((card,i)=>{card.dataset.question=String(i+1);card.querySelector(".question-head b").textContent="السؤال "+(i+1)})}
async function publishExam(event){
 event.preventDefault();const cards=[...$("questionList").children];
 if(!cards.length){showStatus("examStatus","أضف سؤالًا واحدًا على الأقل.",true);return}
 const questions=cards.map(card=>({question:card.querySelector(".question-text").value.trim(),options:[...card.querySelectorAll(".question-option")].map(x=>x.value.trim()),correct:Number(card.querySelector(".question-correct").value)}));
 try{
  await api("/api/exams",{method:"POST",body:JSON.stringify({class_id:activeClass,title:$("examTitle").value.trim(),questions})});
  showStatus("examStatus","تم نشر الامتحان بنجاح.");$("examForm").reset();$("questionList").innerHTML="";questionCount=0;addQuestion();await loadExams();
 }catch(error){showStatus("examStatus",error.message,true)}
}
async function loadExams(){
 const list=$("examList");if(!list)return;list.innerHTML=empty("جارٍ تحميل الامتحانات...");
 try{const data=await api("/api/exams?class_id="+encodeURIComponent(activeClass)),rows=data.exams||[];list.innerHTML=rows.length?rows.map(e=>'<article class="data-card"><h4>'+esc(e.title)+'</h4><p class="data-meta">'+esc(e.subject||account.subject||"")+' · '+esc(classLabel(e.class_id))+'</p><small class="data-meta">'+esc(e.created_at||"")+'</small></article>').join(""):empty("لم تنشر امتحانات لهذا الفصل بعد.")}catch(error){list.textContent=error.message}
}
async function resultsPage(){
 $("pageContent").innerHTML=heading("نتائج الطلاب","نتائج الامتحانات التي أنشأتها في الفصول المرتبطة بحسابك.")+'<section class="panel"><div class="panel-header"><h3>سجل النتائج</h3><button type="button" id="reloadResults" class="secondary-action">تحديث</button></div><div id="resultsList">جارٍ تحميل النتائج...</div></section>';
 $("reloadResults").addEventListener("click",loadResults);await loadResults();
}
async function loadResults(){
 const list=$("resultsList");if(!list)return;list.innerHTML=empty("جارٍ تحميل النتائج...");
 try{const data=await api("/api/results"),rows=data.results||[];list.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الامتحان</th><th>الدرجة</th><th>التاريخ</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.display_name||"طالب")+'</td><td>'+esc(r.exam_title||"امتحان")+'</td><td><span class="score-pill">'+esc(r.score)+' / '+esc(r.total)+'</span></td><td>'+esc(r.created_at||"")+'</td></tr>').join("")+'</tbody></table></div>':empty("لا توجد نتائج لامتحاناتك حتى الآن.")}catch(error){list.textContent=error.message}
}
async function filesPage(){
 $("pageContent").innerHTML=heading("ملفات الفصل","تصفح ملفات PDF المنشورة للطلاب في الفصل الحالي.")+'<section class="panel"><div class="panel-header"><h3>مكتبة الملفات</h3><button type="button" id="reloadFiles" class="secondary-action">تحديث</button></div><div id="fileList" class="list-stack">جارٍ تحميل الملفات...</div></section>';
 $("reloadFiles").addEventListener("click",loadFiles);await loadFiles();
}
async function loadFiles(){
 const list=$("fileList");if(!list)return;list.innerHTML=empty("جارٍ تحميل الملفات...");
 try{const data=await api("/api/files?class_id="+encodeURIComponent(activeClass)),files=data.files||[];list.innerHTML=files.length?files.map(f=>'<article class="file-row"><div class="file-symbol">PDF</div><div class="file-info"><b>'+esc(f.title)+'</b><small>'+esc(f.subject)+' · '+esc(f.category)+' · '+(Number(f.size||0)/1048576).toFixed(1)+' MB</small></div><button class="secondary-action" type="button" data-download-file="'+esc(f.id)+'">فتح</button></article>').join(""):empty("لا توجد ملفات منشورة لهذا الفصل.");list.querySelectorAll("[data-download-file]").forEach(btn=>btn.addEventListener("click",()=>downloadFile(btn.dataset.downloadFile)))}catch(error){list.textContent=error.message}
}
async function downloadFile(id){
 try{const response=await fetch(API+"/api/files/"+encodeURIComponent(id)+"/download",{headers:{Authorization:"Bearer "+token}});if(!response.ok){const data=await response.json().catch(()=>({}));throw Error(data.error||"تعذر فتح الملف.")}const url=URL.createObjectURL(await response.blob());blobUrls.push(url);const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener";link.click()}catch(error){alert(error.message)}
}

let wbfPdfJsPromise = null;
let wbfTesseractPromise = null;
async function loadWbfExternalScript(urls, ready, label) {
  let lastError = null;
  for (const url of urls) {
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        let settled = false;
        const finish = (error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (error) {
            script.remove();
            reject(error);
          } else {
            resolve();
          }
        };
        const timer = setTimeout(() => finish(new Error("انتهت مهلة تحميل " + label)), 25000);
        script.async = true;
        script.src = url;
        script.onload = () => ready() ? finish() : finish(new Error("لم تعمل مكتبة " + label + " بعد التحميل"));
        script.onerror = () => finish(new Error("تعذر تحميل " + label + " من المصدر الحالي"));
        document.head.appendChild(script);
      });
      if (ready()) return url;
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error("تعذر تحميل " + label + ". تحقق من اتصال الإنترنت ثم أعد المحاولة." + (lastError?.message ? " (" + lastError.message + ")" : ""));
}

async function ensureWbfPdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  if (!wbfPdfJsPromise) wbfPdfJsPromise = (async () => {
    const loadedFrom = await loadWbfExternalScript([
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
      "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js"
    ], () => !!window.pdfjsLib, "قارئ PDF");
    const lib = window.pdfjsLib;
    lib.GlobalWorkerOptions.workerSrc = loadedFrom.includes("cdnjs")
      ? "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"
      : "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
    return lib;
  })().catch(error => { wbfPdfJsPromise = null; throw error; });
  return wbfPdfJsPromise;
}

async function ensureWbfOcr() {
  if (window.Tesseract) return window.Tesseract;
  if (!wbfTesseractPromise) wbfTesseractPromise = (async () => {
    await loadWbfExternalScript([
      "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
      "https://unpkg.com/tesseract.js@5/dist/tesseract.min.js"
    ], () => !!window.Tesseract, "محرك OCR");
    return window.Tesseract;
  })().catch(error => { wbfTesseractPromise = null; throw error; });
  return wbfTesseractPromise;
}

async function indexWbfPdf(fileId, onProgress = () => {}) {
  let pdf = null, loadingTask = null, ocrWorker = null;
  try {
    await api("/api/ai/index/start", { method: "POST", body: JSON.stringify({ file_id: fileId }) });
    onProgress("جارٍ تحميل مكتبة قراءة PDF...");
    const lib = await ensureWbfPdfJs();
    const apiBase = String(window.WBF_API || window.WBF_CONFIG?.API_URL || (typeof API !== "undefined" ? API : "")).replace(/\/$/, "");
    const tokenValue = typeof getToken === "function" ? getToken() : (typeof token !== "undefined" ? token : "");
    if (!apiBase || !tokenValue) throw new Error("تعذر تحديد رابط الخادم أو جلسة الدخول.");

    onProgress("تم تجهيز القارئ — جارٍ الاتصال بالملف...");
    loadingTask = lib.getDocument({
      url: apiBase + "/api/files/" + encodeURIComponent(fileId) + "/download",
      httpHeaders: { Authorization: "Bearer " + tokenValue },
      rangeChunkSize: 1024 * 1024,
      disableStream: true,
      disableAutoFetch: true
    });
    loadingTask.onProgress = progress => {
      const loaded = Number(progress?.loaded || 0);
      const total = Number(progress?.total || 0);
      const percent = total > 0 ? Math.min(100, Math.round(loaded * 100 / total)) : 0;
      onProgress(total > 0
        ? "تحميل ملف PDF: " + percent + "% (" + formatBytes(loaded) + " من " + formatBytes(total) + ")"
        : "جارٍ تحميل ملف PDF: " + formatBytes(loaded));
    };
    pdf = await loadingTask.promise;
    if (!pdf || !Number.isInteger(pdf.numPages) || pdf.numPages < 1) throw new Error("الملف لا يحتوي على صفحات PDF قابلة للقراءة.");

    let batch = [], saved = 0, ocrPages = 0;
    const flushBatch = async () => {
      if (!batch.length) return;
      const sending = batch;
      const result = await api("/api/ai/index/chunk", {
        method: "POST",
        body: JSON.stringify({ file_id: fileId, chunks: sending })
      });
      const accepted = Number(result.saved || 0);
      if (!Number.isFinite(accepted) || accepted !== sending.length) throw new Error("الخادم لم يؤكد حفظ كل مقاطع الفهرسة.");
      saved += accepted;
      batch = [];
      onProgress("تم حفظ " + saved + " مقطعًا — جارٍ متابعة الفهرسة...");
    };
    const addPageText = async (pageNumber, pageText) => {
      const clean = String(pageText || "").replace(/\s+/g, " ").trim();
      for (let offset = 0, chunkIndex = 0; offset < clean.length; offset += 1400, chunkIndex++) {
        batch.push({ page_number: pageNumber, chunk_index: chunkIndex, content: clean.slice(offset, offset + 1400) });
        if (batch.length >= 8) await flushBatch();
      }
    };

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      let page = null, canvas = null, pageText = "";
      try {
        page = await pdf.getPage(pageNumber);
        const textContent = await page.getTextContent();
        pageText = textContent.items.map(item => item.str || "").join(" ").replace(/\s+/g, " ").trim();
        const meaningfulCharacters = (pageText.match(/[\p{L}\p{N}]/gu) || []).length;
        const needsOcr = pageText.length < 45 || meaningfulCharacters < Math.min(60, pageText.length * 0.25);

        if (needsOcr) {
          if (!ocrWorker) {
            onProgress("الملف يحتوي على صفحات مصوّرة — جارٍ تجهيز OCR...");
            const Tesseract = await ensureWbfOcr();
            ocrWorker = await Tesseract.createWorker("ara+eng+fra", 1, {
              langPath: "https://tessdata.projectnaptha.com/4.0.0",
              logger: message => {
                const status = String(message.status || "");
                const percent = Number.isFinite(message.progress) ? " " + Math.round(message.progress * 100) + "%" : "";
                if (status.includes("language")) onProgress("تحميل بيانات لغات OCR..." + percent);
                else if (status.includes("tesseract")) onProgress("تجهيز محرك OCR..." + percent);
                else if (status.includes("recognizing")) onProgress("استخراج النص من الصفحة " + pageNumber + "..." + percent);
                else if (status) onProgress("تجهيز OCR: " + status + percent);
              }
            });
          }
          onProgress("OCR للصفحة " + pageNumber + " من " + pdf.numPages + "...");
          const baseViewport = page.getViewport({ scale: 1 });
          const scale = Math.min(1.35, 2600 / Math.max(baseViewport.width, baseViewport.height));
          const viewport = page.getViewport({ scale: Math.max(0.75, scale) });
          canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("تعذر تجهيز مساحة معالجة OCR.");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvasContext: context, viewport }).promise;
          const recognized = await ocrWorker.recognize(canvas);
          const ocrText = String(recognized?.data?.text || "").trim();
          const ocrMeaningfulCharacters = (ocrText.match(/[\p{L}\p{N}]/gu) || []).length;
          const currentQuality = meaningfulCharacters / Math.max(1, pageText.length);
          const ocrQuality = ocrMeaningfulCharacters / Math.max(1, ocrText.length);
          if (ocrMeaningfulCharacters > meaningfulCharacters || (ocrMeaningfulCharacters > 10 && ocrQuality > currentQuality + 0.08)) pageText = ocrText;
          ocrPages++;
        }
      } finally {
        if (canvas) { canvas.width = 0; canvas.height = 0; }
        if (page) page.cleanup();
      }
      await addPageText(pageNumber, pageText);
      onProgress("معالجة الصفحة " + pageNumber + " من " + pdf.numPages + " — OCR لعدد " + ocrPages + " صفحة — تم حفظ " + saved + " مقطعًا...");
    }

    await flushBatch();
    if (!saved) throw new Error("لم يتم العثور على نص قابل للفهرسة. قد يكون الملف فارغًا أو محميًا أو جودته غير مناسبة للقراءة.");
    const completed = await api("/api/ai/index/complete", {
      method: "POST",
      body: JSON.stringify({ file_id: fileId, page_count: pdf.numPages })
    });
    return { ok: true, pages: completed.page_count || pdf.numPages, chunks: completed.chunk_count || saved, ocr_pages: ocrPages };
  } catch (error) {
    const message = error?.message || "تعذرت فهرسة الملف.";
    try { await api("/api/ai/index/fail", { method: "POST", body: JSON.stringify({ file_id: fileId, error: message }) }); } catch (_) {}
    return { ok: false, error: message };
  } finally {
    try { if (ocrWorker) await ocrWorker.terminate(); } catch (_) {}
    try { if (pdf) await pdf.destroy(); else if (loadingTask) await loadingTask.destroy(); } catch (_) {}
  }
}

function uploadPage(){
 $("pageContent").innerHTML=heading("رفع ملف للطلاب","ارفع ملفات PDF لتظهر في مكتبة الفصل المحدد.")+
 '<section class="panel"><form id="uploadForm" class="stack"><div class="form-grid"><div class="form-field"><label>المادة</label><input id="uploadSubject" required value="'+esc(account.subject||"")+'" '+(account.subject?'readonly':'')+' placeholder="اسم المادة"></div><div class="form-field"><label>التصنيف</label><select id="uploadCategory"><option>كتب الوزارة</option><option>الأداء الصفي</option><option>الأداء المنزلي</option><option>الملخصات والمراجعة</option><option>الامتحانات</option><option>أخرى</option></select></div><div class="form-field full"><label>اسم الملف</label><input id="uploadTitle" required maxlength="180" placeholder="اسم واضح للملف"></div><div class="form-field full"><label>ملف PDF</label><input id="uploadFile" type="file" accept="application/pdf,.pdf" required><p class="helper-text">الحد الأقصى 500 ميجابايت. يفضل الاتصال بشبكة مستقرة أثناء الرفع.</p></div></div><div class="form-actions"><button id="uploadButton" class="primary-action" type="submit">بدء رفع الملف</button></div><div id="uploadProgress" class="form-status"></div></form></section>';
 $("uploadForm").addEventListener("submit",uploadFile);
}
async function uploadFile(event){
 event.preventDefault();const file=$("uploadFile").files?.[0],button=$("uploadButton");
 if(!file){showStatus("uploadProgress","اختر ملف PDF.",true);return}
 if(!file.name.toLowerCase().endsWith(".pdf")||file.size<1||file.size>524288000){showStatus("uploadProgress","اختر ملف PDF صالحًا لا يتجاوز 500 ميجابايت.",true);return}
 const signature=new TextDecoder().decode(new Uint8Array(await file.slice(0,5).arrayBuffer()));if(signature!=="%PDF-"){showStatus("uploadProgress","الملف المحدد ليس ملف PDF صالحًا.",true);return}
 button.disabled=true;
 try{
  const init=await api("/api/files/init",{method:"POST",body:JSON.stringify({class_id:activeClass,subject:$("uploadSubject").value.trim(),category:$("uploadCategory").value,title:$("uploadTitle").value.trim(),size:file.size,mime:"application/pdf"})});
  const partSize=Number(init.part_size);if(!partSize)throw Error("لم يحدد الخادم حجم جزء الرفع.");
  const total=Math.ceil(file.size/partSize),parts=[];
  for(let number=1;number<=total;number++){
   const chunk=await file.slice((number-1)*partSize,Math.min(number*partSize,file.size)).arrayBuffer();
   const result=await api("/api/files/part",{method:"PUT",headers:{"X-Upload-Id":init.upload_id,"X-Part-Number":String(number),"Content-Type":"application/octet-stream"},body:chunk});
   if(!result.etag)throw Error("لم يتم تأكيد جزء الرفع رقم "+number);
   parts.push({part_number:number,etag:result.etag});
   showStatus("uploadProgress","تم رفع "+Math.round(number/total*100)+"% ("+number+"/"+total+")");
  }
  const completed=await api("/api/files/complete",{method:"POST",body:JSON.stringify({upload_id:init.upload_id,parts})});
  showStatus("uploadProgress","اكتمل الرفع — جارٍ فهرسة محتوى الملف...");
  const indexed=await indexWbfPdf(completed.file_id,message=>showStatus("uploadProgress",message));
  $("uploadForm").reset();if(account.subject)$("uploadSubject").value=account.subject;showStatus("uploadProgress",indexed.ok?"تم رفع الملف وفهرسته؛ أصبح WBF AI قادرًا على البحث فيه.":"تم رفع الملف، لكن تعذرت فهرسته: "+indexed.error,!indexed.ok);
 }catch(error){showStatus("uploadProgress",error.message,true)}
 finally{button.disabled=false}
}
function calculatorPage(){
 $("pageContent").innerHTML=heading("الآلة الحاسبة العلمية","عمليات حسابية وعلمية مع إمكانية التبديل بين DEG وRAD.")+
 '<section class="calculator"><div class="calc-screen"><small>WBF SCIENTIFIC CALCULATOR · <span id="angleModeLabel">DEG</span></small><input id="calcDisplay" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="شاشة الآلة الحاسبة"><output id="calcOutput">جاهزة</output></div><div class="calc-keys">'+["C","⌫","(",")","÷","sin","cos","tan","√","×","7","8","9","log","−","4","5","6","ln","+","1","2","3","^","%","0",".","π","DEG","="].map(k=>'<button type="button" class="calc-key '+(["C","⌫"].includes(k)?"clear":["÷","×","−","+","^","%"].includes(k)?"operator":["sin","cos","tan","√","log","ln","π","DEG"].includes(k)?"function":k==="="?"equal":"")+'" data-calc="'+k+'">'+k+'</button>').join("")+'</div><p class="helper-text">استخدم لوحة المفاتيح أو الأزرار. زر DEG يبدّل إلى RAD والعكس.</p></section>';
 angleMode="DEG";$("angleModeLabel").textContent=angleMode;
 $("pageContent").querySelectorAll("[data-calc]").forEach(btn=>btn.addEventListener("click",()=>calculatorKey(btn.dataset.calc)));
 $("calcDisplay").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key==="="){e.preventDefault();calculate()}else if(e.key==="Escape"){$("calcDisplay").value="";$("calcOutput").textContent="تم المسح"}});
}
function calculatorKey(key){
 const display=$("calcDisplay"),out=$("calcOutput");
 if(key==="C"){display.value="";out.textContent="تم المسح";return}
 if(key==="⌫"){display.value=display.value.slice(0,-1);return}
 if(key==="="){calculate();return}
 if(key==="DEG"){angleMode=angleMode==="DEG"?"RAD":"DEG";$("angleModeLabel").textContent=angleMode;out.textContent="وضع الزوايا: "+angleMode;return}
 if(key==="√"){display.value+="sqrt(";return}
 if(["sin","cos","tan","log","ln"].includes(key)){display.value+=key+"(";return}
 display.value+=key;display.focus();
}
function evaluateExpression(expression){
 const source=String(expression||"").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/π/g,String(Math.PI));
 const tokens=source.match(/(?:sqrt|sin|cos|tan|log|ln|abs)|(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/%^]/g)||[];
 if(tokens.join("")!==source.replace(/\s+/g,""))throw Error("تحقق من صيغة العملية");
 let i=0;
 const primary=()=>{
  const t=tokens[i++];
  if(t==="("){const v=add();if(tokens[i++]!==")")throw Error("قوس غير مغلق");return v}
  if(t==="+"||t==="-"){const v=primary();return t==="-"?-v:v}
  if(["sqrt","sin","cos","tan","log","ln","abs"].includes(t)){
   let v;if(tokens[i]==="("){i++;v=add();if(tokens[i++]!==")")throw Error("قوس غير مغلق")}else v=primary();
   if(t==="sqrt"){if(v<0)throw Error("الجذر لعدد سالب غير حقيقي");return Math.sqrt(v)}
   if(t==="log"){if(v<=0)throw Error("اللوغاريتم يتطلب عددًا موجبًا");return Math.log10(v)}
   if(t==="ln"){if(v<=0)throw Error("اللوغاريتم الطبيعي يتطلب عددًا موجبًا");return Math.log(v)}
   if(t==="abs")return Math.abs(v);
   const angle=angleMode==="DEG"?v*Math.PI/180:v;
   if(t==="tan"&&Math.abs(Math.cos(angle))<1e-12)throw Error("قيمة الظل غير معرّفة");
   return t==="sin"?Math.sin(angle):t==="cos"?Math.cos(angle):Math.tan(angle);
  }
  if(t===undefined||!(/^\d/.test(t)||/^\./.test(t)))throw Error("عملية غير مكتملة");
  return Number(t);
 };
 const power=()=>{let v=primary();if(tokens[i]==="^"){i++;v=Math.pow(v,power())}return v};
 const multiply=()=>{let v=power();while(["*","/","%"].includes(tokens[i])){const op=tokens[i++],n=power();if((op==="/"||op==="%")&&n===0)throw Error("لا يمكن القسمة على صفر");v=op==="*"?v*n:op==="/"?v/n:v%n}return v};
 const add=()=>{let v=multiply();while(tokens[i]==="+"||tokens[i]==="-"){const op=tokens[i++],n=multiply();v=op==="+"?v+n:v-n}return v};
 const result=add();if(i!==tokens.length||!Number.isFinite(result))throw Error("عملية غير صالحة");return Number(result.toPrecision(12));
}
function calculate(){try{const result=evaluateExpression($("calcDisplay").value);$("calcDisplay").value=String(result);$("calcOutput").textContent="= "+result+" · "+angleMode;$("calcOutput").classList.remove("error")}catch(error){$("calcOutput").textContent=error.message;$("calcOutput").classList.add("error")}}
function calendarPage(){
 const key="wbf_teacher_schedule_"+(account.id||account.username);
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch(e){return []}};
 $("pageContent").innerHTML=heading("مواعيدي","سجل مواعيدك الشخصية على هذا الجهاز.")+
 '<div class="content-grid"><section class="panel"><h3>إضافة موعد</h3><form id="scheduleForm"><label>عنوان الموعد</label><input id="scheduleTitle" maxlength="120" required placeholder="مثال: مراجعة الفصل"><label>التاريخ</label><input id="scheduleDate" type="date" required><label>الوقت (اختياري)</label><input id="scheduleTime" type="time"><div class="form-actions"><button class="primary-action" type="submit">حفظ الموعد</button></div></form><p class="helper-text">المواعيد محفوظة محليًا على الجهاز الحالي، وليست مشتركة بين الأجهزة.</p></section><section class="panel"><h3>جدول المواعيد</h3><div id="scheduleList" class="schedule-list"></div></section></div>';
 function paint(){const rows=read().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));$("scheduleList").innerHTML=rows.length?rows.map((x,i)=>'<article class="schedule-row"><div><b>'+esc(x.title)+'</b><div class="data-meta">'+esc(x.date)+' '+esc(x.time||"")+'</div></div><button class="danger-action" type="button" data-remove-event="'+i+'">حذف</button></article>').join(""):empty("لا توجد مواعيد محفوظة.");$("scheduleList").querySelectorAll("[data-remove-event]").forEach(btn=>btn.addEventListener("click",()=>{const all=read().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));all.splice(Number(btn.dataset.removeEvent),1);localStorage.setItem(key,JSON.stringify(all));paint()}))}
 $("scheduleForm").addEventListener("submit",e=>{e.preventDefault();const rows=read();rows.push({title:$("scheduleTitle").value.trim(),date:$("scheduleDate").value,time:$("scheduleTime").value});localStorage.setItem(key,JSON.stringify(rows));$("scheduleForm").reset();paint()});paint();
}
function aboutPage(){
 $("pageContent").innerHTML=heading("عن منظومة WBF","نحن نبني المستقبل")+
 '<section class="panel about-panel"><span class="eyebrow-small">رسالة من المؤسس</span><h2>أهلاً بيكم يا شباب</h2><p>ازيكم يا شباب أنا خالد من فصل 1/1 ورئيس اتحاد الطلبة بمدرسة روافع القصير الثانوية المشتركة ومؤسس وصاحب منظومة WBF</p><div class="contact-actions"><a href="https://wa.me/201120663404" target="_blank" rel="noopener">التواصل عبر واتساب</a><a class="phone" href="tel:01120663404">الاتصال بالمؤسس</a></div></section>';
}
function startClock(){const tick=()=>{$("footerClock").textContent=new Date().toLocaleString("ar-EG",{weekday:"short",hour:"2-digit",minute:"2-digit"})};tick();clearInterval(clockTimer);clockTimer=setInterval(tick,30000)}
$("loginForm").addEventListener("submit",login);
$("logoutButton").addEventListener("click",logout);
$("mainNav").addEventListener("click",e=>{const btn=e.target.closest("[data-page]");if(btn)setPage(btn.dataset.page)});
$("classSelect").addEventListener("change",async e=>{activeClass=e.target.value;await refreshNotifications();if(currentPage==="home"||currentPage==="announcements"||currentPage==="messages"||currentPage==="exams"||currentPage==="files")setPage(currentPage)});
$("menuToggle").addEventListener("click",()=>{$("sidebar").classList.add("open");$("sidebarShade").hidden=false});
$("sidebarShade").addEventListener("click",()=>{$("sidebar").classList.remove("open");$("sidebarShade").hidden=true});
$("bellButton").addEventListener("click",toggleNotifications);
$("closeNotifications").addEventListener("click",toggleNotifications);

let teacherAiMessages=[];let teacherAiErrorMessage="";let teacherAiBusy=false;let teacherAiAbortController=null;
async function streamWbfAI(messages,onText,signal){
 const response=await fetch(API+"/api/ai/chat",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({messages,stream:true}),signal});
 if(!response.ok){const data=await response.json().catch(()=>({}));throw Error(data.error||"تعذر تشغيل WBF AI ("+response.status+").")}
 if(!response.body||typeof response.body.getReader!=="function")throw Error("المتصفح لا يدعم عرض الرد المباشر.");
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer="",answer="";
 const readLine=line=>{if(!line.startsWith("data:"))return;const raw=line.slice(5).trim();if(!raw||raw==="[DONE]")return;let data;try{data=JSON.parse(raw)}catch(e){return}const part=typeof data.response==="string"?data.response:typeof data.text==="string"?data.text:"";if(part){answer+=part;onText(answer)}};
 while(true){const item=await reader.read();buffer+=decoder.decode(item.value||new Uint8Array(),{stream:!item.done});const lines=buffer.split(/\r?\n/);buffer=lines.pop()||"";lines.forEach(readLine);if(item.done){if(buffer)readLine(buffer);break}}
 return answer;
}

function aiPage(){
 $("pageContent").innerHTML=heading("WBF AI","مساعد ذكي يساعدك في الشرح والتحضير وصناعة الأفكار.")+
 '<section class="wbf-ai-shell"><header class="wbf-ai-welcome"><div class="wbf-ai-orb">AI</div><div><b>أهلاً بك في WBF AI</b><p>حضّر شرحًا أو سؤالًا أو نشاطًا تعليميًا في دقائق.</p></div><button type="button" id="wbfAiClear" class="wbf-ai-clear">محادثة جديدة</button></header><div id="wbfAiMessages" class="wbf-ai-messages"></div><div id="wbfAiError" class="wbf-ai-error" role="status"></div><form id="wbfAiForm" class="wbf-ai-compose"><textarea id="wbfAiInput" rows="1" maxlength="5000" placeholder="اكتب طلبك هنا..." required></textarea><button id="wbfAiStop" class="wbf-ai-stop" type="button" hidden>إيقاف</button><button id="wbfAiSend" type="submit">إرسال</button></form><div class="wbf-ai-footnote">راجع الأسئلة والإجابات قبل استخدامها في التقييمات أو المواد الدراسية.</div></section>';
 $("wbfAiError").textContent=teacherAiErrorMessage;$("wbfAiSend").disabled=teacherAiBusy;$("wbfAiStop").hidden=!teacherAiBusy;
 const list=$("wbfAiMessages");
 if(!teacherAiMessages.length){const welcome=document.createElement("div");welcome.className="wbf-ai-bubble assistant";welcome.textContent="أهلاً يا أستاذ! أقدر أساعدك في تبسيط الدروس، إعداد أمثلة وأسئلة تدريبية، وتجهيز مراجعات للطلاب.";list.appendChild(welcome);
  const prompts=document.createElement("div");prompts.className="wbf-ai-prompts";["جهّز لي أسئلة على درس","بسّط شرح مفهوم صعب","اعمل خطة مراجعة قصيرة"].forEach(label=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=()=>{$("wbfAiInput").value=label;$("wbfAiInput").focus()};prompts.appendChild(b)});list.appendChild(prompts)}
 teacherAiMessages.forEach((m,i)=>{const el=document.createElement("div");el.className="wbf-ai-bubble "+m.role;el.dataset.aiIndex=String(i);if(teacherAiBusy&&i===teacherAiMessages.length-1&&m.role==="assistant")el.classList.add("is-streaming");el.textContent=m.content;list.appendChild(el)});list.scrollTop=list.scrollHeight;
 $("wbfAiClear").onclick=()=>{if(teacherAiAbortController)teacherAiAbortController.abort();teacherAiAbortController=null;teacherAiBusy=false;teacherAiMessages=[];aiPage()};
 $("wbfAiStop").onclick=()=>teacherAiAbortController?.abort();
 $("wbfAiForm").addEventListener("submit",sendTeacherAiMessage);
}
async function sendTeacherAiMessage(e){
 e.preventDefault();const input=$("wbfAiInput"),content=input.value.trim();if(!content||teacherAiBusy)return;
 teacherAiMessages.push({role:"user",content},{role:"assistant",content:""});const answerIndex=teacherAiMessages.length-1;input.value="";teacherAiErrorMessage="";teacherAiBusy=true;aiPage();
 const bubble=$("wbfAiMessages")?.querySelector('[data-ai-index="'+answerIndex+'"]');teacherAiAbortController=new AbortController();
 try{const answer=await streamWbfAI(teacherAiMessages.slice(-12),text=>{teacherAiMessages[answerIndex].content=text;if(bubble){bubble.textContent=text;$("wbfAiMessages").scrollTop=$("wbfAiMessages").scrollHeight}},teacherAiAbortController.signal);if(!answer.trim())throw Error("المساعد لم يُرجع إجابة واضحة.");teacherAiMessages[answerIndex].content=answer}
 catch(err){if(err.name==="AbortError"){if(!teacherAiMessages[answerIndex].content)teacherAiMessages[answerIndex].content="تم إيقاف الرد."}else{teacherAiMessages.pop();teacherAiErrorMessage=err.message||"تعذر الاتصال بالمساعد."}}
 finally{teacherAiBusy=false;teacherAiAbortController=null;aiPage()}
}

})();