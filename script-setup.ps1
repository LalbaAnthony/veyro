Copy-Item ".env.example" ".env"
npm ci
npx playwright install chromium webkit
docker compose --profile dev up --build --watch
