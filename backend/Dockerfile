FROM python:3.11-slim

WORKDIR /app

# OCR runtime dependencies for rapidocr/onnxruntime
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && rm -rf /var/lib/apt/lists/*

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

# Expose port
EXPOSE 7011

# Start server
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7011"]
