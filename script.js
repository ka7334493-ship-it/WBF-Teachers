// WBF Teachers - fixed login script
(() => {
  "use strict";

  const API = window.WBF_CONFIG?.API_URL;
  let token = "";
  let account = null;

  const $ = (id) => document.getElementById(id);

  function setError(message) {
    const el = $("err");
    if (el) el.textContent = message || "";
  }

  function getAccount(data) {
    return data.account || data.user || data.profile || data;
  }

  async function login() {
    setError("");

    if (!API) {
      setError("إعدادات الاتصال بالخادم غير موجودة.");
      return;
    }

    const username = $("username")?.value.trim();
    const password = $("password")?.value;

    if (!username || !password) {
      setError("اكتب اسم المستخدم وكلمة المرور.");
      return;
    }

    const button = $("login")?.querySelector("button");

    if (button) {
      button.disabled = true;
      button.textContent = "جارٍ تسجيل الدخول...";
    }

    try {
      const response = await fetch(`${API}/api/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          username,
          password,
          role: "teacher"
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "خطأ في بيانات التسجيل."
        );
      }

      if (!data.token) {
        throw new Error(
          data.error || "الخادم لم يُرجع رمز تسجيل الدخول."
        );
      }

      token = data.token;
      account = getAccount(data);

      $("login").hidden = true;
      $("dashboard").hidden = false;

      const name =
        account.display_name ||
        account.name ||
        account.full_name ||
        username;

      $("welcome").textContent = `أهلاً يا ${name}`;
      $("password").value = "";

    } catch (error) {
      setError(error.message || "تعذر الاتصال بالخادم.");

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "دخول المعلم";
      }
    }
  }

  function logout() {
    token = "";
    account = null;

    $("dashboard").hidden = true;
    $("login").hidden = false;

    setError("");
  }

  function show(section) {
    const names = {
      exam: "إنشاء امتحان",
      results: "النتائج",
      files: "ملفات المادة",
      messages: "الرسائل",
      calendar: "الجدول والمواعيد"
    };

    const area = $("area");
    if (!area) return;

    const title = names[section] || "مساحة المدرس";

    area.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = title;

    const message = document.createElement("p");
    message.className = "muted";
    message.textContent =
      "تم فتح القسم. ربط أدوات هذا القسم بالخادم سيتم تفعيله بعد استكمال واجهته.";

    area.append(heading, message);
  }

  window.login = login;
  window.logout = logout;
  window.show = show;

})();
