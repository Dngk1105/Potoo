FROM python:3.12-slim
# opencv (pulled by mediapipe) needs the first two shared libraries, mediapipe itself the EGL and GLES ones
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libegl1 libgles2 curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# Model is not stored in git: fetched from Google MediaPipe at build time.
RUN mkdir -p models && curl -fsSL -o models/selfie_segmenter.tflite \
    https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite
COPY potoo_worker potoo_worker
# No ports opened: the worker only calls out. Config comes from POTOO_URL, WORKER_KEY, WORKER_CAPACITY.
CMD ["python", "-m", "potoo_worker.main"]
