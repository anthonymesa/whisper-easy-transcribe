import React, { useMemo, useRef, useState } from "react";
import { useReactMediaRecorder } from "react-media-recorder";
import './App.css'

type TranscribeResponse = {
  text?: string;
  [k: string]: unknown;
};

async function transcribeAudio(formData: FormData): Promise<TranscribeResponse> {
  const res = await fetch("/predict", { method: "POST", body: formData });
  if (!res.ok) {
    const msg = await res.text().catch(() => "");
    throw new Error(`Transcription failed (${res.status}). ${msg}`.trim());
  }
  return res.json();
}

function formatStatus(status: string) {
  // react-media-recorder statuses: "idle" | "recording" | "stopped" | ...
  switch (status) {
    case "idle":
      return "Ready";
    case "recording":
      return "Recording…";
    case "stopped":
      return "Recorded";
    default:
      return status;
  }
}

function App() {
  const [mode, setMode] = useState<"record" | "upload">("record");
  const [file, setFile] = useState<File | null>(null);

  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    status,
    startRecording,
    stopRecording,
    mediaBlobUrl,
    clearBlobUrl,
  } = useReactMediaRecorder({
    audio: true,
    onStop: (_blobUrl: string, blob: Blob) => {
      if (!blob) return;
      const recorded = new File([blob], "recorded.webm", { type: blob.type });
      setFile(recorded);
      setMode("record");
    },
  });

  const hasFile = !!file;
  const audioPreviewUrl = useMemo(() => {
    if (mode === "record") return mediaBlobUrl || "";
    if (!file) return "";
    return URL.createObjectURL(file);
  }, [mode, mediaBlobUrl, file]);

  // avoid leaking object URLs created for upload mode
  React.useEffect(() => {
    if (mode !== "upload") return;
    if (!file) return;
    const url = URL.createObjectURL(file);
    return () => URL.revokeObjectURL(url);
  }, [mode, file]);

  function resetAll() {
    setError(null);
    setTranscript("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    clearBlobUrl?.();
  }

  async function handleTranscribe() {
    if (!file) return;
    setIsBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);

      const json = await transcribeAudio(fd);
      const text = typeof json.text === "string" ? json.text : JSON.stringify(json, null, 2);
      setTranscript(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setIsBusy(false);
    }
  }

  async function copyToClipboard() {
    if (!transcript) return;
    try {
      await navigator.clipboard.writeText(transcript);
    } catch {
      // if clipboard API is blocked, the user can still select manually
    }
  }

  function downloadTranscript() {
    if (!transcript) return;
    const blob = new Blob([transcript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transcript.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setMode("upload");
    setTranscript("");
    setError(null);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden />
          <div>
            <div className="title">Audio Transcriber</div>
            <div className="subtitle">Record or upload. Then turn noise into text.</div>
          </div>
        </div>

        <div className="statusPill" data-status={status}>
          <span className="dot" />
          {formatStatus(status)}
        </div>
      </header>

      <main className="grid">
        <section className="card">
          <div className="cardHeader">
            <h2>Input</h2>
            <div className="segmented" role="tablist" aria-label="Input mode">
              <button
                className={mode === "record" ? "seg active" : "seg"}
                onClick={() => setMode("record")}
                type="button"
              >
                Record
              </button>
              <button
                className={mode === "upload" ? "seg active" : "seg"}
                onClick={() => setMode("upload")}
                type="button"
              >
                Upload
              </button>
            </div>
          </div>

          {mode === "record" ? (
            <div className="stack">
              <div className="hint">
                Use your mic. Stop when done. We’ll keep the recording as the selected file.
              </div>

              <div className="row">
                <button
                  className="btn primary"
                  onClick={() => {
                    setError(null);
                    setTranscript("");
                    startRecording();
                  }}
                  disabled={isBusy || status === "recording"}
                  type="button"
                >
                  Start recording
                </button>

                <button
                  className="btn"
                  onClick={stopRecording}
                  disabled={isBusy || status !== "recording"}
                  type="button"
                >
                  Stop
                </button>

                <button className="btn ghost" onClick={resetAll} disabled={isBusy} type="button">
                  Reset
                </button>
              </div>

              {mediaBlobUrl ? (
                <div className="preview">
                  <div className="previewTitle">Preview</div>
                  <audio controls src={mediaBlobUrl} />
                  <div className="meta">
                    Selected: <span className="mono">{file?.name ?? "recorded.webm"}</span>
                  </div>
                </div>
              ) : (
                <div className="emptyState">
                  <div className="emptyIcon" aria-hidden />
                  <div>
                    <div className="emptyTitle">No recording yet</div>
                    <div className="emptyText">Hit “Start recording” to capture audio.</div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="stack">
              <div className="hint">
                Upload an audio file (mp3/wav/m4a/webm). It will become the selected file for transcription.
              </div>

              <div className="uploadBox">
                <input
                  ref={fileInputRef}
                  id="fileupload"
                  className="file"
                  type="file"
                  accept="audio/*"
                  onChange={onPickFile}
                  disabled={isBusy}
                />
                <div className="uploadHelp">
                  <div className="uploadTitle">Choose an audio file</div>
                  <div className="uploadText">or drag and drop in a better universe</div>
                </div>
              </div>

              {file ? (
                <div className="preview">
                  <div className="previewTitle">Preview</div>
                  <audio controls src={audioPreviewUrl} />
                  <div className="meta">
                    Selected: <span className="mono">{file.name}</span>
                  </div>
                </div>
              ) : (
                <div className="emptyState">
                  <div className="emptyIcon" aria-hidden />
                  <div>
                    <div className="emptyTitle">No file selected</div>
                    <div className="emptyText">Pick a file to enable transcription.</div>
                  </div>
                </div>
              )}

              <div className="row">
                <button className="btn ghost" onClick={resetAll} disabled={isBusy} type="button">
                  Reset
                </button>
              </div>
            </div>
          )}

          <div className="divider" />

          <div className="row">
            <button
              className="btn primary"
              onClick={handleTranscribe}
              disabled={!hasFile || isBusy || status === "recording"}
              type="button"
            >
              {isBusy ? "Transcribing…" : "Transcribe"}
            </button>

            <div className="note">
              {status === "recording" ? "Stop recording to transcribe." : "Uploads go to /predict."}
            </div>
          </div>

          {error ? <div className="error">{error}</div> : null}
        </section>

        <section className="card">
          <div className="cardHeader">
            <h2>Transcript</h2>
            <div className="row tight">
              <button className="btn" onClick={copyToClipboard} disabled={!transcript} type="button">
                Copy
              </button>
              <button className="btn" onClick={downloadTranscript} disabled={!transcript} type="button">
                Download
              </button>
              <button
                className="btn ghost"
                onClick={() => setTranscript("")}
                disabled={!transcript || isBusy}
                type="button"
              >
                Clear
              </button>
            </div>
          </div>

          {transcript ? (
            <pre className="code" aria-label="Transcription output">
              {transcript}
            </pre>
          ) : (
            <div className="emptyState">
              <div className="emptyIcon" aria-hidden />
              <div>
                <div className="emptyTitle">Nothing here yet</div>
                <div className="emptyText">Transcribe audio to see text appear.</div>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        Tip: If your backend expects a specific field name, it’s <span className="mono">file</span> right now.
      </footer>
    </div>
  );
}

export default App;
