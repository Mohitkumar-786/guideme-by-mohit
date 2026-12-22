// 1. Zero-dependency Web Audio SFX
const GuideMeSFX = (() => {
  let ctx = null;
  let muted = false;
  try {
    muted = localStorage.getItem("guideme_sfx_muted") === "1";
  } catch (_) {}

  function ensureCtx() {
    if (muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, duration = 0.08, type = "sine", gainVal = 0.05) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    click: () => tone(520, 0.05, "triangle", 0.04),
    step: () => {
      tone(620, 0.06, "sine", 0.04);
      setTimeout(() => tone(780, 0.07, "sine", 0.03), 45);
    },
    success: () => {
      [523.25, 659.25, 783.99, 987.77].forEach((f, i) =>
        setTimeout(() => tone(f, 0.16, "triangle", 0.035), i * 55)
      );
    },
    send: () => tone(680, 0.07, "sine", 0.045),
    isMuted: () => muted,
    setMuted: (v) => {
      muted = Boolean(v);
      try {
        localStorage.setItem("guideme_sfx_muted", muted ? "1" : "0");
      } catch (_) {}
    }
  };
})();

function syncMuteLabels() {
  const label = GuideMeSFX.isMuted() ? "SFX Off" : "SFX On";
  const a = document.getElementById("sfxToggleBtn");
  const b = document.getElementById("sfxToggleBtnMobile");
  if (a) a.textContent = label;
  if (b) b.textContent = label;
}

function toggleMuteUI() {
  GuideMeSFX.setMuted(!GuideMeSFX.isMuted());
  syncMuteLabels();
  if (!GuideMeSFX.isMuted()) GuideMeSFX.click();
}
syncMuteLabels();

// 2. Scrollable Particle Network Background
(() => {
  const canvas = document.getElementById("bgParticles");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const colors = ["rgba(0,80,122,0.34)", "rgba(0,130,196,0.3)", "rgba(45,212,191,0.34)"];
  let width = 0;
  let height = 0;
  let particles = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(document.documentElement.scrollWidth, window.innerWidth);
    height = Math.max(document.documentElement.scrollHeight, window.innerHeight);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.max(32, Math.min(140, Math.floor((width * height) / 28000)));
    if (particles.length < targetCount) {
      for (let i = particles.length; i < targetCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45,
          r: 2 + Math.random() * 2.5,
          color: colors[i % colors.length]
        });
      }
    } else if (particles.length > targetCount) {
      particles.length = targetCount;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!reducedMotion) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (dist < 130) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(0,80,122,${(1 - dist / 130) * 0.16})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    if (!reducedMotion) requestAnimationFrame(draw);
  }

  resize();
  draw();
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(document.body);
})();

// 3. Navigation & Career Wizard State
let careerProfile = { stream: "", passion: "", hobby: "" };
let shownCareerTitles = [];
let selectedCareerIndex = 0;
let currentCareers = [];
let activeMentorId = "mh";

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """)
    .replace(/'/g, "'");
}

function toggleMobileMenu() {
  document.getElementById("mobileMenu").classList.toggle("hidden");
}

function closeAllOverlays() {
  document.querySelectorAll(".overlay-screen").forEach((el) => el.classList.remove("active"));
}

function openCareerFinder() {
  closeAllOverlays();
  document.getElementById("careerFinderView").classList.add("active");
  goToWizardStep(1);
}

function goToWizardStep(step) {
  if (step > 1) {
    const streamEl = document.getElementById("cfStream");
    if (streamEl && !streamEl.value.trim()) {
      streamEl.reportValidity();
      return;
    }
  }
  [1, 2, 3].forEach((n) => {
    document.getElementById("cfStep" + n).classList.toggle("hidden", n !== step);
    const pill = document.getElementById("pill" + n);
    pill.className =
      n <= step
        ? "h-3.5 w-10 rounded-full bg-[#002438] border-2 border-[#002438]"
        : "h-3.5 w-10 rounded-full bg-white border-2 border-[#002438]";
  });
  document.getElementById("cfProgressBar").style.width = step * 33.33 + "%";
}

function skipHobbyAndSubmit() {
  const hobbyEl = document.getElementById("cfHobby");
  if (hobbyEl && !hobbyEl.value.trim()) {
    hobbyEl.value = "General exploration";
  }
  GuideMeSFX.step();
  document.getElementById("careerFinderForm")?.requestSubmit();
}

function resetCareerFinder() {
  document.getElementById("careerFinderForm").classList.remove("hidden");
  document.getElementById("cfLoadingSkeleton").classList.add("hidden");
  document.getElementById("cfResultsWrap").classList.add("hidden");
  document.getElementById("cfFindAnotherBtn").classList.add("hidden");
  shownCareerTitles = [];
  currentCareers = [];
  goToWizardStep(1);
}

async function fetchCareersFromBackend(payload) {
  const res = await fetch("/api/career-ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Backend request failed");
  const data = await res.json();
  return Array.isArray(data.careers) ? data.careers : [];
}

async function handleCareerSubmit(event) {
  event.preventDefault();
  careerProfile = {
    stream: document.getElementById("cfStream").value.trim(),
    passion: document.getElementById("cfPassion").value.trim() || "Exploring",
    hobby: document.getElementById("cfHobby").value.trim() || "General exploration"
  };
  shownCareerTitles = [];

  document.getElementById("careerFinderForm").classList.add("hidden");
  document.getElementById("cfResultsWrap").classList.add("hidden");
  document.getElementById("cfFindAnotherBtn").classList.add("hidden");
  document.getElementById("cfLoadingSkeleton").classList.remove("hidden");

  const submitBtn = document.getElementById("cfSubmitBtn");
  submitBtn.disabled = true;

  try {
    const list = await fetchCareersFromBackend({ ...careerProfile, exclude: [] });
    currentCareers = list;
    shownCareerTitles = list.map((c) => c.title);
    selectedCareerIndex = 0;
    renderCareerRoadmap();
    GuideMeSFX.success();
  } catch (_) {
    alert("Unable to load careers right now. Please try again.");
    resetCareerFinder();
  } finally {
    submitBtn.disabled = false;
    document.getElementById("cfLoadingSkeleton").classList.add("hidden");
  }
}

async function loadMoreCareers() {
  const btn = document.getElementById("cfLoadMoreBtn");
  const grid = document.getElementById("cfGrid");
  btn.disabled = true;

  const skeletons = Array.from({ length: 3 }, () => {
    const div = document.createElement("div");
    div.className = "skeleton-card cf-more-skeleton space-y-3";
    div.setAttribute("aria-hidden", "true");
    div.innerHTML =
      '<div class="skeleton-block h-5 w-2/3"></div><div class="skeleton-block h-4 w-full"></div><div class="skeleton-block h-14 w-full"></div>';
    return div;
  });
  skeletons.forEach((s) => grid.appendChild(s));

  try {
    const more = await fetchCareersFromBackend({
      ...careerProfile,
      exclude: shownCareerTitles
    });
    more.forEach((item) => {
      if (item && item.title && !shownCareerTitles.includes(item.title)) {
        shownCareerTitles.push(item.title);
        currentCareers.push(item);
      }
    });
    renderCareerRoadmap();
    GuideMeSFX.success();
  } catch (_) {
    grid.querySelectorAll(".cf-more-skeleton").forEach((s) => s.remove());
    alert("Could not fetch more careers right now.");
  } finally {
    btn.disabled = false;
  }
}

function renderCareerRoadmap() {
  const root = document.getElementById("cfRootNode");
  const grid = document.getElementById("cfGrid");
  root.innerHTML = `
    <div class="text-xs uppercase tracking-wider text-[#bae6f5] font-bold">Student Roadmap Root</div>
    <div class="text-2xl font-black mt-1">${escapeHtml(careerProfile.stream || "Your Stream")}</div>
    <div class="text-sm text-white/85 mt-1">Passion: ${escapeHtml(careerProfile.passion)} • Hobby: ${escapeHtml(careerProfile.hobby)}</div>
  `;

  grid.innerHTML = "";
  currentCareers.forEach((career, idx) => {
    const card = document.createElement("article");
    card.className = `career-node-card p-4 space-y-2.5 ${idx === selectedCareerIndex ? "selected" : ""}`;
    card.onclick = () => {
      selectedCareerIndex = idx;
      GuideMeSFX.click();
      renderCareerRoadmap();
    };
    const skills = Array.isArray(career.keySkills) ? career.keySkills.slice(0, 3) : [];
    const steps = Array.isArray(career.nextSteps) ? career.nextSteps.slice(0, 2) : [];
    card.innerHTML = `
      <h3 class="font-black text-lg">${escapeHtml(career.title || "Career Path")}</h3>
      <p class="text-xs opacity-85">${escapeHtml(career.tagline || "")}</p>
      <p class="text-sm">${escapeHtml(career.whyItFits || "")}</p>
      <div class="flex flex-wrap gap-1.5 pt-1">
        ${skills
          .map(
            (s) =>
              `<span class="text-[11px] font-bold px-2 py-0.5 rounded bg-[#e6f4f9] text-[#002438] border border-[#002438]">${escapeHtml(s)}</span>`
          )
          .join("")}
      </div>
      ${
        steps.length
          ? `<ul class="text-xs list-disc pl-4 space-y-1 opacity-90">${steps
              .map((st) => `<li>${escapeHtml(st)}</li>`)
              .join("")}</ul>`
          : ""
      }
    `;
    grid.appendChild(card);
  });

  document.getElementById("cfResultsWrap").classList.remove("hidden");
  document.getElementById("cfFindAnotherBtn").classList.remove("hidden");
}

// 4. Modals & Backend-Backed Chat
function openSessionModal(defaultMentor = "mh") {
  activeMentorId = defaultMentor === "sakhsi" ? "sakhsi" : "mh";
  document.getElementById("sessionModal").classList.remove("hidden");
}

function closeSessionModal() {
  document.getElementById("sessionModal").classList.add("hidden");
}

function openMentorLoginModal() {
  document.getElementById("mentorAuthError").classList.add("hidden");
  document.getElementById("mentorAuthModal").classList.remove("hidden");
}

function closeMentorAuthModal() {
  document.getElementById("mentorAuthModal").classList.add("hidden");
}

function openLiveChat(mentorId) {
  activeMentorId = mentorId === "sakhsi" ? "sakhsi" : "mh";
  closeAllOverlays();
  document.getElementById("sessionView").classList.add("active");
  const isMA = activeMentorId === "mh";
  document.getElementById("sessionTitle").textContent = isMA ? "Chat with MA sir" : "Chat with Sakhsi Mam";
  document.getElementById("sessionSubtitle").textContent = isMA
    ? "Career guidance & roadmaps"
    : "Bonus: Emotional support & stress relief";

  const box = document.getElementById("sessionMessages");
  if (box) {
    box.innerHTML = "";
    const starter = document.createElement("div");
    starter.className = "mr-auto max-w-[80%] rounded-2xl bg-[#e6f4f9] text-[#002438] border border-[#002438] px-4 py-2.5 text-sm";
    starter.textContent = isMA
      ? "Share your stream, target exams, or roadmap questions and we can plan your next steps."
      : "Take a breath—what has felt heaviest this week?";
    box.appendChild(starter);
  }
}

async function sendChatMessage(event) {
  event.preventDefault();
  const input = document.getElementById("chatInput");
  const text = input.value.trim();
  if (!text) return;

  const box = document.getElementById("sessionMessages");
  const userBubble = document.createElement("div");
  userBubble.className = "ml-auto max-w-[80%] rounded-2xl bg-[#00507a] text-white px-4 py-2.5 text-sm font-medium";
  userBubble.textContent = text;
  box.appendChild(userBubble);
  input.value = "";
  GuideMeSFX.send();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mentorId: activeMentorId, message: text })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not reach /api/chat right now.");
    const replyBubble = document.createElement("div");
    replyBubble.className = "mr-auto max-w-[80%] rounded-2xl bg-[#e6f4f9] text-[#002438] border border-[#002438] px-4 py-2.5 text-sm";
    replyBubble.textContent = data.reply || "Mentor note queued.";
    box.appendChild(replyBubble);
  } catch (err) {
    const errBubble = document.createElement("div");
    errBubble.className = "mr-auto max-w-[80%] rounded-2xl bg-red-50 text-red-700 border border-red-300 px-4 py-2.5 text-sm";
    errBubble.textContent = err.message || "Could not reach /api/chat right now.";
    box.appendChild(errBubble);
  }
  box.scrollTop = box.scrollHeight;
}

async function handleMentorLogin(event) {
  event.preventDefault();
  const mentorId = document.getElementById("mentorSelect").value;
  const passcode = document.getElementById("mentorPasscode").value;
  const errEl = document.getElementById("mentorAuthError");
  errEl.classList.add("hidden");

  try {
    const res = await fetch("/api/mentor-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mentorId, passcode })
    });
    const data = await res.json().catch(() => ({ ok: false }));

    if (res.ok && data.ok) {
      document.getElementById("mentorPasscode").value = "";
      closeMentorAuthModal();
      GuideMeSFX.success();
      openLiveChat(mentorId);
    } else {
      errEl.textContent = data.error || "Invalid passcode.";
      errEl.classList.remove("hidden");
    }
  } catch (_) {
    errEl.textContent = "Network error. Please try again.";
    errEl.classList.remove("hidden");
  }
}

window.openSessionModal = openSessionModal;
window.closeSessionModal = closeSessionModal;
window.openMentorLoginModal = openMentorLoginModal;
window.closeMentorAuthModal = closeMentorAuthModal;
window.openCareerFinder = openCareerFinder;
window.closeAllOverlays = closeAllOverlays;
window.toggleMobileMenu = toggleMobileMenu;
window.toggleMuteUI = toggleMuteUI;
window.goToWizardStep = goToWizardStep;
window.skipHobbyAndSubmit = skipHobbyAndSubmit;
window.resetCareerFinder = resetCareerFinder;
window.handleCareerSubmit = handleCareerSubmit;
window.loadMoreCareers = loadMoreCareers;
window.openLiveChat = openLiveChat;
window.sendChatMessage = sendChatMessage;
window.handleMentorLogin = handleMentorLogin;
