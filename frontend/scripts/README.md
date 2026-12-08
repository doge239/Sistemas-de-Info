Fotos de referencia para el prototipo académico. Fuente: catálogo de [PC Factory](https://www.pcfactory.cl/).

`product-image-sources.json` registra la URL de origen y la referencia de cada foto. Algunas fotos corresponden a variantes de la misma familia; son imágenes referenciales y no fichas técnicas del producto ficticio. Las marcas e imágenes pertenecen a sus respectivos titulares.

Cada SKU tiene dos versiones WebP locales, de 320 y 640 px, comprimidas con calidad 78 y sin metadatos. El navegador selecciona la resolución con `srcset` y `sizes`. Se reservan las dimensiones, se cargan las primeras fotos con prioridad y las restantes bajo demanda. Los placeholders no solicitan imágenes externas.

Para volver a preparar las imágenes desde la raíz del repositorio, con Pillow instalado en el entorno Python:

```powershell
./frontend/scripts/download-product-images.ps1
python frontend/scripts/optimize-images.py
```

La descarga usa las URLs del manifiesto. El optimizador elimina cada JPG de origen después de convertirlo a sus dos versiones WebP. Los archivos en `frontend/public/images/products/` son la fuente para la carga local. Al ejecutar `docker compose up -d --build --wait`, el servicio `seed` guarda las imágenes nuevas o modificadas en PostgreSQL y la API sirve los WebP desde esa tabla. Solo hace falta descargar y optimizar las fotos al agregarlas o reemplazarlas en el repositorio.
