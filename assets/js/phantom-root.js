(function () {
  "use strict";

  const BACKEND_URL = "https://p53j8b.bot-keep.xyz";

  function normalizeBatch(val) {
    return String(val || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/_/g, "-");
  }

  async function getIdToken(forceRefresh = false) {
    try {
      if (typeof window.__phantomGetIdToken === "function") {
        const t = await window.__phantomGetIdToken(forceRefresh);
        if (t) return String(t);
      }
      if (window.firebase && firebase.auth && firebase.auth().currentUser) {
        return await firebase.auth().currentUser.getIdToken(forceRefresh);
      }
    } catch (err) {
      console.warn("[PhantomRoot] Token fetch warning:", err);
    }
    return "";
  }

  function hasBatchAccess(cadetData, requiredBatch) {
    if (!cadetData || normalizeBatch(cadetData.status) !== "active") {
      return false;
    }
    const req = normalizeBatch(requiredBatch);
    if (!req || req === "free-batch" || req === "free") {
      return true;
    }
    const allowed = Array.isArray(cadetData.allowedBatches)
      ? cadetData.allowedBatches.map(normalizeBatch)
      : [];
    const target = normalizeBatch(cadetData.targetBatch || "");
    return allowed.includes("combo") || allowed.includes("all") || allowed.includes(req) || target === req;
  }

  async function getLectures(squadron = "", subject = "") {
    const token = await getIdToken(false);
    const params = new URLSearchParams();
    if (squadron) params.set("squadron", normalizeBatch(squadron));
    if (subject) params.set("subject", String(subject).trim());
    if (token) params.set("token", token);

    const headers = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${BACKEND_URL}/api/lectures?${params.toString()}`, {
      method: "GET",
      headers,
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Failed to load lectures (${res.status})`);
    }

    const data = await res.json();
    return Array.isArray(data.lectures) ? data.lectures : [];
  }

  async function resolveStreamToken(lectureId) {
    if (!lectureId) throw new Error("Lecture ID is required");

    const token = await getIdToken(false);
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${BACKEND_URL}/api/resolve-stream`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        lecture_id: String(lectureId).trim(),
        id_token: token || undefined,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Stream access denied (${res.status})`);
    }

    const data = await res.json();
    if (!data.stream_token) {
      throw new Error("Stream token missing from backend");
    }
    return data;
  }

  async function openLecture(lectureId, options = {}) {
    const {
      frameId = "playerFrame",
      downloadBtnId = "downloadBtn",
      onSuccess = null,
      onError = null,
    } = options;

    const frameEl = document.getElementById(frameId);
    const dlBtn = document.getElementById(downloadBtnId);

    try {
      const resolved = await resolveStreamToken(lectureId);
      const encodedTok = encodeURIComponent(resolved.stream_token);
      const streamUrl = `${BACKEND_URL}/api/stream-frame/${encodedTok}`;

      if (frameEl) {
        frameEl.src = streamUrl;
      }

      if (dlBtn) {
        const safeName = encodeURIComponent((resolved.title || "TeamPhantom_Lecture") + ".mp4");
        dlBtn.dataset.lectureId = String(lectureId).trim();
        dlBtn.dataset.streamUrl = `${BACKEND_URL}/api/proxy-download?url=tok:${encodedTok}&filename=${safeName}`;
      }

      if (typeof onSuccess === "function") {
        onSuccess(resolved);
      }
      return resolved;
    } catch (err) {
      console.error("[PhantomRoot] openLecture error:", err);
      if (frameEl) frameEl.removeAttribute("src");
      if (typeof onError === "function") {
        onError(err);
      } else {
        alert(err.message || "Lecture open nahi ho paya.");
      }
      return null;
    }
  }

  async function downloadLecture(lectureId, filename = "TeamPhantom_Lecture.mp4") {
    try {
      const resolved = await resolveStreamToken(lectureId);
      const encodedTok = encodeURIComponent(resolved.stream_token);
      const safeName = encodeURIComponent(filename || (resolved.title || "TeamPhantom_Lecture") + ".mp4");
      const dlUrl = `${BACKEND_URL}/api/proxy-download?url=tok:${encodedTok}&filename=${safeName}`;

      const a = document.createElement("a");
      a.href = dlUrl;
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error("[PhantomRoot] downloadLecture error:", err);
      alert(err.message || "Download start nahi ho paya.");
    }
  }

  document.addEventListener("click", (e) => {
    const lecTrigger = e.target.closest("[data-phantom-lecture]");
    if (lecTrigger) {
      const lecId = lecTrigger.getAttribute("data-phantom-lecture");
      const frameId = lecTrigger.getAttribute("data-frame-id") || "playerFrame";
      const dlId = lecTrigger.getAttribute("data-download-id") || "downloadBtn";
      if (lecId) {
        e.preventDefault();
        openLecture(lecId, { frameId, downloadBtnId: dlId });
      }
      return;
    }

    const dlTrigger = e.target.closest("[data-phantom-download], #downloadBtn");
    if (dlTrigger) {
      if (dlTrigger.dataset.streamUrl) {
        e.preventDefault();
        const a = document.createElement("a");
        a.href = dlTrigger.dataset.streamUrl;
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
      const lecId = dlTrigger.getAttribute("data-phantom-download") || dlTrigger.dataset.lectureId;
      if (lecId) {
        e.preventDefault();
        downloadLecture(lecId);
      }
    }
  });

  window.PhantomRoot = {
    backendUrl: BACKEND_URL,
    hasBatchAccess,
    getLectures,
    resolveStreamToken,
    openLecture,
    downloadLecture,
  };
})();
