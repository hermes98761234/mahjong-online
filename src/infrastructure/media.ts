// Voice and video as a mesh of one-way PeerJS calls: whoever turns a device on calls everyone else.
// No renegotiation and no "who calls whom" race; 4 players is at most 12 streams.
import { useEffect, useRef, useState } from 'react';
import type Peer from 'peerjs';
import type { MediaConnection } from 'peerjs';

export function useMedia(peer: Peer | null, peerIds: string[]) {
  const [wanted, setWanted] = useState({ audio: false, video: false });
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<Record<string, MediaStream>>({});
  const [error, setError] = useState<{ device: "camera" | "microphone"; name: string } | null>(null);
  const calls = useRef(new Map<string, { call: MediaConnection; stream: MediaStream }>());

  useEffect(() => {
    if (!wanted.audio && !wanted.video) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    const constraints = {
      audio: wanted.audio && { echoCancellation: true, noiseSuppression: true },
      video: wanted.video && { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20 } },
    };
    Promise.resolve()
      .then(() => navigator.mediaDevices.getUserMedia(constraints))
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        setError(null);
        setLocal((stream = s));
      })
      .catch((e) => {
        if (cancelled) return;
        setError({ device: wanted.video ? "camera" : "microphone", name: e.name });
        setWanted({ audio: false, video: false });
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      setLocal(null);
    };
  }, [wanted]);

  // Incoming calls are answered without media. Only streams from seated players are ever shown.
  useEffect(() => {
    if (!peer) return;
    const onCall = (call: MediaConnection) => {
      call.answer();
      call.on('stream', (s) => setRemote((r) => ({ ...r, [call.peer]: s })));
    };
    peer.on('call', onCall);
    return () => void peer.off('call', onCall);
  }, [peer]);

  const roster = peerIds.join(',');
  useEffect(() => {
    if (!peer) return;
    for (const [id, c] of calls.current) {
      if (c.stream !== local || !peerIds.includes(id)) {
        c.call.close();
        calls.current.delete(id);
      }
    }
    if (!local) return;
    for (const id of peerIds) {
      if (id !== peer.id && !calls.current.has(id)) calls.current.set(id, { call: peer.call(id, local), stream: local });
    }
  }, [peer, local, roster]);

  return {
    wanted,
    local,
    remote,
    error,
    toggle: (kind: 'audio' | 'video') => setWanted((w) => ({ ...w, [kind]: !w[kind] })),
  };
}
