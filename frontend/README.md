# Frontend - URL Shortener

React 19 + Vite + MUI single-page app for creating short URLs. It calls the backend API and displays the generated short link.

## Develop

```bash
cp .env.example .env      # set VITE_API_BASE_URL
npm install
npm run dev               # http://localhost:5173
```

## Scripts

- `npm run dev` - Vite dev server
- `npm run build` - production build to `dist/`
- `npm run preview` - preview the production build locally
- `npm run lint` - ESLint

## Configuration

`VITE_API_BASE_URL` - base URL of the backend API. **Inlined at build time**, so set it before `npm run build` for production deploys (see [../DEPLOYMENT.md](../DEPLOYMENT.md)).

This is part of the [URL Shortener (MERN)](../README.md) project.
