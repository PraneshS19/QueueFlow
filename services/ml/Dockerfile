FROM python:3.11-slim
WORKDIR /app
COPY requirements-runtime.lock.txt .
RUN pip install --no-cache-dir -r requirements-runtime.lock.txt
COPY . .
RUN useradd --create-home queueflow && mkdir -p models && chown -R queueflow:queueflow /app
USER queueflow
EXPOSE 5000
HEALTHCHECK --interval=15s --timeout=5s --retries=10 CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:5000/health')"
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "--timeout", "30", "app:app"]
