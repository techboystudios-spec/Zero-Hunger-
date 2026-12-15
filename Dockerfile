
FROM debian:bookworm-slim AS builder

# Install C++ compiler, CMake and required libraries
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    cmake \
    ninja-build \
    ca-certificates \
    curl \
    libcurl4-openssl-dev \
    libssl-dev \
    libasio-dev \
    nlohmann-json3-dev \
    && rm -rf /var/lib/apt/lists/*

# Download Crow 1.3.5 single header
RUN curl -fL \
    https://github.com/CrowCpp/Crow/releases/download/v1.3.5/crow_all.h \
    -o /usr/local/include/crow_all.h

WORKDIR /app

# Copy your complete GitHub repository
COPY . .

# Build the C++ backend
RUN cmake -S . -B build -G Ninja \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_CXX_FLAGS="-pthread" \
    -DCMAKE_EXE_LINKER_FLAGS="-pthread" \
    && cmake --build build --target zero_hunger_server -j2

# Production image
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    libcurl4 \
    libssl3 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/build/zero_hunger_server ./zero_hunger_server

ENV APP_ENV=production

EXPOSE 8080

CMD ["./zero_hunger_server"]
