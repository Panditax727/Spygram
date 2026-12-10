import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const LOCK_KEY = 'spygram.applock.enabled';

export async function isBiometricAvailable(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  return hasHardware && enrolled;
}

export async function isLockEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(LOCK_KEY)) === '1';
}

export async function setLockEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(LOCK_KEY, enabled ? '1' : '0');
}

let inFlight = false;

export interface AuthOutcome {
  success: boolean;
  /** Mensaje para el usuario cuando no se pudo desbloquear (null si canceló él mismo). */
  message: string | null;
}

const MESSAGES: Record<string, string | null> = {
  user_cancel: null,
  system_cancel: 'Android cerró el aviso de huella. Vuelve a intentarlo.',
  app_cancel: 'El aviso de huella se cerró. Vuelve a intentarlo.',
  lockout: 'Demasiados intentos con la huella. Desbloquea con el PIN del teléfono.',
  not_enrolled: 'No hay huellas registradas en el teléfono.',
  not_available: 'El sensor de huella no está disponible ahora mismo.',
  authentication_failed: 'No se reconoció la huella. Vuelve a intentarlo.',
  timeout: 'Se agotó el tiempo. Vuelve a intentarlo.',
};

/**
 * Pide autenticación biométrica, con el PIN/patrón del teléfono como respaldo.
 * Cancela cualquier aviso anterior que se haya quedado colgado (por ejemplo, uno
 * abierto mientras la pantalla estaba bloqueada) antes de abrir uno nuevo.
 */
export async function authenticate(): Promise<AuthOutcome> {
  if (inFlight) {
    try { await LocalAuthentication.cancelAuthenticate(); } catch { /* nada que cancelar */ }
  }
  inFlight = true;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Desbloquea Spygram',
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false,
    });
    if (result.success) return { success: true, message: null };
    const msg = MESSAGES[result.error];
    return { success: false, message: msg === undefined ? `No se pudo desbloquear (${result.error}).` : msg };
  } catch (e) {
    return { success: false, message: `No se pudo abrir el aviso de huella: ${(e as Error).message}` };
  } finally {
    inFlight = false;
  }
}
