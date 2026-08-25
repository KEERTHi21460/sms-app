import { useEffect, useState } from "react";

export default function FacultyScheduleModal({ faculty, isAdmin, onClose }) {
  const [uploading, setUploading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [hasSchedule, setHasSchedule] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [mobilePreview, setMobilePreview] = useState(false);

  const token = sessionStorage.getItem("sms_token");
  const scheduleUrl = `/api/faculty/${faculty.id}/schedule`;

  async function loadPreview() {
    setChecking(true);

    try {
      const res = await fetch(scheduleUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        setHasSchedule(false);
        setPreviewUrl("");
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      setPreviewUrl(url);
      setHasSchedule(true);
    } catch (err) {
      setHasSchedule(false);
      setPreviewUrl("");
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    setMobilePreview(/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent));
    loadPreview();

    return () => {
      if (previewUrl) window.URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faculty.id]);

  useEffect(() => {
    if (!mobilePreview || !previewUrl) return;

    let cancelled = false;
    const renderPdf = async () => {
      if (!window.pdfjsLib) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }

      const response = await fetch(previewUrl);
      const bytes = await response.arrayBuffer();
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf = await window.pdfjsLib.getDocument({ data: bytes }).promise;
      const container = document.getElementById("schedule-pdf-pages");
      if (!container || cancelled) return;
      container.replaceChildren();

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1.25 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        canvas.style.display = "block";
        canvas.style.marginBottom = "12px";
        container.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      }
    };

    renderPdf().catch(() => setError("Schedule preview could not be rendered. Use Download PDF to open it."));
    return () => { cancelled = true; };
  }, [mobilePreview, previewUrl]);

  function handleFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      setError("Please choose a PDF file");
      setSelectedFile(null);
      return;
    }

    setError("");
    setMessage("PDF selected. Click Save Schedule to upload it.");
    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) return;

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch(scheduleUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Upload failed");

      setMessage("Schedule uploaded successfully");
      setSelectedFile(null);
      await loadPreview();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload() {
    try {
      const res = await fetch(scheduleUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "No schedule available");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${faculty.full_name}_schedule.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      setMessage("Schedule downloaded successfully");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleShare() {
    try {
      const res = await fetch(scheduleUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "No schedule available");
      }

      const blob = await res.blob();
      const file = new File([blob], `${faculty.full_name}_schedule.pdf`, {
        type: "application/pdf",
      });

      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: `${faculty.full_name} - Schedule`,
        });
        setMessage("Schedule shared successfully");
      } else {
        await navigator.clipboard?.writeText(scheduleUrl);
        setMessage("Share is unavailable in this browser. Schedule link copied.");
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 640, maxWidth: "95%" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{faculty.full_name} - Schedule</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        {message && <div className="success-msg">{message}</div>}
        {error && <div className="error-msg">{error}</div>}

        {isAdmin && (
          <div className="form-group">
            <label>Upload Schedule (PDF)</label>
            <input type="file" accept="application/pdf" onChange={handleFileChange} disabled={uploading} />
            {selectedFile && (
              <button className="btn btn-primary" type="button" onClick={handleUpload} disabled={uploading}>
                {uploading ? "Saving..." : "Save Schedule"}
              </button>
            )}
          </div>
        )}

        {checking ? (
          <p style={{ color: "var(--text-muted)" }}>Loading schedule...</p>
        ) : hasSchedule && mobilePreview ? (
          <div id="schedule-pdf-pages" className="schedule-pdf-pages" />
        ) : hasSchedule ? (
          <iframe
            src={previewUrl}
            title={`${faculty.full_name} schedule`}
            style={{
              width: "100%",
              height: 420,
              border: "1px solid var(--border)",
              borderRadius: 8,
              marginBottom: 16,
            }}
          />
        ) : (
          <div
            style={{
              padding: "30px 16px",
              textAlign: "center",
              color: "var(--text-muted)",
              background: "#f8fafc",
              borderRadius: 8,
              marginBottom: 16,
            }}
          >
            No schedule uploaded yet
          </div>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" onClick={handleDownload} disabled={!hasSchedule}>
            Download PDF
          </button>
          <button className="btn btn-secondary" onClick={handleShare} disabled={!hasSchedule}>
            Share PDF
          </button>
        </div>
      </div>
    </div>
  );
}