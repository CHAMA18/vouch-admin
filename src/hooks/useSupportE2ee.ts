import { useCallback, useEffect, useState } from 'react';
import {
  decryptSupportEnvelope, encryptSupportEnvelope, ensureIdentity, fetchSupportKeyDirectory,
  type E2eeIdentity, type E2eeKeyDevice, type E2eeSupportEnvelope,
} from '../lib/e2ee';
import { errorMessage } from '../lib/api';

export interface SupportE2eeMessageLike {
  id: number;
  body: string;
  encrypted?: boolean;
  envelope?: E2eeSupportEnvelope | null;
}

export interface SupportDecryptedMessage {
  status: 'ok' | 'error';
  text?: string;
  error?: string;
}

export interface SupportE2eeState {
  identity: E2eeIdentity | null;
  identityError: string;
  directoryLoaded: boolean;
  directoryError: string;
  decrypted: Record<number, SupportDecryptedMessage>;
  ready: boolean;
  blockedReason: string;
  refreshKeys: () => void;
  encrypt: (text: string) => Promise<E2eeSupportEnvelope>;
}

// Admin-side key state for an encrypted support thread.
// Replies are wrapped for the conversation user's active devices and all active admin devices.
export function useSupportE2ee({
  myUserId, conversationId, targetUserId, messages,
}: {
  myUserId?: number;
  conversationId?: number | null;
  targetUserId?: number | null;
  messages: SupportE2eeMessageLike[];
}): SupportE2eeState {
  const [identity, setIdentity] = useState<E2eeIdentity | null>(null);
  const [identityError, setIdentityError] = useState('');
  const [directory, setDirectory] = useState<E2eeKeyDevice[]>([]);
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [tick, setTick] = useState(0);
  const [decrypted, setDecrypted] = useState<Record<number, SupportDecryptedMessage>>({});

  useEffect(() => {
    let cancelled = false;
    if (!myUserId) return;
    setIdentityError('');
    ensureIdentity(myUserId)
      .then((next) => { if (!cancelled) setIdentity(next); })
      .catch((err) => { if (!cancelled) setIdentityError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [myUserId]);

  useEffect(() => {
    let cancelled = false;
    if (!myUserId || !conversationId) return;
    setDirectoryLoaded(false);
    fetchSupportKeyDirectory(conversationId)
      .then((next) => {
        if (cancelled) return;
        setDirectory(next);
        setDirectoryLoaded(true);
        setDirectoryError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setDirectoryError(errorMessage(err));
        setDirectoryLoaded(true);
      });
    return () => { cancelled = true; };
  }, [myUserId, conversationId, tick, identity?.deviceId]);

  useEffect(() => {
    if (!myUserId || !conversationId) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 15000);
    const onFocus = () => setTick((value) => value + 1);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [myUserId, conversationId]);

  useEffect(() => {
    let cancelled = false;
    if (!myUserId || !identity || !directoryLoaded) return;
    const encrypted = messages.filter((message) => message.encrypted && message.envelope);
    if (!encrypted.length) {
      setDecrypted((current) => (Object.keys(current).length ? {} : current));
      return;
    }
    (async () => {
      const next: Record<number, SupportDecryptedMessage> = {};
      for (const message of encrypted) {
        try {
          const text = await decryptSupportEnvelope({
            envelope: message.envelope as E2eeSupportEnvelope,
            myUserId,
            identity,
            devices: directory,
          });
          next[message.id] = { status: 'ok', text };
        } catch (err) {
          next[message.id] = { status: 'error', error: errorMessage(err) };
        }
      }
      if (!cancelled) setDecrypted(next);
    })();
    return () => { cancelled = true; };
  }, [messages, myUserId, identity, directory, directoryLoaded]);

  const activeDevices = directory.filter((device) => !device.revokedAt);
  let blockedReason = '';
  if (!myUserId) {
    blockedReason = 'Sign in to use end-to-end encrypted support chat.';
  } else if (identityError) {
    blockedReason = identityError;
  } else if (directoryError) {
    blockedReason = directoryError;
  } else if (!identity || !directoryLoaded) {
    blockedReason = 'Setting up end-to-end encryption…';
  } else if (!targetUserId || !activeDevices.some((device) => Number(device.userId) === Number(targetUserId))) {
    blockedReason = 'This user has not set up end-to-end encryption yet. Ask them to open the support chat to create their keys.';
  }

  const refreshKeys = useCallback(() => setTick((value) => value + 1), []);

  const encrypt = useCallback(async (text: string): Promise<E2eeSupportEnvelope> => {
    if (!myUserId || !identity) {
      throw new Error(identityError || 'Encryption keys are not ready. Wait a moment and try again.');
    }
    if (!conversationId || !targetUserId) {
      throw new Error('Open the conversation before sending an encrypted reply.');
    }
    const fresh = await fetchSupportKeyDirectory(conversationId);
    setDirectory(fresh);
    setDirectoryLoaded(true);
    return encryptSupportEnvelope({
      text,
      senderUserId: myUserId,
      identity,
      devices: fresh,
      targetUserId,
    });
  }, [myUserId, identity, identityError, conversationId, targetUserId]);

  return {
    identity,
    identityError,
    directoryLoaded,
    directoryError,
    decrypted,
    ready: !blockedReason,
    blockedReason,
    refreshKeys,
    encrypt,
  };
}
