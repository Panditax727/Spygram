---
version: 1
slug: "mobile-src-screens-homescreen-tsx"
primary_target: "mobile/src/screens/HomeScreen.tsx"
related_targets: ["mobile/src/screens/ListsScreen.tsx","mobile/src/screens/HistoryScreen.tsx","mobile/src/screens/IncognitoScreen.tsx","mobile/src/screens/SettingsScreen.tsx"]
---

# Superficie: app Android Spygram (todas las pantallas)

Modo: Operate. Audiencia: el autor y amigos que instalan la APK; revisan seguidores en ratos sueltos, a menudo de noche. Tarea: escanear, revisar listas, dejar de seguir en tandas seguras, ver historias sin rastro. Restricciones: Expo/React Native, Material 3 en estructura (barra inferior de 5 destinos, Back del sistema, 48 dp), logo y nombre Spygram fijos.

## Direction contract

THESIS: La cuenta como una red de metro: cada relación es una línea de color con insignia numerada (L1–L5) y cada escaneo es un recorrido con estaciones. Rechaza la plantilla de "tarjeta grande con número + cuadrícula de estadísticas".

OWN-WORLD: Fondo andén #0E1621, superficie #121D2B, reglas #1E2A3A de un solo grosor, texto #F2F4F7 / #9AA6B6. Líneas planas: L1 rojo #E5383B, L2 ámbar #F6C026, L3 violeta #A26BF2, L4 verde #2BB673, L5 azul #3D7BF7. Insignias circulares de línea, trazo de recorrido de 6 dp, numerales Overpass Black tabulares; texto Overpass. Sin sombras, sin degradados salvo el logo.

STORY: El usuario ve de un vistazo cuántos hay en cada línea, entiende qué cambió desde el último viaje, entra a una línea y actúa con seguridad.

FIRST VIEWPORT: Barra superior con logo, "Spygram" y @usuario. Tarjeta de recorrido: estaciones Perfil → Seguidos → Seguidores → Comparar con trazo que se rellena y botón pill Escanear/Detener. Debajo "Tus líneas": filas de 64 dp con insignia, nombre, descripción y numeral grande a la derecha; tocar abre la lista. Barra inferior Material.

FORM: Red de Metro, candidata 5 de mi lista; seed:07e2c765a385d3d9. Señal: el recorrido de estaciones del escaneo (y del historial como línea de viajes). Movimiento: el tren/trazo avanza con ease-out; Reduce Motion lo salta.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
