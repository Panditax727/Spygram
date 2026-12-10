# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users
El autor y un círculo de amigos y conocidos que instalan la APK directamente (sin tienda). Usan la app en su propio teléfono Android con su cuenta personal de Instagram, normalmente en ratos sueltos: revisar quién dejó de seguirles, limpiar a quién siguen, o ver historias sin dejar rastro. Los amigos la instalan sin explicación previa, así que cada pantalla debe entenderse sola.

## Product Purpose
Spygram analiza las relaciones de seguimiento de la propia cuenta de Instagram: quién no te sigue de vuelta, a quién no sigues, quién te dejó de seguir y quién es nuevo desde el escaneo anterior. Permite dejar de seguir en tandas seguras, mantener una lista blanca y ver historias y publicaciones de forma anónima. El éxito es obtener respuestas fiables sin arriesgar la cuenta a un bloqueo de Instagram.

## Positioning
Todo ocurre en el teléfono: sin servidor intermedio, la sesión se guarda cifrada en el dispositivo y cada petición sale de la IP del propio usuario. Un freno de seguridad integrado (límites diarios, pausas entre tandas, pausa automática ante señales de bloqueo) protege la cuenta en lugar de exprimirla.

## Operating Context
- Inicio de sesión mediante un WebView de Instagram; la app nunca ve la contraseña.
- Escaneos que tardan minutos y avanzan con pausas aleatorias; la pantalla puede mantenerse encendida y hay notificación de progreso.
- Instagram responde a veces 429 o 404 cuando limita una sesión; la app debe comunicar estas pausas con calma y claridad.
- Bloqueo opcional con huella o rostro al abrir.

## Capabilities and Constraints
- Pantallas: Escaneo (inicio), Listas (No te siguen / No sigues / Perdidos / Nuevos / Lista blanca, con búsqueda, filtros, selección y unfollow por tandas), Incógnito (buscar usuario, ver historias y publicaciones), Historial (escaneos previos y unfollows), Ajustes (cuenta, sesión, bloqueo biométrico, consejos), Login y Bloqueo.
- Stack: Expo SDK 54, React Native 0.81, React Navigation (bottom tabs), Zustand, expo-sqlite; iconos de @expo/vector-icons.
- Datos locales: hasta 10 snapshots por cuenta, lista blanca, historial de unfollows.
- Idioma: español.

## Brand Commitments
- Nombre "Spygram" y el logo existente (assets/logo.svg: cuadrado redondeado con degradado rosa y un ojo con iris) se mantienen.
- Todo lo demás de la identidad visual puede cambiar (rediseño completo confirmado por el usuario).

## Evidence on Hand
- Datos reales de uso en el dispositivo (cientos de seguidores/seguidos, historial de escaneos y unfollows). No inventar métricas, testimonios ni cifras de usuarios.

## Product Principles
1. La cuenta del usuario vale más que la velocidad: ante la duda, frenar y explicar.
2. Respuestas fiables: nunca mostrar diferencias inventadas por datos incompletos.
3. Privado por diseño: nada sale del teléfono salvo hacia Instagram.
4. Comprensible sin tutorial para alguien que la instala por recomendación de un amigo.
