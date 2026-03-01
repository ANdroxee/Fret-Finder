FROM rust:1.76 as builder
WORKDIR /usr/src/analyzer
COPY . .
# We build the release binary. We use --locked if Cargo.lock is present, but since we didn't generate one, we just install.
RUN cargo install --path .

FROM debian:bookworm-slim
# Install runtime dependencies if needed
RUN apt-get update && apt-get install -y ca-certificates ffmpeg && rm -rf /var/lib/apt/lists/*
COPY --from=builder /usr/local/cargo/bin/analyzer /usr/local/bin/analyzer
EXPOSE 8081
# Run the binary
CMD ["analyzer"]
