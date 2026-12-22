const MENTOR_META = {
  mh: {
    name: "MA sir",
    role: "Career guidance & roadmaps",
    starter: "Share your stream, target exams, or roadmap questions and we can plan your next steps."
  },
  sakhsi: {
    name: "Sakhsi Mam",
    role: "Emotional support & stress relief",
    starter: "Take a breath—what has felt heaviest this week?"
  }
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { mentorId = "mh", message = "" } = req.body || {};
  const normalizedId = mentorId === "sakhsi" ? "sakhsi" : "mh";
  const mentor = MENTOR_META[normalizedId];
  const cleanMessage = String(message).trim();

  if (!cleanMessage) {
    return res.status(400).json({ error: "Message cannot be empty." });
  }

  const reply =
    normalizedId === "sakhsi"
      ? `I hear you. About "${cleanMessage}"—let's break it into one small, manageable step today.`
      : `Good question on "${cleanMessage}". Focus first on one practical skill or project you can finish this week, then review with ${mentor.name}.`;

  return res.status(200).json({
    ok: true,
    mentorId: normalizedId,
    mentorName: mentor.name,
    starter: mentor.starter,
    reply
  });
}
