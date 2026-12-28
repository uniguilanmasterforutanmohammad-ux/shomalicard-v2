location ^~ /.well-known/acme-challenge/ {
    root /var/www/certbot;
    default_type text/plain;
}

location = /.well-known/security.txt {
    # RFC 9116 vulnerability-disclosure contact (served from the mounted
    # nginx conf.d directory, so no rebuild of the web image is needed).
    alias /etc/nginx/conf.d/security.txt;
    default_type text/plain;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Cache-Control "public, max-age=3600" always;
}

location /api/ {
    limit_req zone=api_general burst=60 nodelay;
    limit_req_status 429;
    # SEC-22: nginx does not inherit `add_header` from the sibling `location /`,
    # so transport hardening must be repeated on every proxied location. The API
    # sets its own nosniff/CSP; HSTS is added here for API-only clients that
    # never load an HTML document (flagged by the ZAP active scan on /api/).
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    proxy_pass http://api_upstream;
}

# Tighter limit for unauthenticated OTP/refresh endpoints (brute-force defense).
location ^~ /api/auth/ {
    limit_req zone=api_auth burst=12 nodelay;
    limit_req_status 429;
    proxy_pass http://api_upstream;
}

location /minio/ {
    # SEC-08: the uploads bucket is anonymously readable (objects are served
    # without signed URLs). Harden the public edge so a stored object can never
    # be abused: allow only image object shapes under the two known prefixes
    # (`businesses/<userId>/<uuid>.<raster-ext>`, `ai-ads/<userId>/<uuid>.<raster-ext>`;
    # raster ext allowlist keeps legacy `.png` uploads working), block non-read
    # methods, and forbid content sniffing / active content.
    limit_except GET HEAD {
        deny all;
    }
    if ($uri !~* "^/minio/[A-Za-z0-9._-]+/(businesses|ai-ads)/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+\.(webp|png|jpe?g|gif)$") {
        return 404;
    }
    add_header X-Content-Type-Options "nosniff" always;
    add_header Content-Security-Policy "default-src 'none'; sandbox" always;
    add_header Cross-Origin-Resource-Policy "same-origin" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    # Avoid duplicate Cache-Control / framework fingerprint from MinIO.
    proxy_hide_header Cache-Control;
    proxy_hide_header Server;
    # MinIO may set this itself; hide it so exactly one header is emitted.
    proxy_hide_header X-Content-Type-Options;
    add_header Cache-Control "public, max-age=604800, immutable" always;
    proxy_pass http://minio_upstream/;
}

location /_next/static/ {
    # SEC-22: Next.js hashed build assets have their own location block here, and
    # nginx does not inherit `add_header` from the sibling `location /`, so the
    # sniffing/transport hardening has to be repeated (ZAP active scan flagged
    # missing X-Content-Type-Options + HSTS on /_next/static/*).
    add_header X-Content-Type-Options "nosniff" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header Cross-Origin-Resource-Policy "same-origin" always;
    proxy_pass http://web_upstream;
}

location / {
    # SEC-12: `$forwarded_proto` is the CDN-supplied X-Forwarded-Proto inside the
    # proxied chain and falls back to `$scheme` for direct hits. Serving the app
    # over plaintext (origin port 80/8080/8092 hit directly, bypassing the CDN)
    # is therefore refused and the client is sent to the canonical HTTPS origin.
    if ($forwarded_proto != "https") {
        return 301 https://shomalicard.ir$request_uri;
    }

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
    add_header Cross-Origin-Opener-Policy "same-origin" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(self)" always;
    # Defense-in-depth against XSS (OWASP CSP / Next.js CSP guidance). Inline
    # scripts are allowed because Next.js emits inline bootstrap/RSC payloads and
    # the JSON-LD/theme snippets are inline; a nonce-based policy can tighten this
    # later. `static.neshan.org` is the map SDK; tiles/images are https-only.
    add_header Content-Security-Policy "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' https://static.neshan.org; style-src 'self' 'unsafe-inline' https://static.neshan.org; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; worker-src 'self' blob:; manifest-src 'self'" always;
}
