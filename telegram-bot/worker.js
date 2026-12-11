const APP_URL = "https://vyshe-app.ddavidkaa22822.workers.dev/";

const menu = {
  inline_keyboard: [
    [{ text: "Купить ВЫШЕ — 30 ДНЕЙ · 190 ₽", callback_data: "buy" }],
    [{ text: "О программе", callback_data: "about" }],
    [{ text: "Открыть приложение", url: APP_URL }],
    [{ text: "Поддержка", callback_data: "support" }]
  ]
};

async function callTelegram(env, method, data) {
  const r = await fetch("https://api.telegram.org/bot" + env.BOT_TOKEN + "/" + method, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data)
  });
  if (!r.ok) throw new Error("Telegram API error");
  return r.json();
}

async function send(env, chatId, text, reply_markup) {
  return callTelegram(env, "sendMessage", {
    chat_id: chatId, text, reply_markup, disable_web_page_preview: true
  });
}

async function processUpdate(u, env) {
  if (u.callback_query) {
    const q = u.callback_query;
    await callTelegram(env, "answerCallbackQuery", { callback_query_id: q.id });
    const id = q.message.chat.id;
    if (q.data === "about") {
      return send(env, id,
        "ВЫШЕ — 30 ДНЕЙ\n\nВнутри: мышление, самодисциплина, финансовая грамотность, знания и самообразование. Каждый день — короткая теория, практика и задание. Все 30 дней доступны сразу; рекомендуем проходить по порядку.\n\nСтоимость: 190 ₽.",
        menu);
    }
    if (q.data === "buy") {
      return send(env, id,
        "ВЫШЕ — 30 ДНЕЙ\nСтоимость: 190 ₽.\n\nОплата через ЮKassa пока настраивается. Сейчас заказ и списание средств не выполняются. Кнопка безопасной оплаты появится после подключения ЮKassa.",
        menu);
    }
    if (q.data === "support") {
      const contact = env.SUPPORT_URL;
      return contact
        ? send(env, id, "Связаться с поддержкой:", { inline_keyboard: [[{ text: "Написать", url: contact }]] })
        : send(env, id, "Контакт поддержки будет добавлен перед запуском. Не отправляйте сюда данные банковской карты или пароли.");
    }
  }

  const m = u.message;
  if (!m || !m.chat) return;
  const id = m.chat.id;
  const text = (m.text || "").trim();
  const cmd = text.split(/\s+/)[0].split("@")[0].toLowerCase();

  if (cmd === "/start") return send(env, id,
    "Добро пожаловать в ВЫШЕ.\n\nВЫШЕ — программа саморазвития на 30 дней: мышление, дисциплина, финансовая грамотность и самообразование. 30 дней практики и полезных заданий.\n\nСегодня выше, чем вчера.",
    menu);
  if (cmd === "/app") return send(env, id, "Открыть приложение ВЫШЕ:", {
    inline_keyboard: [[{ text: "Открыть приложение", url: APP_URL }]]
  });
  if (cmd === "/progress") return send(env, id, "Твой прогресс доступен в приложении ВЫШЕ.", {
    inline_keyboard: [[{ text: "Открыть приложение", url: APP_URL }]]
  });
  if (cmd === "/reminders") return send(env, id, "Настройка напоминаний появится в следующей версии бота.");
  if (cmd === "/help") return send(env, id,
    "Команды:\n/start — главное меню\n/app — приложение\n/progress — прогресс\n/reminders — напоминания\n/help — помощь\n/support — поддержка",
    menu);
  if (cmd === "/support") {
    const contact = env.SUPPORT_URL;
    return contact
      ? send(env, id, "Связаться с поддержкой:", { inline_keyboard: [[{ text: "Написать", url: contact }]] })
      : send(env, id, "Контакт поддержки будет добавлен перед запуском.");
  }
  if (text) return send(env, id, "Отправь /start, чтобы открыть меню.");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/")
      return new Response("VYSHE Telegram bot webhook is running.");
    if (request.method !== "POST" || url.pathname !== "/telegram")
      return new Response("Not found", { status: 404 });
    if (!env.BOT_TOKEN) return new Response("BOT_TOKEN secret is missing", { status: 500 });
    if (env.WEBHOOK_SECRET &&
        request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET)
      return new Response("Unauthorized", { status: 401 });
    try {
      await processUpdate(await request.json(), env);
      return new Response("OK");
    } catch {
      return new Response("Webhook error", { status: 500 });
    }
  }
};
