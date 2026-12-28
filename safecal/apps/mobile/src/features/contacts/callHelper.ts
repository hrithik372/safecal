import { Alert, Linking } from 'react-native';

/**
 * Initiates a phone dial ONLY after explicit user confirmation.
 * Never places calls automatically.
 */
export function confirmAndCall(label: string, phoneNumber: string, isOfficial = false): void {
  const cleanNumber = phoneNumber.replace(/[^\d+*#]/g, '');
  if (!cleanNumber) {
    Alert.alert('Invalid Number', 'No dialable phone number is saved for this entry.');
    return;
  }

  Alert.alert(
    isOfficial ? 'Call Official Emergency Service?' : 'Call Emergency Contact?',
    `Open phone dialer for ${label} (${phoneNumber})?`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: `Call ${phoneNumber}`,
        style: isOfficial ? 'destructive' : 'default',
        onPress: () => {
          Linking.openURL(`tel:${cleanNumber}`).catch(() => {
            Alert.alert('Unable to Open Dialer', `Please dial ${phoneNumber} manually.`);
          });
        },
      },
    ],
  );
}
