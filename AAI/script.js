let safetyOn = false;
let panicScore = 0;
let lastShakeTime = 0;

let autoTriggerTimer;
let countdownInterval;
let emergencyTriggered = false;

// Recording
let mediaRecorder;
let recordedChunks = [];

// 🔴 Recording timer
let recordingSeconds = 0;
let recordingInterval;

// Emergency contact
let emergencyContact = "";

/* ================= VOICE SETUP ================= */
window.SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

const recognition = new SpeechRecognition();
recognition.continuous = true;
recognition.interimResults = false;

/* -------- PANIC AI LOGIC -------- */
function isPanicSpeech(text) {
  const panicWords = [
    "help", "please", "save", "no", "scared",
    "danger", "leave", "bachao", "dar", "koi"
  ];

  let score = 0;

  if (text.split(" ").length <= 2) score++;

  panicWords.forEach(word => {
    if (text.includes(word)) score++;
  });

  score++;

  return score >= 3;
}

/* -------- START RECORDING -------- */
function startRecording() {
  recordedChunks = [];
  recordingSeconds = 0;

  document.getElementById("recordingStatus").innerText = "🔴 Recording…";
  document.getElementById("recordingTimer").innerText = "⏱️ 00:00";

  recordingInterval = setInterval(() => {
    recordingSeconds++;
    const min = String(Math.floor(recordingSeconds / 60)).padStart(2, "0");
    const sec = String(recordingSeconds % 60).padStart(2, "0");
    document.getElementById("recordingTimer").innerText =
      `⏱️ ${min}:${sec}`;
  }, 1000);

  navigator.mediaDevices.getUserMedia({ audio: true, video: true })
    .then(stream => {
      const video = document.getElementById("videoPreview");
      video.srcObject = stream;

      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.start();

      mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };
    })
    .catch(err => console.log("Recording error:", err));
}

/* -------- STOP RECORDING -------- */
function stopRecording() {
  clearInterval(recordingInterval);

  document.getElementById("recordingStatus").innerText = "";
  document.getElementById("recordingTimer").innerText = "⏱️ 00:00";

  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }

  const video = document.getElementById("videoPreview");
  if (video.srcObject) {
    video.srcObject.getTracks().forEach(track => track.stop());
    video.srcObject = null;
  }
}

/* -------- SAVE RECORDING MANUALLY -------- */
document.getElementById("saveRecordingBtn").onclick = function () {
  if (recordedChunks.length === 0) {
    alert("No recording available");
    return;
  }

  const blob = new Blob(recordedChunks, { type: "video/webm" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "AAI_Emergency_Recording.webm";
  a.click();

  URL.revokeObjectURL(url);
};

/* -------- SAVE EMERGENCY CONTACT -------- */
document.getElementById("saveContactBtn").onclick = function () {
  const num = document.getElementById("contactNumber").value.trim();

  if (num === "") {
    alert("Please enter emergency contact number");
    return;
  }

  emergencyContact = num;
  document.getElementById("contactStatus").innerText =
    "✅ Emergency contact saved";
};

/* -------- SEND RECORDING MANUALLY -------- */
document.getElementById("sendRecordingBtn").onclick = function () {
  if (emergencyContact === "") {
    alert("No emergency contact saved");
    return;
  }

  const msg =
    "Emergency recording saved. Please open WhatsApp and attach the video immediately.";

  this.href =
    `https://wa.me/${emergencyContact}?text=${encodeURIComponent(msg)}`;
};

/* -------- EMERGENCY TRIGGER -------- */
function triggerEmergency() {
  if (emergencyTriggered) return;
  emergencyTriggered = true;

  clearTimeout(autoTriggerTimer);
  clearInterval(countdownInterval);

  alert("🚨 Emergency Activated");

  document.getElementById("emergencyBox").style.display = "block";
  document.getElementById("timerText").innerText = "";

  navigator.geolocation.getCurrentPosition(function (pos) {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const mapLink = `https://www.google.com/maps?q=${lat},${lng}`;

    const message =
      `🚨 Emergency Alert\n\nUser may be in danger.\n\nLocation:\n${mapLink}`;

    document.getElementById("locationText").innerHTML =
      `📍 Location:<br><a href="${mapLink}" target="_blank">${mapLink}</a>`;

    document.getElementById("alertMessage").innerText = message;

    if (emergencyContact !== "") {
      document.getElementById("sendAIAlert").href =
        `https://wa.me/${emergencyContact}?text=${encodeURIComponent(message)}`;
    }
  });

  startRecording();
}

/* -------- VOICE RESULT -------- */
recognition.onresult = function (event) {
  if (!safetyOn || emergencyTriggered) return;

  const spokenText =
    event.results[event.results.length - 1][0].transcript.toLowerCase();

  if (isPanicSpeech(spokenText)) {
    triggerEmergency();
  }
};

/* ================= SHAKE DETECTION ================= */
window.addEventListener("devicemotion", function (event) {
  if (!safetyOn || emergencyTriggered) return;

  const acc = event.accelerationIncludingGravity;
  if (!acc) return;

  const totalForce =
    Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);

  const now = Date.now();

  if (totalForce > 25) {
    if (now - lastShakeTime < 2000) {
      panicScore++;
    } else {
      panicScore = 1;
    }

    lastShakeTime = now;

    if (panicScore >= 3) {
      triggerEmergency();
      panicScore = 0;
    }
  }
});

/* ================= AUTO-TRIGGER TIMER ================= */
document.getElementById("autoTriggerBtn").onclick = function () {
  if (!safetyOn || emergencyTriggered) return;

  let timeLeft = 10;
  const timerText = document.getElementById("timerText");

  timerText.innerText = `⏳ Auto emergency in ${timeLeft}s`;

  countdownInterval = setInterval(() => {
    timeLeft--;
    timerText.innerText = `⏳ Auto emergency in ${timeLeft}s`;
    if (timeLeft <= 0) clearInterval(countdownInterval);
  }, 1000);

  autoTriggerTimer = setTimeout(triggerEmergency, 10000);
};

/* ================= SAFETY BUTTON ================= */
document.getElementById("activateBtn").onclick = function () {
  const status = document.getElementById("status");
  const autoBtn = document.getElementById("autoTriggerBtn");

  if (!safetyOn) {
    safetyOn = true;
    emergencyTriggered = false;
    panicScore = 0;

    status.innerText = "Status: Safety Mode ON";
    recognition.start();
    autoBtn.style.display = "block";

  } else {
    safetyOn = false;
    status.innerText = "Status: OFF";

    recognition.stop();
    stopRecording();

    document.getElementById("locationText").innerHTML = "";
    document.getElementById("timerText").innerText = "";
    document.getElementById("emergencyBox").style.display = "none";

    autoBtn.style.display = "none";

    clearTimeout(autoTriggerTimer);
    clearInterval(countdownInterval);

    emergencyTriggered = false;
    panicScore = 0;
  }
};

/* ================= APP VERSION AUTO SEND INFO ================= */
const autoSendBtn = document.getElementById("autoSendAppBtn");

if (autoSendBtn) {
  autoSendBtn.onclick = function () {
    alert(
      "This feature works in the mobile app version.\n" +
      "In the app, audio and video are sent automatically in real time."
    );
  };
}
