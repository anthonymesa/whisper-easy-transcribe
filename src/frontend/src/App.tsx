import { useState } from "react";
import { useReactMediaRecorder } from "react-media-recorder";

const transcribeAudio = async (formData: FormData, setResponse: (s: string) => void) => await fetch('/predict', {
        method: "POST",
        body: formData
    }).then(function (response) {
        return response.json();
    }).then(function (json_data) {
        const output = document.getElementById("code");
        if (!output) return;
        setResponse(JSON.stringify(json_data.text, null, 2));
    });

function uploadFile(file: File | null, setResponse: (s: string) => void) {
        if (!file) return () => null;

        return () => {
            let formData = new FormData();
            formData.append("file", file);
            transcribeAudio(formData, setResponse)
        }
}

function handleFileChange(cb: (file: File) => void) {
        return (e: React.ChangeEvent<HTMLInputElement>) => {
                if (!e.target.files || e.target.files.length <= 0) return;
                cb(e.target.files[0])
        }
}

function handleRecordingStop(cb: (file: File) => void) {
        return async (_blobUrl: string, blob: Blob) => {
                if (!_blobUrl || !blob) return;
            const file = new File([blob], "recorded.webm", { type: blob.type });
            cb(file);
        }
}

function App() {
        const [file, setFile] = useState<File | null>(null);
        const [response, setResponse] = useState<string>('');

        const { status, 
                startRecording, 
                stopRecording, 
        } = useReactMediaRecorder({
                audio: true,
                onStop: handleRecordingStop(setFile)
        });


  return (
        <div>
                <div>{status ? status : null}</div>
                <button onClick={startRecording}>Start</button>
                <button onClick={stopRecording}>Stop</button>
                <input id="fileupload" type="file" onChange={handleFileChange(setFile)}/>
                <button id="upload-button" onClick={uploadFile(file, setResponse)}>Upload Audio File</button>
                <pre id="code">{response}</pre>
        </div>
  )
}

export default App
