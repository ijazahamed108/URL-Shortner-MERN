# Deployment Guide (100% Free Tier)

This guide deploys the URL shortener for a live demo at **$0 cost** using:

| Layer | Service | Cost |
| --- | --- | --- |
| Database | MongoDB Atlas **M0** | Free forever (512 MB) |
| Backend API + redirects | AWS **EC2 t2.micro/t3.micro** + Docker | Free for 12 months (750 hrs/mo = 1 instance 24/7) |
| HTTPS + domain | **DuckDNS** subdomain + **Caddy** (Let's Encrypt) | Free forever |
| Frontend (SPA) | AWS **S3** + **CloudFront** | CloudFront always-free (1 TB/mo); S3 within free tier |
| CI/CD | **GitHub Actions** | Free for public repos |

> Cost note: only EC2 has a 12-month limit. Run exactly **one** instance and follow the [Teardown](#7-teardown-stay-at-0) section after your demo to guarantee $0.

```mermaid
flowchart LR
  user["User / Recruiter"]
  cf["CloudFront + S3<br/>React SPA"]
  caddy["EC2: Caddy<br/>(auto HTTPS)"]
  api["Docker: Express API"]
  atlas["MongoDB Atlas M0"]

  user -->|"loads UI"| cf
  user -->|"clicks short link"| caddy
  cf -->|"POST /api/shorten"| caddy
  caddy --> api
  api --> atlas
```

---

## 1. MongoDB Atlas (M0 free cluster)

1. Create a free account at <https://www.mongodb.com/cloud/atlas/register>.
2. **Build a Database** -> **M0 (Free)** -> pick the AWS region closest to your EC2 region.
3. **Database Access** -> Add a user (username + password). Save the password.
4. **Network Access** -> Add IP. For the demo you can allow `0.0.0.0/0` (anywhere); for tighter security add only your EC2 public IP.
5. **Connect** -> **Drivers** -> copy the connection string. It looks like:
   ```
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/url_shortner?retryWrites=true&w=majority
   ```
   Append `/url_shortner` as the database name (as shown). This is your `MONGO_URI`.

---

## 2. DuckDNS (free domain for HTTPS short links)

1. Go to <https://www.duckdns.org>, sign in (GitHub/Google).
2. Create a subdomain, e.g. `your-name-url` -> gives `your-name-url.duckdns.org`.
3. Leave the IP blank for now; you'll point it at the EC2 IP in step 3.

A real domain is needed so Caddy can issue a trusted TLS cert, which makes short links `https://...`.

---

## 3. EC2 (backend API + redirects)

### 3.1 Launch the instance
1. EC2 -> **Launch instance**.
2. AMI: **Amazon Linux 2023** (or Ubuntu 22.04). Type: **t2.micro** or **t3.micro** (free-tier eligible).
3. Create/Choose a key pair (download the `.pem`).
4. **Security group** inbound rules:
   - `22` (SSH) from *My IP*
   - `80` (HTTP) from `0.0.0.0/0`
   - `443` (HTTPS) from `0.0.0.0/0`
5. Launch. Copy the **Public IPv4 address** and set it on your DuckDNS subdomain.

### 3.2 Install Docker + Compose
SSH in (`ssh -i key.pem ec2-user@<public-ip>`), then:

```bash
# Amazon Linux 2023
sudo dnf update -y
sudo dnf install -y docker git
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
# Compose plugin
sudo mkdir -p /usr/libexec/docker/cli-plugins
sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
  -o /usr/libexec/docker/cli-plugins/docker-compose
sudo chmod +x /usr/libexec/docker/cli-plugins/docker-compose
# log out / back in so the docker group applies
exit
```

### 3.3 Deploy the API
```bash
ssh -i key.pem ec2-user@<public-ip>
git clone https://github.com/<you>/URL-Shortner-MERN.git
cd URL-Shortner-MERN

# Production env for docker-compose.prod.yml
cat > .env <<'EOF'
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/url_shortner?retryWrites=true&w=majority
BASE_URL=https://your-name-url.duckdns.org
CORS_ORIGINS=https://REPLACE_WITH_CLOUDFRONT_DOMAIN
SITE_ADDRESS=your-name-url.duckdns.org
EOF

docker compose -f docker-compose.prod.yml up -d --build
```

Verify:
```bash
curl https://your-name-url.duckdns.org/health   # {"ok":true}
```

> Caddy auto-fetches a Let's Encrypt cert on first start (give it ~30s). Ports 80/443 must be open and DuckDNS must point to this IP.

You'll set `CORS_ORIGINS` to the real CloudFront domain after step 4, then re-run the `up -d` command.

---

## 4. Frontend (S3 + CloudFront)

### 4.1 Build with the production API URL
```bash
cd frontend
VITE_API_BASE_URL=https://your-name-url.duckdns.org npm run build
# output in frontend/dist
```
> `VITE_*` is baked in at build time. Always rebuild after changing the API URL.

### 4.2 S3 bucket
1. S3 -> **Create bucket** (e.g. `your-name-url-shortener-web`), default region.
2. Upload the **contents** of `frontend/dist` (or `aws s3 sync frontend/dist s3://<bucket> --delete`).
3. Keep "Block public access" ON — CloudFront will serve it via Origin Access Control (OAC).

### 4.3 CloudFront distribution
1. CloudFront -> **Create distribution**.
2. Origin: the S3 bucket; **Origin access**: *Origin access control* (create OAC) and apply the generated bucket policy.
3. **Default root object**: `index.html`.
4. Viewer protocol policy: **Redirect HTTP to HTTPS**.
5. **SPA fallback** (Custom error responses): add two entries mapping HTTP `403` and `404` -> response page `/index.html` with HTTP `200`.
6. Create. Copy the distribution domain `https://dxxxx.cloudfront.net` — this is your frontend URL.

### 4.4 Wire CORS back to the backend
On EC2, set `CORS_ORIGINS=https://dxxxx.cloudfront.net` in `.env`, then:
```bash
docker compose -f docker-compose.prod.yml up -d
```

---

## 5. Smoke test the live demo

1. Open `https://dxxxx.cloudfront.net` -> create a short URL.
2. The result shows `https://your-name-url.duckdns.org/<code>`.
3. Click it -> 302 redirect to the original URL.
4. `GET https://your-name-url.duckdns.org/api/shorten/<code>` shows incremented `clicks`.

---

## 6. Optional: automated deploys (GitHub Actions)

`/.github/workflows/deploy.yml` deploys on demand (Actions tab -> **Deploy** -> Run). Configure in repo **Settings -> Secrets and variables -> Actions**:

- Variables: `VITE_API_BASE_URL`, `S3_BUCKET`, `CLOUDFRONT_DIST_ID`, `AWS_REGION`, `EC2_HOST`, `EC2_USER`
- Secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (IAM user scoped to S3 + CloudFront), `EC2_SSH_KEY`

`ci.yml` runs lint + tests + build on every push/PR (no secrets needed).

---

## 7. Teardown (stay at $0)

After the demo / before the 12-month EC2 window ends:

1. **EC2** -> Instances -> **Terminate** the instance (also deletes its EBS volume if "delete on termination").
2. **CloudFront** -> **Disable**, wait for it to finish, then **Delete** the distribution.
3. **S3** -> empty and **delete** the bucket.
4. **Atlas** -> M0 can stay (free forever) or **Terminate** the cluster.
5. **DuckDNS** -> delete the subdomain (optional).
6. Delete the IAM user / access keys created for CI.

That returns the account to $0 with nothing billable left running.
