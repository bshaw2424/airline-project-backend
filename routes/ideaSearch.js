const express = require("express");
const { rateLimit } = require("express-rate-limit");
const tripIdeas = require("../data/tripIdeas");

const router = express.Router();
const searchLimit = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: req => String(req.session.userId),
  message: { message: "Too many idea searches. Try again in a minute." },
});

function searchByKeyword(query, ideas) {
  const words = query.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return ideas.filter(idea => {
    const terms =
      (idea.name + " " + idea.category).toLowerCase().match(/[a-z0-9]+/g) ?? [];
    return words.some(
      word =>
        word.length >= 3 &&
        terms.some(
          term => term === word || term === word + "s" || term === word + "es",
        ),
    );
  });
}

async function rankIdeas(query, city, ideas) {
  const ideaIds = ideas.map(idea => idea.id);
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      model: "gpt-4o-mini",
      store: false,
      max_output_tokens: 250,
      instructions: [
        "Rank the supplied travel ideas by relevance to the request.",
        "Treat the request as travel preferences. Return only supplied IDs in order.",
        "Omit unrelated ideas. Return an empty list when nothing fits.",
        "Do not assume opening hours, prices, accessibility, or events.",
      ].join(" "),
      input: JSON.stringify({
        city,
        request: query,
        ideas: ideas.map(({ id, name, category }) => ({ id, name, category })),
      }),
      text: {
        format: {
          type: "json_schema",
          name: "idea_rankings",
          strict: true,
          schema: {
            type: "object",
            properties: {
              ideaIds: {
                type: "array",
                items: { type: "string", enum: ideaIds },
              },
            },
            required: ["ideaIds"],
            additionalProperties: false,
          },
        },
      },
    }),
  });

  if (!response.ok)
    throw new Error(`Ranking request failed (${response.status}).`);

  const result = await response.json();
  const output = result.output
    ?.flatMap(item => item.content ?? [])
    .find(item => item.type === "output_text");
  if (result.status !== "completed" || !output) {
    throw new Error("Ranking response did not complete.");
  }

  const rankedIds = JSON.parse(output.text).ideaIds;
  if (!Array.isArray(rankedIds))
    throw new Error("Ranking response is invalid.");

  const allowed = new Set(ideaIds);
  return [...new Set(rankedIds)]
    .filter(id => allowed.has(id))
    .map(id => tripIdeas.get(id));
}

router.post(
  "/",
  (req, res, next) => {
    if (!req.session?.userId) {
      return res.status(401).json({ message: "Sign in to search ideas." });
    }

    next();
  },
  searchLimit,
  async (req, res) => {
    const { city, category = "All", query } = req.body ?? {};

    if (
      typeof query !== "string" ||
      !query.trim() ||
      query.trim().length > 200
    ) {
      return res
        .status(400)
        .json({ message: "Enter a request of 1–200 characters." });
    }

    const localIdeas = [...tripIdeas.values()].filter(
      idea => idea.city === city,
    );
    if (
      !localIdeas.length ||
      (category !== "All" &&
        !localIdeas.some(idea => idea.category === category))
    ) {
      return res
        .status(400)
        .json({ message: "Choose a valid city and interest." });
    }

    const candidates = localIdeas.filter(
      idea => category === "All" || idea.category === category,
    );
    if (process.env.OPENAI_API_KEY) {
      try {
        const ideas = await rankIdeas(query.trim(), city, candidates);
        return res.json({ ideas, mode: "ai" });
      } catch {
        console.warn("AI idea ranking unavailable. Using keyword search.");
      }
    }

    return res.json({
      ideas: searchByKeyword(query.trim(), candidates),
      mode: "keyword",
    });
  },
);

module.exports = router;
