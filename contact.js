(() => {
  const form = document.getElementById("group-contact-form");
  if (!form) return;
  const feedback = document.getElementById("group-contact-feedback");
  const submit = document.getElementById("group-contact-submit");
  const config = window.TEND_CONFIG || {};
  const client = window.supabase && config.supabaseUrl && config.supabaseAnonKey
    ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
  const say = (message, error = false) => {
    feedback.textContent = message;
    feedback.style.color = error ? "#c34848" : "#63718a";
  };
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const values = Object.fromEntries(new FormData(form).entries());
    if (String(values.website || "").trim()) {
      form.reset();
      say("문의가 접수됐어요. 내용을 확인한 뒤 답변드릴게요.");
      return;
    }
    if (!client) {
      say("문의 서비스를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.", true);
      return;
    }
    const payload = {
      sender_name: String(values.sender_name || "").trim(),
      sender_email: String(values.sender_email || "").trim(),
      category: String(values.category || "general"),
      subject: String(values.subject || "").trim(),
      message: String(values.message || "").trim(),
      status: "new"
    };
    if (payload.sender_name.length < 2 || payload.sender_email.length < 5 || payload.subject.length < 2 || payload.message.length < 10) {
      say("입력한 내용을 다시 확인해 주세요. 문의 내용은 10자 이상 입력해 주세요.", true);
      return;
    }
    submit.disabled = true;
    submit.innerHTML = "접수 중…";
    say("문의 내용을 전송하고 있어요.");
    try {
      const { data, error } = await client.from("group_inquiries").insert(payload).select("id").single();
      if (error) throw error;
      const { error: emailError, data: emailResult } = await client.functions.invoke("group-inquiry-email", {
        body: { action: "receipt", inquiry_id: data.id }
      });
      form.reset();
      if (emailError || emailResult?.error) {
        console.error("TEND GROUP receipt email failed:", emailError || emailResult?.error);
        say("문의는 정상적으로 접수됐어요. 다만 접수 확인 이메일 발송에 실패했어요. 답변은 입력하신 이메일로 보내드릴게요.", true);
      } else {
        say("문의가 접수됐어요. 입력하신 이메일로 접수 확인 메일을 보냈어요.");
      }
    } catch (error) {
      console.error("TEND GROUP inquiry submission failed:", error);
      say("문의 접수에 실패했어요. 잠시 후 다시 시도해 주세요.", true);
    } finally {
      submit.disabled = false;
      submit.innerHTML = '문의 보내기 <span class="btn-arrow">↗</span>';
    }
  });
})();