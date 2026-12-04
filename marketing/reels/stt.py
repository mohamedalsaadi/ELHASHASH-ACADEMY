# Transcribes a reel's voice with ElevenLabs speech-to-text so the spoken words can be checked against the script.
#   python stt.py bs          (or: python stt.py some/final-audio.mp3)
import json, sys, urllib.request, uuid
KEY = next(l.split("=", 1)[1].strip() for l in open(".env", encoding="utf-8") if l.startswith("ELEVENLABS_API_KEY="))
key = sys.argv[1]
b = uuid.uuid4().hex
audio = open(key if key.endswith(".mp3") else f"{key}/assets/voice.mp3", "rb").read()  # a reel key or an mp3 path
body = (f'--{b}\r\nContent-Disposition: form-data; name="model_id"\r\n\r\nscribe_v1\r\n'
        f'--{b}\r\nContent-Disposition: form-data; name="language_code"\r\n\r\nara\r\n'
        f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="v.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n').encode() + audio + f"\r\n--{b}--\r\n".encode()
req = urllib.request.Request("https://api.elevenlabs.io/v1/speech-to-text", data=body,
                             headers={"xi-api-key": KEY, "content-type": f"multipart/form-data; boundary={b}"})
d = json.load(urllib.request.urlopen(req, timeout=180))
print(d["text"])
