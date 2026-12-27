location ^~ /.well-known/acme-challenge/ {
    root /var/www/certbot;
    default_type text/plain;
}

location /api/ {
    limit_req zone=api_general burst=60 nodelay;
    limit_req_status 429;
    proxy_pass http://api_upstream;
}

# Tighter limit for unauthenticated OTP/refresh endpoints (brute-force defense).
location ^~ /api/auth/ {
    limit_req zone=api_auth burst=12 nodelay;
    limit_req_status 429;
    proxy_pass http://api_upstream;
}

location /minio/ {
    proxy_pass http://minio_upstream/;
}

location /_next/static/ {
    proxy_pass http://web_upstream;
}

location / {
    proxy_pass http://web_upstream;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $forwarded_proto;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;

    # Security headers for HTML documents (the API sets its own). `geolocation`
    # stays enabled for self so the map location picker keeps working.
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(self)" always;
    # Defense-in-depth against XSS (OWASP CSP / Next.js CSP guidance). Inline
    # scripts are allowed because Next.js emits inline bootstrap/RSC payloads and
    # the JSON-LD/theme snippets are inline; a nonce-based policy can tighten this
    # later. `static.neshan.org` is the map SDK; tiles/images are https-only.
    add_header Content-Security-Policy "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' https://static.neshan.org; style-src 'self' 'unsafe-inline' https://static.neshan.org; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; worker-src 'self' blob:; manifest-src 'self'" always;
}
