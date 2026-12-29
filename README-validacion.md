# Validación de Logueo (Bieniawski ’89)

Herramienta web local para validar logueo geotécnico de sondajes mediante ábacos **Bieniawski ’89** (`RQD`, `Resistencia`, `RQD + Espaciamiento` y `Boxplot con Frecuencia`), con actualización automática desde un archivo Excel en la carpeta `excel/`.

## Indicaciones básicas (uso local)

1. Descomprimir el paquete y asegurarse de tener instalado **Node.js 18+**.
2. Colocar **únicamente** el archivo Excel (`.xlsx`, `.xls` o `.csv`) dentro de la carpeta **`excel/`** *(no hay ningún Excel por defecto precargado)*.
3. Ejecutar **`iniciar_plataforma.bat`** en la raíz del proyecto (instala dependencias si faltan y abre `http://127.0.0.1:5177`).
4. También puedes importar el Excel desde la interfaz: se guarda una copia automática en `excel/`. Usa **Abrir ubicación** o **Abrir Excel** para editarlo; al guardar (`Ctrl+S`), los gráficos se actualizan solos.
5. Para detener el servidor, presionar `ENTER` en la ventana del script.

## Hojas que reconoce

Ignora tildes, mayúsculas y sufijos (ej. `Log. Geotec (v2)`):

- **Prioridad 1 (Amphos 21):** `Logueo geotécnico`, `Logueo geotec`, `log` + `geot`, `registro` + `geot` *(excluye `estructural` / `orientad`)*.
- **Prioridad 2 (GEMA):** `Validacion_logueo`, `valid` + `logueo`, `valid` + `rmr`, `validacion`.
- **Prioridad 3 (tabla simple):** `Datos`, `Data`, `rqd` + `espac`, `RQD`, `Espac` o primera hoja.

*(En archivos completos con varias hojas, siempre lee `Logueo geotécnico` y recalcula los gráficos desde allí.)*

## Columnas por gráfico

| Gráfico | Obligatorias | Opcionales |
|---|---|---|
| **RQD Ábaco (% - Rating)** | `RQD (%)` | `RQD (Valor RMR)`, `Corrida`, `Desde`/`Hasta`, `Litología` |
| **Resistencia Ábaco** | `Resistencia (R0–R6)` o `UCS (MPa)` | `Resistencia (Valor RMR)`, `Corrida`, `Desde`/`Hasta`, `Litología` |
| **RQD + Espaciamiento (mm)** | `RQD (%)` + `Espaci (mm)` *(o `cm × 10` / `m × 1000`)* | `Corrida`, `Desde`/`Hasta`, `Litología`, `Estado`, `Motivo_exclusion` |
| **RQD + Esp. + Frec. (Boxplot)** | `RQD (%)` + `Espaci (mm)` *(calcula `FF = 1000 / Esp`)* | `Frecuencia`, `Corrida`, `Desde`/`Hasta`, `Litología`, `Estado`, `Motivo_exclusion` |
