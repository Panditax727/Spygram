import { Alert } from 'react-native';

/** Alert.alert envuelto en promesa: resuelve true si el usuario confirma. */
export function confirmAlert(
  title: string,
  message: string,
  confirmText = 'Continuar',
  destructive = false
): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}
