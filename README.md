# Placebook

A MERN app for sharing the places you love: each place gets a photo, an address and a map. Sign up, add places, and browse other people's collections.

**Try it:** [placebook.kevinmenpara.com](https://placebook.kevinmenpara.com/), log in with `demo@placebook.test` / `DemoPlace2026`.

## Stack

- **Front end:** React 19 built with Vite, React Router 7
- **API:** Node.js 24, Express 5, Mongoose 9, JWT authentication, image uploads with multer, stored durably in MongoDB GridFS
- **Data:** MongoDB with Mongoose
- **Maps:** OpenStreetMap: Leaflet for the map, Nominatim to turn addresses into coordinates (no API keys)

## Run locally

```bash
cp backend/.env.example backend/.env   # then fill in the values
cd backend && npm ci && node seed.js && node app.js
cd frontend && npm ci && REACT_APP_BACKEND_URL=http://localhost:5000/api REACT_APP_ASSET_URL=http://localhost:5000 npm start   # Vite on http://localhost:3000
```

API tests (`backend/test/api.test.js`) seed a MongoDB, start the server and check login, sign-up, adding, editing and deleting places (and that only the owner can), images, auth and validation. Adding and deleting places use transactions, so the test database must be a replica set, as on Atlas. CI runs one in a MongoDB container on every push and pull request, and lints (ESLint, no warnings allowed) and builds the front end.

```bash
docker run -d --name mongo -p 27017:27017 mongo:7 --replSet rs0
docker exec mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
cd backend && MONGO_URI='mongodb://127.0.0.1:27017/placebook-test?directConnection=true' npm test
```

## Deploy

`render.yaml` is a Render Blueprint: in Render choose **New → Blueprint**, pick this repository, and enter `MONGO_URI` when asked. It creates the API; `backend/seed.js` adds the demo account and sample places on start.

The live front end is served from GitHub Pages at placebook.kevinmenpara.com by `.github/workflows/pages.yml` (set Settings → Pages → Source to **GitHub Actions** and the custom domain there); the API stays on Render.
