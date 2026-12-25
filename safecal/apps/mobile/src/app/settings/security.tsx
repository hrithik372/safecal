import React from 'react';
import { useSafecal } from '@/store/SafecalStore';
import { Card, InfoPanel, ScreenContainer, ToggleRow } from '@/components/ui';

export default function SecuritySettingsScreen() {
  const { biometricVaultLock, setBiometricVaultLock } = useSafecal();

  return (
    <ScreenContainer>
      <Card>
        <ToggleRow
          icon="lock"
          label="Lock Medical & Policy Vault Cards"
          description="Keeps emergency contacts & shut-offs accessible immediately in crises."
          value={biometricVaultLock}
          onValueChange={setBiometricVaultLock}
        />
      </Card>

      <InfoPanel
        tone="safety"
        title="Encryption Model (MVP)"
        message="Local database contract uses SQLCipher (AES-256) with keys stored in iOS Keychain / Android Keystore. Zero ad or tracking SDKs are bundled."
      />
    </ScreenContainer>
  );
}
