# Placebook

A MERN app for sharing the places you love: each place gets a photo, an address and a map. Sign up, add places, and browse other people's collections.

**Try it:** [placebook.kevinmenpara.com](https://placebook.kevinmenpara.com/), log in with `demo@placebook.test` / `DemoPlace2026`.

## Stack

- **Front end:** React (Create React App), React Router
- **API:** Node.js, Express, JWT authentication, image uploads with multer, stored durably in MongoDB GridFS
- **Data:** MongoDB with Mongoose
- **Maps:** OpenStreetMap: Leaflet for the map, Nominatim to turn addresses into coordinates (no API keys)

## Run locally

```bash
cp backend/.env.example backend/.env   # then fill in the values
cd backend && npm ci && node seed.js && node app.js
cd frontend && npm ci && REACT_APP_BACKEND_URL=http://localhost:5000/api REACT_APP_ASSET_URL=http://localhost:5000 npm start
```

API tests (`backend/test/api.test.js`) seed a MongoDB, start the server and check login, places, images, auth and validation. CI runs them against a MongoDB container on every push and pull request, and builds the front end with lint warnings treated as errors.

```bash
cd backend && MONGO_URI=mongodb://localhost:27017/placebook-test npm test
```

## Deploy

`render.yaml` is a Render Blueprint: in Render choose **New → Blueprint**, pick this repository, and enter `MONGO_URI` when asked. It creates the API; `backend/seed.js` adds the demo account and sample places on start.

The live front end is served from GitHub Pages at placebook.kevinmenpara.com by `.github/workflows/pages.yml` (set Settings → Pages → Source to **GitHub Actions** and the custom domain there); the API stays on Render.
