import whisper_timestamped as whisper
import pkgutil
from flask import Flask, request, jsonify, send_from_directory 
import os
from nix_python.logs import configure_logs
import torch

print('getcwd:      ', os.getcwd())
print('file:    ', __file__)

device = 'cuda' if torch.cuda.is_available() else 'cpu'
model = whisper.load_model("openai/whisper-base", device=device)

app = Flask(
    __name__,
    static_folder="../frontend/dist",
    static_url_path="/"
)

handler = configure_logs()
app.logger.addHandler(handler)

@app.route('/')
def index():
    return send_from_directory(app.static_folder, "index.html") 

@app.route('/predict', methods=['POST'])
def predict():
    if request.method == 'POST':
        f = request.files['file']
        out_name = './out/' + f.filename
        f.save(out_name)

        audio = whisper.load_audio(out_name)
        result = whisper.transcribe(model, audio, language="en")
        return jsonify(result)

    return jsonify({"status": "can't transcript"})


def serve():
    app.run(debug=True, port=5001)


if __name__ == '__main__':
    serve()
