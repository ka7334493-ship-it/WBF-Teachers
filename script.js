(() => {
"use strict";
const API=window.WBF_CONFIG?.API_URL||"", $=id=>document.getElementById(id);
let token="",account=null,questionCount=0,activeClass="",selectedTeacherRecipient="";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path,options={}){const headers={...(options.headers||{}),Authorization:"Bearer "+token};if(options.body)headers["Content-Type"]="application/json";const r=await fetch(API+path,{...options,headers});const d=(r.headers.get("content-type")||"").includes("application/json")?await r.json():null;if(!r.ok)throw Error(d?.error||"تعذر الاتصال بالخادم");return d}
function sound(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=window.__wbfAudioCtx||(window.__wbfAudioCtx=new C());if(c.state==="suspended")c.resume();const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type="sine";o.frequency.setValueAtTime(460,t);o.frequency.exponentialRampToValueAtTime(350,t+.08);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.03,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.1);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.11)}catch(e){}}
document.addEventListener("click",e=>{if(e.target.closest("button"))sound()});
function setError(s){$("err").textContent=s||""}
async function login(){setError("");if(!API)return setError("إعدادات الاتصال بالخادم غير موجودة.");const username=$("username").value.trim(),password=$("password").value;if(!username||!password)return setError("اكتب اسم المستخدم وكلمة المرور.");const b=$("login").querySelector("button");b.disabled=true;b.textContent="جارٍ تسجيل الدخول...";try{const r=await fetch(API+"/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username,password,role:"teacher"})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"بيانات الدخول غير صحيحة");if(!d.token||d.role!=="teacher")throw Error("تعذر التحقق من حساب المدرس");token=d.token;account={...(d.account||d),classes:d.classes||d.account?.classes||[d.class_id]};activeClass=account.classes[0]||account.class_id;$("login").hidden=true;$("dashboard").hidden=false;const name=account.display_name||d.name||username;$("welcome").textContent="أهلاً يا "+name;$("password").value="";$("teacherClassContext").innerHTML='<span>المادة: '+esc(account.subject||"غير محددة")+'</span><label>الفصل الحالي <select id="teacherClassSelect">'+account.classes.map(c=>'<option value="'+esc(c)+'">'+esc(({11:"1/1",12:"1/2",13:"1/3"})[c]||c)+'</option>').join("")+'</select></label>';$("teacherClassSelect").value=activeClass;$("teacherClassSelect").addEventListener("change",e=>{activeClass=e.target.value;if(window.currentTeacherSection)show(window.currentTeacherSection);refreshTeacherNotifications()});show("home");await refreshTeacherNotifications();clearInterval(window.teacherNotificationTimer);window.teacherNotificationTimer=setInterval(refreshTeacherNotifications,45000)}catch(e){setError(e.message)}finally{b.disabled=false;b.textContent="دخول المعلم"}}
function logout(){clearInterval(window.teacherNotificationTimer);token="";account=null;activeClass="";$("dashboard").hidden=true;$("login").hidden=false;setError("")}
let teacherNotifications=[];
function teacherSeenKey(){return "wbf_teacher_seen_"+(account?.id||"teacher")+"_"+activeClass}
async function refreshTeacherNotifications(){
 if(!token||!account)return;
 try{
  const [ad,md]=await Promise.all([api("/api/announcements?class_id=all"),api("/api/messages?class_id="+encodeURIComponent(activeClass))]);
  const textAds=(ad.announcements||[]).filter(a=>!a.image_url).map(a=>({...a,kind:"إعلان نصي",sortAt:a.created_at||""}));
  const incoming=(md.messages||[]).filter(m=>m.sender_id!==account.id).map(m=>({...m,title:"رسالة من "+(m.sender_name||"مستخدم"),kind:"رسالة",sortAt:m.created_at||""}));
  teacherNotifications=[...textAds,...incoming].sort((a,b)=>String(b.sortAt).localeCompare(String(a.sortAt)));
  const latest=teacherNotifications[0]?.id||teacherNotifications[0]?.created_at||"";
  const seen=localStorage.getItem(teacherSeenKey());
  const dot=$("teacherBellDot");if(dot)dot.hidden=!(latest&&latest!==seen);
  const list=$("teacherNotificationList");if(list)list.innerHTML=teacherNotifications.length?teacherNotifications.map(n=>'<article class="notice teacher-alert"><small>'+esc(n.kind)+'</small><b>'+esc(n.title||"")+'</b><p>'+esc(n.body||"")+'</p><small>'+esc(n.sender_name||"")+' · '+esc(n.created_at||"")+'</small></article>').join(""):'<p class="muted">لا توجد إشعارات جديدة.</p>';
 }catch(e){const list=$("teacherNotificationList");if(list)list.textContent="تعذر تحميل الإشعارات: "+e.message}
}
function toggleTeacherNotifications(){
 const panel=$("teacherNotificationPanel");if(!panel)return;panel.hidden=!panel.hidden;
 if(!panel.hidden){const latest=teacherNotifications[0]?.id||teacherNotifications[0]?.created_at||"";if(latest)localStorage.setItem(teacherSeenKey(),latest);const dot=$("teacherBellDot");if(dot)dot.hidden=true}
}
function heading(title,desc){return '<div class="section-heading"><h2>'+esc(title)+'</h2><p class="muted">'+esc(desc||"")+'</p></div>'}
function show(section){
 window.currentTeacherSection=section;const area=$("area");if(!area)return;
 const names={home:"الرئيسية",calculator:"الآلة الحاسبة",founder:"عن المؤسس",exam:"إنشاء امتحان",results:"النتائج",files:"ملفات الفصل",upload:"رفع ملفات للطلاب",messages:"الرسائل",announcements:"الإعلانات العامة",calendar:"الجدول والمواعيد"};
 const classLabel=({11:"1/1",12:"1/2",13:"1/3"})[activeClass]||activeClass;
 area.innerHTML=heading(names[section]||"مساحة المدرس",section==="home"?"مساحتك المهنية في منظومة WBF":"الفصل "+classLabel+" • "+(account.subject||""));
 if(section==="home")return homeView();
 if(section==="calculator")return calculatorView();
 if(section==="founder")return founderView();
 if(section==="exam")return examView();
 if(section==="results")return resultsView();
 if(section==="files")return filesView();
 if(section==="upload")return uploadView();
 if(section==="messages")return messagesView();
 if(section==="announcements")return announcementsView();
 if(section==="calendar")return calendarView();
}
async function homeView(){
 $("area").innerHTML=heading("أهلاً بك يا "+(account.display_name||"أستاذنا"),"بوابة المدرسين • الفصل الحالي "+(({11:"1/1",12:"1/2",13:"1/3"})[activeClass]||activeClass))+
 '<section class="teacher-marquee"><b>التنبيهات</b><div class="teacher-marquee-track">الإعلانات النصية والرسائل تجدها في جرس الإشعارات</div></section>'+
 '<div class="teacher-home-tools"><button type="button" class="panel teacher-tool" data-teacher-go="calculator"><b>الآلة الحاسبة</b><small>آلة علمية للحسابات</small></button><button type="button" class="panel teacher-tool" data-teacher-go="messages"><b>التواصل مع المستخدمين</b><small>مراسلة الطلاب والفصول</small></button><button type="button" class="panel teacher-tool" data-teacher-go="founder"><b>عن مؤسس WBF</b><small>تعرف على مؤسس المنظومة</small></button><button type="button" class="panel teacher-tool" data-teacher-go="upload"><b>رفع ملفات للطلاب</b><small>نشر ملفات المادة للفصل</small></button></div>'+
 '<div class="teacher-home-grid"><section class="panel"><h3>انشر إعلانًا عامًا</h3><form id="teacherHomeAnnouncement"><label>عنوان الإعلان</label><input id="teacherHomeTitle" maxlength="160"><label>نص الإعلان</label><textarea id="teacherHomeBody" rows="3" maxlength="3000"></textarea><label>صورة الإعلان (اختياري · حتى 5 ميجابايت)</label><input id="teacherHomeImage" type="file" accept="image/jpeg,image/png,image/webp"><button>نشر الإعلان للجميع</button><p id="teacherHomeAnnouncementMsg" class="notice"></p></form></section><section class="panel teacher-image-ad-panel"><h3>المساحة الإعلانية المصوّرة</h3><p class="muted">تظهر هنا البوسترات والصور المنشورة فقط.</p><div id="teacherHomeAnnouncements">جارٍ تحميل الإعلانات المصوّرة...</div></section></div>';
 $("area").querySelectorAll("[data-teacher-go]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.teacherGo)));
 $("teacherHomeAnnouncement").addEventListener("submit",async e=>{e.preventDefault();const msg=$("teacherHomeAnnouncementMsg");try{const title=$("teacherHomeTitle").value.trim(),body=$("teacherHomeBody").value.trim(),file=$("teacherHomeImage").files?.[0];if(!title&&!body&&!file)throw Error("اكتب نص الإعلان أو أرفق صورة.");let image_id=null;if(file){msg.textContent="جارٍ رفع الصورة...";image_id=await uploadTeacherAnnouncementImage(file)}await api("/api/announcements",{method:"POST",body:JSON.stringify({class_id:"all",title,body,image_id})});$("teacherHomeAnnouncement").reset();msg.textContent="تم نشر الإعلان للجميع.";await loadTeacherHomeAnnouncements();await refreshTeacherNotifications()}catch(err){msg.textContent=err.message}});
 await loadTeacherHomeAnnouncements();
}
async function uploadTeacherAnnouncementImage(file){if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size<1||file.size>5*1024*1024)throw Error("اختر صورة JPG أو PNG أو WEBP لا تتجاوز 5 ميجابايت.");const r=await fetch(API+"/api/announcements/image",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":file.type},body:file});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"تعذر رفع صورة الإعلان");return d.image_id}
async function loadTeacherAnnouncementImages(root){if(!root)return;for(const img of root.querySelectorAll("[data-announcement-image]")){if(img.dataset.loaded)continue;img.dataset.loaded="1";try{const r=await fetch(API+"/api/announcements/"+encodeURIComponent(img.dataset.announcementImage)+"/image",{headers:{Authorization:"Bearer "+token}});if(!r.ok)throw Error();img.src=URL.createObjectURL(await r.blob())}catch(e){img.remove()}}}
async function loadTeacherHomeAnnouncements(){
 const list=$("teacherHomeAnnouncements");
 try{
  const d=await api("/api/announcements?class_id=all"),rows=d.announcements||[],imageRows=rows.filter(a=>a.image_url).slice(0,10);
  if(list)list.innerHTML=imageRows.length?imageRows.map(a=>'<article class="notice teacher-announcement-card"><img class="teacher-announcement-poster" data-announcement-image="'+esc(a.id)+'" alt="صورة الإعلان" loading="lazy"><b>'+esc(a.title||"إعلان مصوّر")+'</b><small>نشره: '+esc(a.sender_name||(a.sender_role==="admin"?"قائد المنظومة":a.sender_role==="teacher"?"مدرس":"طالب"))+' · '+esc(a.created_at||"")+'</small>'+(a.sender_id===account.id?'<button type="button" class="secondary" data-home-delete-announcement="'+esc(a.id)+'">حذف إعلاني</button>':"")+'</article>').join(""):"لا توجد إعلانات مصوّرة حاليًا.";
  await loadTeacherAnnouncementImages(list);
  list?.querySelectorAll("[data-home-delete-announcement]").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm("حذف إعلانك؟"))return;try{await api("/api/announcements/"+encodeURIComponent(btn.dataset.homeDeleteAnnouncement),{method:"DELETE"});await loadTeacherHomeAnnouncements();await refreshTeacherNotifications()}catch(err){alert(err.message)}}));
 }catch(err){if(list)list.textContent=err.message||"تعذر تحميل الإعلانات المصوّرة الآن.";}
}

let calcAngleMode="DEG";
function calcEvaluate(expression){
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
   const angle=calcAngleMode==="DEG"?v*Math.PI/180:v;
   if(t==="tan"&&Math.abs(Math.cos(angle))<1e-12)throw Error("قيمة الظل غير معرّفة");
   return t==="sin"?Math.sin(angle):t==="cos"?Math.cos(angle):Math.tan(angle);
  }
  if(t===undefined||!(/^\d/.test(t)||/^\./.test(t)))throw Error("عملية غير مكتملة");
  return Number(t);
 };
 const power=()=>{let v=primary();if(tokens[i]==="^"){i++;v=Math.pow(v,power())}return v};
 const mul=()=>{let v=power();while(["*","/","%"].includes(tokens[i])){const op=tokens[i++],n=power();if((op==="/"||op==="%")&&n===0)throw Error("لا يمكن القسمة على صفر");v=op==="*"?v*n:op==="/"?v/n:v%n}return v};
 const add=()=>{let v=mul();while(tokens[i]==="+"||tokens[i]==="-"){const op=tokens[i++],n=mul();v=op==="+"?v+n:v-n}return v};
 const result=add();if(i!==tokens.length||!Number.isFinite(result))throw Error("عملية غير صالحة");return Number(result.toPrecision(12));
}
function calculatorMarkup(prefix){
 const keys=["C","⌫","(",")","sin","cos","tan","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","π","=","√","log","ln","^","%","DEG"];
 return '<section class="content-card calculator-pro" id="'+prefix+'Calc"><div class="calculator-screen"><small>WBF SCIENTIFIC CALCULATOR</small><input id="'+prefix+'CalcDisplay" inputmode="decimal" autocomplete="off" aria-label="شاشة الآلة الحاسبة" placeholder="0"><div id="'+prefix+'CalcStatus" aria-live="polite">جاهزة للحساب • DEG</div></div><div class="calculator-keys">'+keys.map(k=>'<button type="button" class="calc-key '+(k==="="?"calc-equals":["C","⌫"].includes(k)?"calc-special":["÷","×","−","+","%","^"].includes(k)?"calc-operator":["sin","cos","tan","√","log","ln","DEG"].includes(k)?"calc-function":"")+'" data-calc-key="'+k+'">'+k+'</button>').join("")+'</div><p class="helper">تدعم الجمع والطرح والضرب والقسمة والأقواس والنسبة المئوية والأسس والجذر والجيب وجيب التمام والظل واللوغاريتم. زر DEG يبدّل بين الدرجات والراديان.</p></section>';
}
function setupCalculator(prefix){
 const display=$(prefix+"CalcDisplay"),status=$(prefix+"CalcStatus"),root=$(prefix+"Calc");if(!display||!root)return;
 const run=()=>{try{const value=calcEvaluate(display.value);display.value=String(value);status.textContent="= "+value+" • "+calcAngleMode;status.dataset.error="";}catch(e){status.textContent=e.message;status.dataset.error="1"}};
 root.querySelectorAll("[data-calc-key]").forEach(btn=>btn.addEventListener("click",()=>{const k=btn.dataset.calcKey;if(k==="C"){display.value="";status.textContent="تم المسح • "+calcAngleMode;return}if(k==="⌫"){display.value=display.value.slice(0,-1);return}if(k==="="){run();return}if(k==="DEG"){calcAngleMode=calcAngleMode==="DEG"?"RAD":"DEG";status.textContent="وضع الزوايا: "+calcAngleMode;return}if(k==="√"){display.value+="sqrt(";return}if(["sin","cos","tan","log","ln"].includes(k)){display.value+=k+"(";return}display.value+=k;display.focus()}));
 display.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key==="="){e.preventDefault();run()}else if(e.key==="Escape"){display.value="";status.textContent="تم المسح"}});
}
function calculatorView(){$("area").insertAdjacentHTML("beforeend",calculatorMarkup("teacher"));setupCalculator("teacher")}

function founderView(){
 $("area").insertAdjacentHTML("beforeend",'<section class="panel founder-panel"><h3>أهلاً بيكم يا شباب</h3><p>ازيكم يا شباب أنا خالد من فصل 1/1 ورئيس اتحاد الطلبة بمدرسة روافع القصير الثانوية المشتركة ومؤسس وصاحب منظومة WBF.</p><div class="row"><a class="founder-link" href="https://wa.me/201120663404" target="_blank" rel="noopener">التواصل مع المؤسس عبر واتساب</a><a class="founder-link secondary" href="tel:01120663404">الاتصال بالمؤسس</a></div></section>');
}
function examView(){questionCount=0;$("area").insertAdjacentHTML("beforeend",'<form id="examForm"><label>عنوان الامتحان</label><input id="examTitle" required maxlength="160" placeholder="مثال: اختبار الوحدة الأولى"><div id="questions"></div><div class="row"><button type="button" class="secondary" onclick="addQuestion()">إضافة سؤال</button><button type="submit">نشر الامتحان</button></div><p id="examMsg" class="notice"></p></form>');addQuestion();$("examForm").addEventListener("submit",submitExam)}
function addQuestion(){questionCount++;const n=questionCount;const el=document.createElement("section");el.className="panel";el.innerHTML='<h3>السؤال '+n+'</h3><label>نص السؤال</label><input class="q-text" required maxlength="500" placeholder="اكتب السؤال"><div class="row">'+[0,1,2,3].map(i=>'<div><label>الاختيار '+(i+1)+'</label><input class="q-option" required maxlength="250"></div>').join("")+'</div><label>الإجابة الصحيحة</label><select class="q-correct"><option value="0">الاختيار الأول</option><option value="1">الاختيار الثاني</option><option value="2">الاختيار الثالث</option><option value="3">الاختيار الرابع</option></select>';el.dataset.number=n;$("questions").appendChild(el)}
async function submitExam(e){e.preventDefault();const questions=[...document.querySelectorAll("#questions .panel")].map(p=>({question:p.querySelector(".q-text").value.trim(),options:[...p.querySelectorAll(".q-option")].map(x=>x.value.trim()),correct:Number(p.querySelector(".q-correct").value)}));const msg=$("examMsg");if(!questions.length)return;try{const d=await api("/api/exams",{method:"POST",body:JSON.stringify({class_id:activeClass,title:$("examTitle").value.trim(),questions})});msg.textContent="تم نشر الامتحان بنجاح.";}catch(e){msg.textContent=e.message}}
async function resultsView(){const list=document.createElement("div");list.className="panel";list.textContent="جارٍ تحميل النتائج...";$("area").appendChild(list);try{const d=await api("/api/results");const rows=d.results||[];list.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الامتحان</th><th>الدرجة</th><th>التاريخ</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.display_name||"طالب")+'</td><td>'+esc(x.exam_title||"امتحان")+'</td><td>'+esc(x.score)+' / '+esc(x.total)+'</td><td>'+esc(x.created_at||"")+'</td></tr>').join("")+'</tbody></table></div>':'لا توجد نتائج مسجلة لامتحاناتك بعد.'}catch(e){list.textContent=e.message}}
async function announcementsView(){
 $("area").insertAdjacentHTML("beforeend",'<div class="teacher-two-column"><section class="panel"><h3>نشر إعلان عام</h3><form id="teacherAnnouncement"><label>عنوان الإعلان</label><input id="teacherAnnouncementTitle" maxlength="160"><label>نص الإعلان</label><textarea id="teacherAnnouncementBody" rows="4"></textarea><label>صورة الإعلان (اختياري)</label><input id="teacherAnnouncementImage" type="file" accept="image/jpeg,image/png,image/webp"><button>نشر الإعلان للجميع</button></form></section><section class="panel"><h3>الإعلانات المنشورة</h3><div id="teacherAnnouncementList">جارٍ تحميل الإعلانات...</div></section></div>');
 $("teacherAnnouncement").addEventListener("submit",async e=>{e.preventDefault();try{const title=$("teacherAnnouncementTitle").value.trim(),body=$("teacherAnnouncementBody").value.trim(),file=$("teacherAnnouncementImage").files?.[0];if(!title&&!body&&!file)throw Error("اكتب نص الإعلان أو أرفق صورة.");let image_id=null;if(file)image_id=await uploadTeacherAnnouncementImage(file);await api("/api/announcements",{method:"POST",body:JSON.stringify({class_id:"all",title,body,image_id})});$("teacherAnnouncement").reset();await loadTeacherAnnouncements();await refreshTeacherNotifications()}catch(err){alert(err.message)}});
 await loadTeacherAnnouncements();
}
async function loadTeacherAnnouncements(){
 const el=$("teacherAnnouncementList");if(!el)return;
 try{const d=await api("/api/announcements?class_id=all"),rows=d.announcements||[];
 el.innerHTML=rows.length?rows.map(a=>'<article class="notice">'+(a.image_url?'<img class="teacher-announcement-poster" data-announcement-image="'+esc(a.id)+'" alt="صورة الإعلان" loading="lazy">':"")+'<b>'+esc(a.title||"إعلان")+'</b><p>'+esc(a.body||"")+'</p><small>'+esc(a.sender_name||(a.sender_role==="admin"?"قائد المنظومة":a.sender_role==="teacher"?"مدرس":"طالب"))+' · '+esc(a.created_at||"")+'</small>'+(a.sender_id===account.id?'<button type="button" class="secondary" data-delete-announcement="'+esc(a.id)+'">حذف إعلاني</button>':"")+'</article>').join(""):"لا توجد إعلانات عامة.";
 await loadTeacherAnnouncementImages(el);
 el.querySelectorAll("[data-delete-announcement]").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm("حذف الإعلان الذي نشرته؟"))return;try{await api("/api/announcements/"+encodeURIComponent(btn.dataset.deleteAnnouncement),{method:"DELETE"});await loadTeacherAnnouncements()}catch(err){alert(err.message)}}));
 }catch(e){el.textContent=e.message}
}
async function uploadView(){
 const subject=account.subject||"";
 $("area").insertAdjacentHTML("beforeend",'<section class="panel"><h3>رفع ملف PDF للطلاب</h3><p class="muted">سيظهر الملف لطلاب الفصل المحدد في قائمة ملفات المادة.</p><form id="teacherUploadForm"><label>المادة</label><input id="teacherUploadSubject" value="'+esc(subject)+'" '+(subject?'readonly':'required')+'><label>التصنيف</label><select id="teacherUploadCategory"><option>كتب الوزارة</option><option>الأداء الصفي</option><option>الأداء المنزلي</option><option>الملخصات والمراجعة</option><option>الامتحانات</option></select><label>اسم الملف</label><input id="teacherUploadTitle" required maxlength="180"><label>ملف PDF (حتى 500 ميجابايت)</label><input id="teacherUploadFile" type="file" accept="application/pdf,.pdf" required><button id="teacherUploadStart">رفع الملف للفصل</button><div id="teacherUploadProgress" class="notice"></div></form></section>');
 $("teacherUploadForm").addEventListener("submit",uploadTeacherFile);
}
async function uploadTeacherFile(e){
 e.preventDefault();const file=$("teacherUploadFile").files?.[0],msg=$("teacherUploadProgress"),button=$("teacherUploadStart");
 if(!file)return msg.textContent="اختر ملف PDF.";
 if(!file.name.toLowerCase().endsWith(".pdf")||file.size<1||file.size>524288000)return msg.textContent="اختر ملف PDF صالحًا لا يتجاوز 500 ميجابايت.";
 const sig=new TextDecoder().decode(new Uint8Array(await file.slice(0,5).arrayBuffer()));if(sig!=="%PDF-")return msg.textContent="الملف المحدد ليس PDF صالحًا.";
 button.disabled=true;
 try{
  const init=await api("/api/files/init",{method:"POST",body:JSON.stringify({class_id:activeClass,subject:$("teacherUploadSubject").value.trim(),category:$("teacherUploadCategory").value,title:$("teacherUploadTitle").value.trim(),size:file.size,mime:"application/pdf"})});
  const partSize=Number(init.part_size),total=Math.ceil(file.size/partSize),parts=[];
  for(let n=1;n<=total;n++){const buffer=await file.slice((n-1)*partSize,Math.min(n*partSize,file.size)).arrayBuffer();const r=await api("/api/files/part",{method:"PUT",headers:{"X-Upload-Id":init.upload_id,"X-Part-Number":String(n),"Content-Type":"application/octet-stream"},body:buffer});if(!r.etag)throw Error("لم يتم تأكيد جزء الرفع "+n);parts.push({part_number:n,etag:r.etag});msg.textContent="تم رفع "+Math.round(n/total*100)+"%";}
  await api("/api/files/complete",{method:"POST",body:JSON.stringify({upload_id:init.upload_id,parts})});$("teacherUploadForm").reset();$("teacherUploadSubject").value=subject;msg.textContent="تم رفع الملف ونشره لطلاب الفصل.";
 }catch(err){msg.textContent=err.message}finally{button.disabled=false}
}
async function filesView(){const list=document.createElement("div");list.className="panel";list.textContent="جارٍ تحميل ملفات المادة...";$("area").appendChild(list);try{const d=await api("/api/files?class_id="+encodeURIComponent(activeClass));const files=d.files||[];const subjects=[...new Set(files.map(f=>f.subject).filter(Boolean))].sort();list.innerHTML=subjects.length?subjects.map(subject=>'<section class="teacher-subject-group"><h3>'+esc(subject)+'</h3>'+files.filter(f=>f.subject===subject).map(f=>'<article class="notice file-teacher"><b>'+esc(f.title)+'</b><p>'+esc(f.category)+'</p><button type="button" data-open-teacher-file="'+esc(f.id)+'">فتح الملف</button></article>').join("")+'</section>').join(""):'لا توجد ملفات منشورة لهذا الفصل حاليًا.';list.querySelectorAll("[data-open-teacher-file]").forEach(btn=>btn.addEventListener("click",()=>downloadTeacherFile(btn.dataset.openTeacherFile)))}catch(e){list.textContent=e.message}}
async function downloadTeacherFile(id){try{const r=await fetch(API+"/api/files/"+encodeURIComponent(id)+"/download",{headers:{Authorization:"Bearer "+token}});if(!r.ok)throw Error("تعذر فتح الملف");const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){alert(e.message)}}
async function messagesView(){
 selectedTeacherRecipient="";
 $("area").insertAdjacentHTML("beforeend",'<div class="teacher-two-column"><section class="panel"><h3>إرسال رسالة</h3><form id="teacherPeopleSearch"><label>البحث عن الطالب باسم المستخدم فقط</label><input id="teacherPeopleQuery" minlength="2" placeholder="اكتب اسم المستخدم"><button type="submit" class="secondary">بحث</button></form><div id="teacherPeopleResults"></div><p id="teacherMessageTarget" class="muted">المستلم: الفصل بالكامل</p><form id="teacherMessage"><label>رسالة إلى الفصل أو طالب محدد</label><textarea id="teacherMessageBody" rows="4" required placeholder="اكتب رسالة أو تنبيهًا للطلاب"></textarea><button>إرسال الرسالة</button><button type="button" class="secondary" id="teacherClearRecipient">إلغاء تحديد الطالب</button></form></section><section class="panel"><h3>رسائل الفصل الحالي</h3><div id="teacherMessages">جارٍ تحميل الرسائل...</div></section></div>');
 $("teacherMessage").addEventListener("submit",async e=>{e.preventDefault();try{await api("/api/messages",{method:"POST",body:JSON.stringify({class_id:activeClass,recipient_id:selectedTeacherRecipient||null,body:$("teacherMessageBody").value.trim()})});$("teacherMessageBody").value="";await loadTeacherMessages();await refreshTeacherNotifications()}catch(err){alert(err.message)}});
 $("teacherPeopleSearch").addEventListener("submit",searchTeacherPeople);
 $("teacherClearRecipient").addEventListener("click",()=>{selectedTeacherRecipient="";$("teacherMessageTarget").textContent="المستلم: الفصل بالكامل"});
 await loadTeacherMessages();
}
async function searchTeacherPeople(e){e.preventDefault();const q=$("teacherPeopleQuery").value.trim(),el=$("teacherPeopleResults");if(q.length<2){el.textContent="اكتب حرفين على الأقل.";return}el.textContent="جارٍ البحث...";try{const d=await api("/api/people?q="+encodeURIComponent(q)+"&class_id="+encodeURIComponent(activeClass));const rows=d.users||[];el.innerHTML=rows.length?rows.map(u=>'<button type="button" class="secondary" data-teacher-person="'+esc(u.id)+'">'+'@'+esc(u.username)+'</button>').join(" "):"لا توجد نتائج.";el.querySelectorAll("[data-teacher-person]").forEach(b=>b.addEventListener("click",()=>{selectedTeacherRecipient=b.dataset.teacherPerson;const u=rows.find(x=>x.id===selectedTeacherRecipient);$("teacherMessageTarget").textContent="المستلم: "+("@"+(u?.username||"الطالب"))}))}catch(err){el.textContent=err.message}}
async function loadTeacherMessages(){const el=$("teacherMessages");if(!el)return;try{const d=await api("/api/messages?class_id="+encodeURIComponent(activeClass));const rows=d.messages||[];el.innerHTML=rows.length?rows.map(m=>'<article class="notice"><b>'+esc(m.sender_name||(m.sender_id===account.id?"أنت":"رسالة بالفصل"))+'</b><small> @'+esc(m.sender_username||"")+'</small><p>'+esc(m.body)+'</p><small>'+esc(m.created_at||"")+'</small>'+((m.sender_id===account.id||m.recipient_id===account.id||m.recipient_id==null)?'<button type="button" class="secondary" data-delete-message="'+esc(m.id)+'">إخفاء الرسالة من حسابي</button>':"")+'</article>').join(""):'لا توجد رسائل حتى الآن.';el.querySelectorAll("[data-delete-message]").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm("إخفاء الرسالة من حسابك فقط؟"))return;try{await api("/api/messages/"+encodeURIComponent(btn.dataset.deleteMessage),{method:"DELETE"});await loadTeacherMessages()}catch(err){alert(err.message)}}))}catch(e){el.textContent=e.message}}
function calendarView(){const key="wbf_teacher_events_"+(account.id||account.username);const events=JSON.parse(localStorage.getItem(key)||"[]");$("area").insertAdjacentHTML("beforeend",'<div class="panel"><form id="eventForm"><label>عنوان الموعد</label><input id="eventTitle" required maxlength="100" placeholder="مثال: مراجعة قبل الامتحان"><label>التاريخ</label><input id="eventDate" type="date" required><button>إضافة إلى جدولي</button></form><div id="eventList"></div><p class="muted">المواعيد محفوظة محليًا على هذا الجهاز.</p></div>');function paint(){const a=JSON.parse(localStorage.getItem(key)||"[]");$("eventList").innerHTML=a.length?a.sort((x,y)=>x.date.localeCompare(y.date)).map((x,i)=>'<article class="notice"><b>'+esc(x.title)+'</b><span> • '+esc(x.date)+'</span> <button class="secondary" onclick="removeTeacherEvent('+i+')">حذف</button></article>').join(""):"لا توجد مواعيد بعد."}window.removeTeacherEvent=i=>{const a=JSON.parse(localStorage.getItem(key)||"[]");a.splice(i,1);localStorage.setItem(key,JSON.stringify(a));paint()};$("eventForm").addEventListener("submit",e=>{e.preventDefault();const a=JSON.parse(localStorage.getItem(key)||"[]");a.push({title:$("eventTitle").value.trim(),date:$("eventDate").value});localStorage.setItem(key,JSON.stringify(a));$("eventForm").reset();paint()});paint()}
function startClock(){let el=$("teacherClock");if(!el){el=document.createElement("div");el.id="teacherClock";el.className="clock";$("dashboard").querySelector(".hero")?.appendChild(el)}const tick=()=>{if(el)el.textContent=new Date().toLocaleString("ar-EG",{weekday:"long",hour:"2-digit",minute:"2-digit"})};tick();setInterval(tick,30000)}
const teacherSidebar=document.querySelector(".teacher-sidebar"),teacherShade=$("teacherShade");
function closeTeacherMenu(){teacherSidebar?.classList.remove("mobile-open");teacherShade?.classList.remove("show")}
$("teacherMenuToggle")?.addEventListener("click",()=>{teacherSidebar?.classList.toggle("mobile-open");teacherShade?.classList.toggle("show")});
teacherShade?.addEventListener("click",closeTeacherMenu);
$("teacherNav")?.addEventListener("click",e=>{if(e.target.closest("button"))closeTeacherMenu()});
window.login=login;window.logout=logout;window.show=show;window.toggleTeacherNotifications=toggleTeacherNotifications;window.addQuestion=addQuestion;window.downloadTeacherFile=downloadTeacherFile;
})();