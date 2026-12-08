const express = require("express");
const { rateLimit } = require("express-rate-limit");
const TripIdea = require("../models/TripIdea");

const router = express.Router();
const searchLimit = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: req => String(req.session.userId),
  message: { message: "Too many idea searches. Try again in a minute." },
});

// Search the catalog locally when AI ranking is disabled or unavailable.
function searchByKeyword(query, ideas) {
  const words = query.toLowerCase().match(/[a-z0-9]+/g) ?? [];

  return ideas.filter(idea => {
    const terms =
      [idea.name, idea.category, idea.description, ...(idea.tags ?? [])]
        .join(" ")
        .toLowerCase()
        .match(/[a-z0-9]+/g) ?? [];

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
  // The response schema limits the model to IDs from the filtered catalog.
  const ideasById = new Map(ideas.map(idea => [idea.id, idea]));
  const ideaIds = [...ideasById.keys()];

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
        "Treat an explicitly requested type of place as a requirement.",
        "For example, when the user asks for a beach, exclude parks and museums.",
        "Rank only ideas that fit. Return fewer results when appropriate, or none if nothing fits.",
        "Do not assume opening hours, prices, accessibility, or events.",
      ].join(" "),
      input: JSON.stringify({
        city,
        request: query,
        // Descriptions and tags help match activities and preferences.
        // Catalog entries can omit these fields until we add them.
        ideas: ideas.map(
          ({ id, name, category, description = "", tags = [] }) => ({
            id,
            name,
            category,
            description,
            tags,
          }),
        ),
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

  // Keep valid IDs in ranked order and resolve them to saveable catalog entries.
  return [...new Set(rankedIds)]
    .filter(id => ideasById.has(id))
    .map(id => ideasById.get(id));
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

    if (typeof city !== "string" || typeof category !== "string") {
      return res
        .status(400)
        .json({ message: "Choose a valid city and interest." });
    }

    let candidates;
    try {
      const filter = category === "All" ? { city } : { city, category };
      candidates = await TripIdea.list(filter);
    } catch (error) {
      console.error("Load idea search candidates error:", error);
      return res.status(500).json({ message: "Unable to search ideas." });
    }

    if (!candidates.length) {
      return res
        .status(400)
        .json({ message: "Choose a valid city and interest." });
    }

    // An exact place name can be matched locally without an AI request.
    const request = query.trim();
    const exactMatches = candidates.filter(
      idea => idea.name.trim().toLowerCase() === request.toLowerCase(),
    );

    if (exactMatches.length) {
      return res.json({ ideas: exactMatches, mode: "keyword" });
    }

    if (process.env.OPENAI_API_KEY) {
      try {
        const ideas = await rankIdeas(request, city, candidates);
        return res.json({ ideas, mode: "ai" });
      } catch {
        // Continue to keyword search if the AI request fails or times out.
        console.warn("AI idea ranking unavailable. Using keyword search.");
      }
    }

    return res.json({
      ideas: searchByKeyword(request, candidates),
      mode: "keyword",
    });
  },
);

module.exports = router;
