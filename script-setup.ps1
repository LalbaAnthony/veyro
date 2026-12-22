Copy-Item ".env.example" ".env"
npm install
npx -y playwright install chromium webkit
docker compose --profile dev up --build --watch
