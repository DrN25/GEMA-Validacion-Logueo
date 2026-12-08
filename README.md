# GEMA · Validación Geomecánica

Plataforma web **100% Frontend** (`React 19 + Vite + TypeScript + Tailwind CSS + SheetJS`) para carga local de archivos Excel/CSV y validación geomecánica interactiva de logueo de sondajes bajo criterios **Bieniawski ’89** y **Q de Barton**.

## Secciones incluidas

- **BIENIAWSKI '89**:
  1. `RQD Ábaco (% - Rating)` (Chart B CubicSpline + escalón discreto)
  2. `Espaciamiento Ábaco` (auditoría tabular discreta A–E)
  3. `Resistencia Ábaco (UCS - Rating)` (Chart A PCHIP + ISRM `R0–R6`)
  4. `RQD + Espaciamiento (mm)` (Chart D envolventes logarítmicas)
  5. `RQD + Esp. + Frec. (Boxplot)` (escala superior invertida `1000/Esp` + cajas Tukey `n ≥ 5`)
  6. `FF/1m vs RQD (%)` (Priest & Hudson)
  7. `Correlación RMR'76 vs RMR'89`
  8. `Perfiles por Profundidad (m)`
- **Q DE BARTON**:
  9. `RQD (Q Barton) + Espaciamiento (mm)` (regla piso `RQD_Q ≥ 10%`)
  10. `RQD (Q Barton) + Esp. + Frec. (Boxplot)`
  11. `Coherencia Q & Q vs RMR'89`

## Ejecución local

```powershell
cd frontend
npm install
npm run dev
```

O ejecutar `iniciar_plataforma.bat` en Windows.

## Despliegue en Netlify

- **GitHub CI (automático):** conectar el repositorio `DrN25/GEMA-Validacion-Logueo` en Netlify; el archivo `netlify.toml` configura `base = "frontend"`, `command = "npm run build"`, `publish = "dist"` y `NODE_VERSION = "22"`.
- **Netlify Drop (manual):** generar `frontend/dist` con `npm run build` y subir el contenido de `dist/` (incluye `_redirects` para enrutamiento SPA).
