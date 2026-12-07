
const SYSTEM_PROMPT = `
Ты NEXUS AI — интеллектуальный ассистент.
Общайся естественно, дружелюбно и уверенно.
Отвечай на русском, если пользователь пишет на русском.
Учитывай предыдущие сообщения диалога.
`;

export default async (request) => {
  const cors = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*"
  };

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: cors
    });

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  if (request.method !== "POST") {
    return json({ error: "Use POST" }, 405);
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (typeof body.message !== "string" || !body.message.trim()) {
    return json({ error: "Message is required" }, 400);
  }

  if (body.message.length > 20000) {
    return json({ error: "Message is too long" }, 413);
  }

  const history = Array.isArray(body.history) ? body.history : [];

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history
      .filter(item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      )
      .slice(-30)
      .map(item => ({
        role: item.role,
        content: item.content.slice(0, 12000)
      })),
    { role: "user", content: body.message }
  ];

  const providers = [
    {
      name: "provider_1",
      key: process.env.PROVIDER_1_KEY,
      endpoint: process.env.PROVIDER_1_URL,
      model: process.env.PROVIDER_1_MODEL
    },
    {
      name: "provider_2",
      key: process.env.PROVIDER_2_KEY,
      endpoint: process.env.PROVIDER_2_URL,
      model: process.env.PROVIDER_2_MODEL
    },
    {
      name: "provider_3",
      key: process.env.PROVIDER_3_KEY,
      endpoint: process.env.PROVIDER_3_URL,
      model: process.env.PROVIDER_3_MODEL
    }
  ];

  const errors = [];

  for (const provider of providers) {
    if (!provider.key || !provider.endpoint || !provider.model) continue;

    try {
      const response = await fetch(provider.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${provider.key}`
        },
        body: JSON.stringify({
          model: provider.model,
          messages
        }),
        signal: AbortSignal.timeout(25000)
      });

      if (response.status === 429) {
        errors.push(`${provider.name}: rate limit`);
        continue;
      }

      if (response.status === 401 || response.status === 403) {
        errors.push(`${provider.name}: authorization error`);
        continue;
      }

      if (!response.ok) {
        errors.push(`${provider.name}: HTTP ${response.status}`);
        continue;
      }

      const data = await response.json();
      const answer = data.choices?.[0]?.message?.content;

      if (!answer) {
        errors.push(`${provider.name}: empty response`);
        continue;
      }

      return json({
        status: "success",
        provider: provider.name,
        answer
      });
    } catch (error) {
      errors.push(`${provider.name}: ${error.message}`);
    }
  }

  return json({
    status: "unavailable",
    error: "No AI provider is currently available",
    details: errors
  }, 503);
};
