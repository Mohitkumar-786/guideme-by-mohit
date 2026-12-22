const CAREER_DB = [
  {
    title: "UI/UX & Product Designer",
    tagline: "Design intuitive apps, websites, and digital experiences.",
    whyItFits: "Combines visual creativity with problem-solving and empathy for users.",
    keySkills: ["Figma", "Wireframing", "User Research", "Design Systems"],
    nextSteps: ["Learn Figma basics", "Redesign 2 apps for a portfolio", "Explore B.Des or UX tracks"]
  },
  {
    title: "Game Narrative & Level Designer",
    tagline: "Craft compelling stories, quests, and interactive worlds.",
    whyItFits: "Great for imaginative thinkers who love storytelling and gaming.",
    keySkills: ["Storyboarding", "Worldbuilding", "Unity/Unreal Basics", "Scriptwriting"],
    nextSteps: ["Write a short branching story", "Analyze pacing in favorite games", "Build a small prototype"]
  },
  {
    title: "Full-Stack Web Developer",
    tagline: "Build modern web apps from front-end UI to cloud backends.",
    whyItFits: "Ideal for hands-on builders who enjoy seeing ideas go live fast.",
    keySkills: ["HTML/CSS/JS", "React or Tailwind", "APIs", "Git & Vercel"],
    nextSteps: ["Deploy a portfolio on Vercel", "Build 1 real tool with an API", "Ship small open-source projects"]
  },
  {
    title: "Motion Graphics & Video Editor",
    tagline: "Create high-impact reels, ads, and cinematic visual stories.",
    whyItFits: "Blends rhythm, storytelling, typography, and modern digital tools.",
    keySkills: ["Motion Editing", "Typography", "Sound Design", "Color Grading"],
    nextSteps: ["Edit 5 tight short-form videos", "Build a showreel", "Pitch creators or local brands"]
  },
  {
    title: "AI Prompt & Solutions Engineer",
    tagline: "Turn AI models into practical tools for businesses and students.",
    whyItFits: "Perfect for curious problem-solvers who love experimenting with tech.",
    keySkills: ["Prompt Engineering", "APIs & JSON", "Python/JS Basics", "Workflow Automation"],
    nextSteps: ["Build a mini AI app", "Document experiments on GitHub", "Test edge cases and latency"]
  },
  {
    title: "Brand Identity & Graphic Designer",
    tagline: "Shape memorable logos, visuals, and brand systems.",
    whyItFits: "Strong match for creative minds with an eye for layout and contrast.",
    keySkills: ["Vector Design", "Color Theory", "Typography", "Client Pitching"],
    nextSteps: ["Create 3 fictional brand kits", "Build clean mockups", "Pitch local brands with watermarked previews"]
  },
  {
    title: "Data Analyst & Visualizer",
    tagline: "Turn raw numbers into clear stories and smart decisions.",
    whyItFits: "Suits logical thinkers who enjoy spotting patterns and insights.",
    keySkills: ["Spreadsheets", "SQL", "Python", "Chart Storytelling"],
    nextSteps: ["Analyze a public dataset", "Build a clean dashboard", "Summarize findings clearly"]
  },
  {
    title: "Foley & Sound Designer",
    tagline: "Design immersive audio for films, games, and reels.",
    whyItFits: "Great for audio-focused creators who notice texture and mood.",
    keySkills: ["Audio Editing", "Field Recording", "Mixing", "SFX Layering"],
    nextSteps: ["Re-sound a 30s clip", "Build a personal SFX kit", "Collaborate with editors"]
  }
];

function getFallbackCareers(exclude = [], count = 5) {
  const blocked = new Set(
    (Array.isArray(exclude) ? exclude : []).map((x) => String(x).toLowerCase().trim())
  );
  const filtered = CAREER_DB.filter((c) => !blocked.has(c.title.toLowerCase().trim()));
  const pool = filtered.length >= count ? filtered : CAREER_DB;
  return pool.slice(0, count);
}

function extractJsonArray(rawText) {
  const cleaned = String(rawText || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  const slice = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
  const parsed = JSON.parse(slice);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Expected non-empty JSON array");
  }
  return parsed;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { stream = "", passion = "", hobby = "", exclude = [] } = req.body || {};
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(200).json({
      careers: getFallbackCareers(exclude, 5),
      fallback: true,
      reason: "missing_api_key"
    });
  }

  const prompt = [
    "You are GuideMe, an encouraging career advisor for Indian students.",
    `Suggest 5 unique, practical Indian career paths for stream "${stream || "Undecided"}", passion "${passion || "Exploring"}", hobby "${hobby || "General exploration"}".`,
    `Avoid these titles: ${Array.isArray(exclude) && exclude.length ? exclude.join(", ") : "none"}.`,
    "Return ONLY a JSON array of 5 objects with keys: title, tagline, whyItFits, keySkills (array), nextSteps (array)."
  ].join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.75
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    const careers = extractJsonArray(rawText).slice(0, 5);
    return res.status(200).json({ careers, fallback: false });
  } catch (_) {
    return res.status(200).json({
      careers: getFallbackCareers(exclude, 5),
      fallback: true,
      reason: "ai_fallback"
    });
  } finally {
    clearTimeout(timer);
  }
}
