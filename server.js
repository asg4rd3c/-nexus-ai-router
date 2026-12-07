
import express from "express";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));

const PORT = process.env.PORT || 3000;

const providers = [
  {
    name: "provider_1",
    enabled: false,
    endpoint: "",
    apiKey: "",
    model: ""
  },
  {
    name: "provider_2",
    enabled: false,
    endpoint: "",
    apiKey: "",
    model: ""
  },
  {
    name: "provider_3",
    enabled: false,
    endpoint: "",
    apiKey: "",
    model: ""
  }
];

const unavailableUntil = new Map();

app.get("/", (req, res) => {
  res.json({
    name: "NEXUS AI Smart Router",
    status: "online",
    version: "1.0.0"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    server: "NEXUS AI Smart Router",
    providers: providers.filter(p => p.enabled).length
  });
});

app.post("/chat", async (req, res) => {
  const { message, history = [] } = req.body;

  if (!message || typeof message !== "string") {
    return res.status(400).json({
      error: "Message is required"
    });
  }

  const messages = [
    {
      role: "system",
      content: "Ты NEXUS AI — умный, дружелюбный ИИ-ассистент. Отвечай на русском языке, если пользователь пишет по-русски."
    },
    ...history,
    {
      role: "user",
      content: message
    }
  ];

  const errors = [];

  for (const provider of providers) {
    if (!provider.enabled || !provider.apiKey) continue;

    const blockedUntil = unavailableUntil.get(provider.name) || 0;

    if (Date.now() < blockedUntil) continue;

    try {
      const response = await fetch(provider.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${provider.apiKey}`
        },
        body: JSON.stringify({
          model: provider.model,
          messages
        }),
        signal: AbortSignal.timeout(30000)
      });

      if (response.status === 429) {
        unavailableUntil.set(
          provider.name,
          Date.now() + 60 * 60 * 1000
        );
        errors.push(`${provider.name}: rate limit`);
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

      return res.json({
        status: "success",
        provider: provider.name,
        answer
      });

    } catch (error) {
      unavailableUntil.set(
        provider.name,
        Date.now() + 60 * 1000
      );

      errors.push(`${provider.name}: ${error.message}`);
    }
  }

  return res.status(503).json({
    status: "unavailable",
    error: "All AI providers are currently unavailable",
    details: errors
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`NEXUS AI Router running on port ${PORT}`);
});
