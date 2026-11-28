# PDF Template Designer

React + Vite UI for the `pdf_generator` Django service: create templates
visually, upload images, preview the real rendered PDF/PNG, publish, and copy
the generate-API details.

## Run

```bash
# 1. backend (in ../pdf_generator)
venv/bin/python manage.py runserver        # http://127.0.0.1:8000

# 2. frontend
npm install
npm run dev                                # http://localhost:5173
```

The dev server proxies `/api` and `/media` to Django (`VITE_BACKEND_URL`,
default `http://127.0.0.1:8000`), so no CORS setup is needed in development.

For production, `npm run build` and serve `dist/` with your web server, routing
`/api` and `/media` to Django (or set `VITE_API_BASE` to the API's full URL and
add the frontend origin to the backend's `CORS_ALLOWED_ORIGINS`). Any unknown
path must fall back to `index.html` (client-side routing).

## Using the editor

- **Add** elements from the left: text, variable field, image, table, shapes, QR code.
- **Permanent vs Variable**: select an element → *Content* switch. Variable
  elements get a *field key*, which is the name used in the API request.
- **Move/resize** on the canvas; snaps to the grid and to page/element edges and
  centres (hold **Alt** to bypass, **Shift** to keep the aspect ratio).
- **Nothing selected** → page settings: name, slug, size, orientation, background
  colour/image, default output format.
- **Preview** renders the current (even unsaved) layout on the server, so what you
  see is exactly what the API produces.
- **Publish** freezes the layout as a new version; the generate API always uses the
  latest published version.
- **API** shows the generate URL, fields, copy-paste examples and a "Try it" form.

Shortcuts: `Ctrl+S` save · `Ctrl+Z` / `Ctrl+Shift+Z` undo/redo · `Del` delete ·
`Ctrl+D` duplicate · arrows nudge 1 mm (`Shift` = 10 mm) · `Esc` deselect.

## Code map

```
src/
  api/client.js                 axios client + error parsing
  lib/elements.js               element defaults (mirror backend), page sizes, helpers
  hooks/useHistory.js           undo/redo
  pages/TemplateList.jsx        list / create / duplicate / archive / delete
  pages/Editor.jsx              editor shell: toolbar, layers, save/publish, shortcuts
  components/editor/
    Canvas.jsx                  page rendering in real mm/pt, drag/resize, guides
    ElementView.jsx             per-element rendering (same CSS as the PDF renderer)
    PropertiesPanel.jsx         element settings
    PagePanel.jsx               template + page settings
    AssetLibrary.jsx            image upload/picker
    PreviewModal.jsx            server-rendered preview
    ApiModal.jsx                integration docs + try it
    DataForm.jsx                form for variable field values
```

## Troubleshooting

`ENOSPC: System limit for number of file watchers reached` in the Vite log means
hot reload has stopped picking up edits. Raise the limit:

```bash
echo fs.inotify.max_user_watches=524288 | sudo tee /etc/sysctl.d/60-inotify.conf
sudo sysctl --system
```
