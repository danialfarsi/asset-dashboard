FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update && apt-get install -y \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip -i https://package-mirror.liara.ir/repository/pypi/simple --trusted-host package-mirror.liara.ir && \
    pip install -r requirements.txt -i https://package-mirror.liara.ir/repository/pypi/simple --trusted-host package-mirror.liara.ir --default-timeout=1000

COPY . .
