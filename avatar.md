# Design System: Avatar Chibi Espacial v2.0

## 1. Estilo Visual y Geometría
* **Proporción:** Elliot tiene un casco grande sobre un cuerpo compacto; Papá conserva un casco más pequeño respecto a su torso y piernas largos. Ambos caben en el mismo ViewBox, con siluetas diferenciadas por edad.
* **Line Art:** Contornos azul oscuro de 2–3 unidades SVG en bordes estructurales. Reflejos y luces sin contorno; esquinas redondeadas.
* **Volumen:** Degradado radial en el casco y direccional en el traje, con luz desde arriba a la izquierda, sombras de contacto en cuello, visor y panel.
* **Materiales:** Esmalte satinado para el casco, tejido acolchado para el traje, metal con bandas de luz y cristal azul oscuro con reflejos translúcidos.
* **Identidad:** Elliot conserva cabeza grande y cuerpo compacto rojo; Papá tiene torso y piernas más largos en azul. El acabado es una ilustración volumétrica, sin modelos 3D ni texturas rasterizadas.

## 2. Paleta de Colores (Referencia Hex)
| Elemento | Código Hex | Uso |
| :--- | :--- | :--- |
| **Traje Principal (Rojo)** | `#E63946` | Base del cuerpo y casco |
| **Traje Principal (Azul)** | `#0077B6` | Base del cuerpo y casco |
| **Traje Principal (Amarillo)**| `#FFB703` | Base del cuerpo y casco |
| **Visor** | `#071323` a `#396581` | Cristal frontal con profundidad |
| **Detalle Visor** | `#FFFFFF`, `#A8ECFF` | Reflejos de opacidad gradual |
| **Uniones/Gomas** | `#2B2D42` | Cuello, puños y rodillas |
| **Botones Panel** | `#4CAF50`, `#FF5252`, `#FFD700` | Verde, Rojo y Dorado |

## 3. Arquitectura de Capas (Z-Index)
El avatar se construye mediante un sistema de capas superpuestas para permitir cambios de color dinámicos vía CSS o SVG:

1.  **Z-10 (Mochila):** Situada detrás del cuerpo. Incluye antena lateral.
2.  **Z-20 (Base Cuerpo):** Tronco, brazos y piernas (Color dinámico).
3.  **Z-30 (Uniones):** Bandas oscuras en articulaciones.
4.  **Z-40 (Panel de Pecho):** Rectángulo base claro con matriz de botones.
5.  **Z-50 (Casco):** Esfera principal.
6.  **Z-60 (Visor):** Forma ovalada negra con brillo superior.
7.  **Z-70 (Accesorios/Logos):** Capa superior para banderas o iconos en hombros.

## 4. Componentes Modulares
* **Panel de Pecho:** Consola metálica empotrada con pantalla oscura, señal luminosa, tornillos y cuatro teclas rectangulares de colores.
* **Visor:** Óvalo sobre junta oscura y aro metálico; reflejo suave arriba a la izquierda y luz de borde inferior. Los reflejos no cubren las expresiones.
* **Mochila de Soporte:** Diseño rectangular con bordes redondeados, acoplada al centro de la espalda.
* **Traje:** Costuras, arnés, cinturón, articulaciones segmentadas, guantes y botas con suela. Mantener detalles legibles a 210–240 px.
* **Expresiones:** Conservar los hooks `expresiones`, `ojos`, `eye-lid`, `eye-surprise`, `eye-static`, `brow-*` y `mouth-*`. Cada ojo agrupa iris y destellos para parpadear como una unidad. Al dormir se ocultan también los ojos de sorpresa.

## 5. Especificaciones de Exportación
* **Formato Nativo:** SVG (Optimizado para manipulación de `fill` por ID).
* **ViewBox:** `0 0 512 512` (Para asegurar escalabilidad perfecta).
* **Archivos:** `public/assets/elliot.svg` y `public/assets/papa.svg`, inyectados inline por `src/avatars.ts`.
* **IDs internos:** Prefijos `elliot-` y `papa-` en degradados y referencias para evitar colisiones en el mismo documento.
* **Movimiento:** Conservar `chibi-astronaut`, `chibi-master` y `zzz-group`; las animaciones y `prefers-reduced-motion` siguen gestionados por CSS.
