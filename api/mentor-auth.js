export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const { mentorId = "", passcode = "" } = req.body || {};
  const expectedMap = {
    mh: process.env.MENTOR_PASS_MA,
    sakhsi: process.env.MENTOR_PASS_SAKHSI
  };

  const expected = expectedMap[mentorId];
  if (!expected || !String(expected).trim()) {
    return res.status(500).json({ ok: false, error: "Mentor passcode is not configured on the server." });
  }

  if (String(passcode).trim() === String(expected).trim()) {
    return res.status(200).json({ ok: true, mentorId });
  }

  return res.status(401).json({ ok: false, error: "Incorrect passcode." });
}
