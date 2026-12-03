# Anis Bahar Coffee — Ethiopian Specialty Coffee Export & Origin CMS

A dynamic full-stack web platform for **Anis Bahar Coffee**, combining an editorial B2B specialty coffee storefront with a live **Origin CMS** experience manager.

## Tech Stack

- **Backend**: Zero-dependency Node.js HTTP server (`server.js`) with JSON file persistence (`data/site-data.json`)
- **Frontend**: Dynamic HTML5 + Tailwind CSS + Vanilla JS hydration
- **Graphics**: Procedural WebGL mist/ember shader in the hero + IntersectionObserver scroll animation engine
- **Typography & Icons**: EB Garamond, Manrope, Material Symbols Outlined

## Getting Started

Start the dynamic server:

```bash
npm start
# or directly:
node server.js
```

Then visit:

- **Storefront**: [http://localhost:3000/](http://localhost:3000/)
- **Origin CMS (Admin)**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **Live Content API**: [http://localhost:3000/api/content](http://localhost:3000/api/content)

## Project Structure

```
Anis/
├── server.js           # Node.js HTTP server & REST API
├── data/
│   └── site-data.json  # Persistent CMS & export lots database
├── index.html          # Dynamic storefront (hydrates from /api/content)
├── admin.html          # Origin CMS dashboard (manages all sections, lots & inquiries)
├── logo.png            # Official Anis Bahar Coffee logo
├── package.json        # Start scripts
└── README.md           # Project documentation
```

## Features

- **Live CMS Sync**: Editing hero copy, WebGL shader parameters, provenance badges, farm specs, QC lab metrics, trade desk details, or export lots in `/admin` immediately updates the live storefront.
- **Export Lots CRUD**: Create, edit, and delete green coffee lots (`AB-01`, `AB-02`, `AB-03`, etc.) from the admin dashboard.
- **B2B Quote & Sample Requests**: Storefront inquiry modal submits directly to `/api/inquiries`, viewable in the admin **Trade Desk & Inquiries** tab.
- **Lot Specification Download**: Instant specification sheet download for each green coffee lot.

## License

© 2027 Anis Bahar Coffee. All Rights Reserved.
