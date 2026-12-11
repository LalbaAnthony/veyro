Copy-Item ".env.example" ".env"
npm install
npx playwright install chromium webkit
docker compose --profile dev up --build --watch
