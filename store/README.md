# Ficha de Chrome Web Store - XtoGIF 1.1.0

Este directorio contiene el material listo para copiar en el Developer Dashboard:

- `icon-128.png` — icono con el acento de Raw Community: fondo Moca, texto crema y rojo de marca.
- `icon-128-solid.png` — la misma imagen, por compatibilidad si la tienda pide una versión sin transparencia.
- `descriptions.json` — descripciones cortas y detalladas de los 18 idiomas.
- `descriptions/<código>.txt` — un archivo por idioma, listo para copiar y pegar.

## 1. Cambiar el icono

1. Abre el ítem en el Developer Dashboard.
2. Entra en **Store listing / Ficha de la tienda**.
3. En **Store icon / Icono de la tienda**, sube `icon-128.png`.
4. Guarda los cambios.

## 2. Cambiar la descripción

La ficha actual tiene 14 idiomas. Hay que actualizar la descripción en todos y añadir los 4 que faltan.

1. En **Store listing**, selecciona el idioma que quieras editar.
2. Pega la **descripción corta** y la **descripción detallada** del archivo correspondiente.
3. Guarda y repite con cada idioma.

Orden recomendado:

1. English (`en`) — normalmente es el idioma principal de la ficha.
2. Español (`es`).
3. Los 12 idiomas que ya existen: `de`, `fr`, `it`, `pt_BR`, `ru`, `pl`, `tr`, `th`, `ja`, `ko`, `zh_CN`, `zh_TW`.
4. Los 4 nuevos: `ar`, `id`, `pt_PT`, `vi`.

### Idiomas nuevos

En **Store listing**, usa **Add language / Añadir idioma** y añade:

| Idioma en la tienda                          | Código  | Archivo                  |
| -------------------------------------------- | ------- | ------------------------ |
| Arabic / العربية                             | `ar`    | `descriptions/ar.txt`    |
| Indonesian / Bahasa Indonesia                | `id`    | `descriptions/id.txt`    |
| Portuguese (Portugal) / Português (Portugal) | `pt_PT` | `descriptions/pt_PT.txt` |
| Vietnamese / Tiếng Việt                      | `vi`    | `descriptions/vi.txt`    |

Después de añadir cada idioma, pega su descripción corta y detallada.

## 3. Enviar la actualización

1. Revisa **Privacy practices** y **Distribution**.
2. Sube el paquete `x-to-gif(chrome)@1.1.0.zip`.
3. Pulsa **Submit for review**.

La versión del paquete debe ser superior a la que está publicada. La tienda tiene la 1.0.2; este paquete es la 1.1.0.

## Capturas nuevas

Además de `options-popup-full.png` y `options-features.png`, añade `options-gif.png` como tercera captura localizada en inglés, japonés y chino. Muestra los ajustes de resolución y FPS del GIF.

## Notas

- La descripción corta tiene un límite de 132 caracteres. Todas las de este directorio están dentro del límite.
- La descripción detallada no tiene problemas de longitud (el límite de la tienda es 16.000 caracteres).
- No cambies el orden de los idiomas si la tienda ya tiene una ficha para ese idioma; solo actualiza el contenido.
