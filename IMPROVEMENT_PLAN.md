# Plan de Mejoras — Secure Password Generator

Plan priorizado (de **P0 crítica** a **P3 evolución**) basado en el análisis técnico, de seguridad, accesibilidad, usabilidad, rendimiento y SEO del repositorio actual. Todas las mejoras están planteadas para **mantener la interfaz principal en 100% del viewport sin scroll** y **sin perder usabilidad ni accesibilidad**.

---

## Resumen de Prioridades

| Prioridad | Bloque | Impacto | Esfuerzo |
| --- | --- | --- | --- |
| **P0** | Seguridad criptográfica y precisión de métricas | Crítico | Bajo |
| **P0** | Eliminación de FOUC (pantalla oculta) y destello de tema | Alto | Bajo |
| **P1** | Accesibilidad y pulido de interacción | Medio-Alto | Bajo |
| **P1** | Activos SEO / PWA rotos y metadatos | Alto | Medio |
| **P2** | Higiene de dependencias y documentación técnica | Medio | Bajo |
| **P2** | Funciones de alto valor (sin recargar la UI) | Alto | Medio |
| **P3** | Soporte offline real (Service Worker + fuente local) | Medio | Medio |
| **P3** | Internacionalización (`EN / ES`) | Medio | Medio |

---

## P0 — Críticas / Impacto Inmediato

### 1. Corregir sesgo de módulo, colisión de criterios y fallback inseguro
- **Archivo:** `src/utils/passwordGenerator.ts`
- **Problemas detectados:**
  - `getSecureRandomInt(max)` usa `array[0] % max`, introduciendo un pequeño sesgo estadístico (*modulo bias*).
  - `ensurePasswordCriteria()` reemplaza posiciones aleatorias sin evitar colisiones: en contraseñas cortas (4–6 caracteres) un carácter obligatorio puede sobrescribir a otro y perder la garantía de incluir todos los tipos seleccionados.
  - Fallback silencioso a `Math.random()` si `window.crypto` no está disponible, contradiciendo la promesa de seguridad criptográfica.
- **Acciones:**
  - [x] Implementar *rejection sampling* en `getSecureRandomInt(max)` usando `Uint32Array` para distribución estrictamente uniforme.
  - [x] Construir la contraseña añadiendo primero un carácter obligatorio por cada conjunto activo, completar el resto desde el pool combinado y aplicar Fisher-Yates (eliminando cualquier posibilidad de sobrescritura).
  - [x] Eliminar el fallback silencioso a `Math.random()` (lanzar error controlado y mostrar aviso en el toast).
  - [x] Exportar `CHARACTER_SETS` o una función utilitaria para compartir el tamaño real del conjunto de símbolos.
- **Criterio de aceptación:** En 10.000 pruebas de longitud 4 con todos los tipos activos, el 100% contiene al menos 1 minúscula, 1 mayúscula, 1 número y 1 símbolo.

### 2. Unificar y corregir el cálculo de entropía y fortaleza
- **Archivos:** `src/utils/passwordStrength.ts`, `src/components/StrengthIndicator.astro`
- **Problemas detectados:**
  - `getCharsetSize()` suma `32` para símbolos, pero `CHARACTER_SETS.specialChars` contiene **26** caracteres (`!@#$%^&*()_+-=[]{}|;:,.<>?`), inflando los bits de entropía y el tiempo estimado de crackeo.
  - `StrengthIndicator.astro` duplica `getPoolSize()` en lugar de consumir el cálculo centralizado.
- **Acciones:**
  - [ ] Alinear el tamaño del conjunto de símbolos con la longitud real de `CHARACTER_SETS.specialChars` (o contarlo dinámicamente).
  - [ ] Devolver `entropy` y `charsetSize` desde `calculatePasswordStrength()` en `PasswordStrengthResult`.
  - [ ] Eliminar `getPoolSize()` duplicado en `StrengthIndicator.astro` y consumir los valores devueltos por `calculatePasswordStrength()`.
- **Criterio de aceptación:** Los bits de entropía y el tamaño del pool mostrados en la UI coinciden exactamente con el cálculo matemático sobre el conjunto real de caracteres.

### 3. Eliminar pantalla oculta (FOUC) y destello de tema al cargar
- **Archivo:** `src/layouts/Layout.astro`
- **Problemas detectados:**
  - El script añade `class="loading"` (`opacity: 0; visibility: hidden;`) a `<html>` y solo la retira en `window.load`. Si un recurso externo (como Google Fonts) tarda o falla sin conexión, toda la web permanece invisible.
  - `initializeTheme()` se ejecuta en un módulo del `<body>`, causando un destello claro→oscuro al recargar con tema oscuro guardado.
- **Acciones:**
  - [ ] Eliminar la clase `loading` que oculta todo el documento hasta `window.load`.
  - [ ] Añadir un pequeño script inline síncrono en `<head>` que lea `localStorage.getItem('password-generator-theme')` (o `prefers-color-scheme`) y aplique `.dark` / `.light` antes del primer pintado.
- **Criterio de aceptación:** Al recargar en modo oscuro o con red lenta/offline, la página se muestra de inmediato y con el tema correcto sin parpadeos.

---

## P1 — Accesibilidad, Usabilidad y SEO/PWA

### 4. Ajustes finos de accesibilidad
- **Archivos:** `src/layouts/Layout.astro`, `src/pages/index.astro`, `src/components/Toast.astro`
- **Problemas detectados:**
  - `.user-is-tabbing *:focus { outline: ... !important; }` pisa los anillos `focus-visible:ring-*` personalizados de los componentes.
  - `<main id="main-content">` no tiene `tabindex="-1"`, por lo que el enlace *"Skip to main content"* puede no trasladar el foco en todos los navegadores.
  - En `Toast.astro`, `#toast-container` tiene `role="status" aria-live="polite" aria-atomic="true"` mientras cada toast hijo también define `role="status"` o `role="alert"`, lo que puede provocar lecturas duplicadas o repetir toasts anteriores.
- **Acciones:**
  - [ ] Reemplazar `.user-is-tabbing *:focus` + sus listeners JS en `Layout.astro` por reglas limpias `:focus-visible`.
  - [ ] Añadir `tabindex="-1"` y `focus:outline-none` a `<main id="main-content">` en `index.astro`.
  - [ ] Dejar `aria-live` sin `aria-atomic="true"` en `#toast-container` (o gestionar el `role` únicamente en cada notificación individual).
- **Criterio de aceptación:** Navegación completa con `Tab`, salto al contenido principal funcional y anuncios únicos en lector de pantalla al copiar o generar.

### 5. Indicador visual de scroll horizontal en el campo de contraseña
- **Archivo:** `src/components/PasswordDisplay.astro`
- **Problema detectado:** En contraseñas largas (32–128 caracteres) ya se puede navegar y desplazarse con cursor, flechas y rueda del ratón, pero no hay señal visual de que existen más caracteres fuera del área visible.
- **Acciones:**
  - [ ] Añadir degradados sutiles (*edge fade*) en los bordes izquierdo y derecho del contenedor de `#password-visual`, visibles solo cuando `scrollLeft > 0` (izquierda) o `scrollLeft + clientWidth < scrollWidth` (derecha).
  - [ ] Mantener `pointer-events-none` en los degradados para no bloquear la selección de texto ni el cursor.
  - [ ] Recalcular al generar, redimensionar ventana (`resize`) y hacer scroll.
- **Criterio de aceptación:** El usuario distingue al instante si la contraseña continúa hacia la izquierda o derecha sin alterar el ancho ni bloquear la navegación.

### 6. Corregir activos inexistentes de SEO y PWA
- **Archivos:** `src/layouts/Layout.astro`, `public/manifest.webmanifest`, `public/sitemap.xml`, `public/`
- **Problemas detectados:**
  - `Layout.astro` referencia `/og-image.jpg` y `/twitter-image.jpg` (no existen en `public/`).
  - `manifest.webmanifest` referencia `/screenshot-wide.jpg` y `/screenshot-narrow.jpg` (no existen en `public/`).
  - Faltan iconos PNG (`192×192`, `512×512`) y `apple-touch-icon` para compatibilidad completa en iOS/Android.
  - `public/sitemap.xml` tiene `<lastmod>2025-04-27</lastmod>` fijo y desactualizado.
- **Acciones:**
  - [ ] Generar e incluir `/og-image.jpg` y `/twitter-image.jpg` (1200×630) reflejando el diseño actual.
  - [ ] Añadir iconos PNG (`192×192`, `512×512`) y `apple-touch-icon.png` (180×180), y enlazarlos en `Layout.astro` y `manifest.webmanifest`.
  - [ ] Añadir `/screenshot-wide.jpg` y `/screenshot-narrow.jpg` reales o eliminar esas entradas de `manifest.webmanifest` hasta crearlas.
  - [ ] Actualizar `lastmod` en `public/sitemap.xml` o automatizarlo con `@astrojs/sitemap`.
- **Criterio de aceptación:** Ningún `<link>`, meta tag Open Graph/Twitter ni entrada del manifest devuelve `404`.

---

## P2 — Higiene Técnica y Funciones de Alto Valor

### 7. Limpieza de `node_modules` y sincronización de documentación técnica
- **Archivos:** `node_modules/`, `src/components/HowItWorksSection.astro`, `src/components/FaQ.astro`
- **Problemas detectados:**
  - Quedan carpetas residuales de instalaciones mixtas (`.ignored_astro`, `.ignored_tailwindcss`, etc.), similares al conflicto previo de `cookie@1.0.2`.
  - `HowItWorksSection.astro` menciona el fallback a `Math.random()`, que dejará de existir tras el punto 1.
- **Acciones:**
  - [ ] Ejecutar reinstalación limpia: `Remove-Item -Recurse -Force node_modules; pnpm install` y verificar `pnpm build`.
  - [ ] Actualizar el bloque *Technical Implementation Details* de `HowItWorksSection.astro` para documentar *rejection sampling* y sin fallback inseguro.
  - [ ] Añadir 2 preguntas de alto valor a `FaQ.astro` (manteniendo `FAQPage` microdata):
    - *¿Qué diferencia hay entre una contraseña aleatoria y una passphrase?*
    - *¿Dónde y cómo debería guardar estas contraseñas?* (recomendando gestores como Bitwarden, 1Password o KeePassXC).

### 8. Opción *"Avoid ambiguous characters"* y controles útiles compactos
- **Archivos:** `src/utils/passwordGenerator.ts`, `src/components/PasswordOptions.astro`, `src/components/PasswordDisplay.astro`
- **Acciones (manteniendo el ajuste 100vh en escritorio):**
  - [ ] Añadir toggle compacto **"Avoid ambiguous"** para excluir `0/O`, `1/l/I` y similares (ideal al teclear contraseñas manualmente).
  - [ ] Añadir botón **Mostrar / Ocultar (ojo)** junto a las acciones de `PasswordDisplay.astro` para privacidad en pantalla compartida o lugares públicos.
  - [ ] Añadir atajo de teclado no intrusivo para regenerar (p. ej. `Alt + R` o `Ctrl/Cmd + Enter` cuando el foco esté dentro del generador) indicado en el `title` del botón.

### 9. Historial efímero en memoria (RAM) y modo *Passphrase*
- **Archivos:** `src/components/PasswordGenerator.astro`, nuevo módulo `src/utils/passphraseGenerator.ts` (opcional)
- **Acciones:**
  - [ ] **Historial solo en sesión (RAM, nunca `localStorage`):** icono discreto de reloj que abra un popover con las últimas 5 contraseñas generadas en la pestaña actual, con botón de copiar individual y acción *Clear*.
  - [ ] **Selector `Password | Passphrase`:** pestaña compacta en la cabecera de la tarjeta para generar frases de paso (4–6 palabras aleatorias con separador `-`, opción de capitalizar y añadir número), usando una wordlist local auditada (tipo EFF Short Wordlist).
  - [ ] **(Opcional) Generación por lotes:** desplegable o modal sencillo para generar 5–10 contraseñas a la vez sin afectar la altura del generador principal.

---

## P3 — Evolución y Diferenciación

### 10. Soporte Offline real (PWA completa)
- **Archivos:** `src/layouts/Layout.astro`, `public/sw.js` (nuevo), fuentes locales en `public/fonts/` o `@fontsource/inter`
- **Problema detectado:** Hoy la app funciona sin red una vez cargada, pero no se puede recargar offline ni conservar la fuente `Inter` (que viene de Google Fonts CDN).
- **Acciones:**
  - [ ] Embeber `Inter` localmente (p. ej. `@fontsource-variable/inter` o `.woff2` en `public/fonts/`) y eliminar peticiones externas a Google Fonts (mejora también la privacidad).
  - [ ] Registrar un Service Worker ligero para cachear HTML, CSS, JS y fuentes tras la primera carga.
- **Criterio de aceptación:** Con DevTools en modo *Offline*, la app recarga completa y genera contraseñas con la misma tipografía.

### 11. Internacionalización ligera (`EN / ES`)
- **Archivos:** `src/pages/index.astro` (y opcionalmente `src/pages/es/index.astro` o diccionario i18n en `src/i18n/`)
- **Acciones:**
  - [ ] Decidir si mantener la web 100% en inglés o añadir soporte nativo `EN / ES` mediante rutas estáticas (`/`, `/es/`) con `hreflang` y selector discreto junto a `ThemeToggle`.
  - [ ] Asegurar que `lang` en `<html>`, metadatos SEO, `FAQPage` y mensajes de toast coincidan con el idioma activo.

---

## Checklist Rápido de Verificación tras cada Bloque

- [ ] `pnpm build` termina con código `0` y sin warnings nuevos.
- [ ] Probado en **modo claro, oscuro y sistema**.
- [ ] El generador (`#generator`) cabe completo en `1280×720` y `1366×768` sin scroll vertical.
- [ ] Probado en móvil (`360×780` y `390×844`) sin desbordamiento horizontal.
- [ ] Navegación por teclado (`Tab`, `Shift+Tab`, `←/→`, `Home`, `End`, `Enter`, `Space`) verificada.
- [ ] Contraseñas de 4, 16 y 128 caracteres verificadas en lectura, scroll, selección y copia.
