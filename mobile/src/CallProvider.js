import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, Text, Vibration, View } from 'react-native';
import { mediaDevices, RTCIceCandidate, RTCPeerConnection, RTCSessionDescription, RTCView } from 'react-native-webrtc';
import { useApp } from './store.js';
import { Avatar } from './ui.js';

const CallCtx = createContext({ startCall: () => {}, inCall: false });
export const useCall = () => useContext(CallCtx);

/** Voice / video calls over WebRTC. Needs a development build (react-native-webrtc is not in Expo Go). */
export function CallProvider({ children }) {
  const { t, api, socket, toast, colors } = useApp();
  const [call, setCall] = useState(null); // { id, peer, video, dir: 'out'|'in', phase }
  const [remoteStream, setRemoteStream] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);

  const pc = useRef(null);
  const local = useRef(null);
  const callRef = useRef(null);
  const pendingIce = useRef([]);
  const sentIce = useRef([]);
  const incomingOffer = useRef(null);
  callRef.current = call;

  const cleanup = useCallback(() => {
    Vibration.cancel();
    if (local.current) local.current.getTracks().forEach((x) => x.stop());
    if (pc.current) { try { pc.current.close(); } catch { /* already closed */ } }
    pc.current = null; local.current = null;
    pendingIce.current = []; sentIce.current = []; incomingOffer.current = null;
    setCall(null); setRemoteStream(null); setLocalStream(null); setSeconds(0); setMuted(false); setCamOff(false);
  }, []);

  useEffect(() => {
    if (call && call.phase === 'active') {
      const t0 = Date.now();
      const iv = setInterval(() => setSeconds(Math.floor((Date.now() - t0) / 1000)), 1000);
      return () => clearInterval(iv);
    }
    return undefined;
  }, [call && call.phase]); // eslint-disable-line

  async function getMedia(video) {
    try {
      const s = await mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: 'user' } : false });
      local.current = s; setLocalStream(s);
      return s;
    } catch { toast(t('callPermDenied')); return null; }
  }

  async function makePC(stream) {
    const { iceServers } = await api.ice().catch(() => ({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }));
    const p = new RTCPeerConnection({ iceServers });
    stream.getTracks().forEach((tr) => p.addTrack(tr, stream));
    p.addEventListener('track', (e) => { if (e.streams && e.streams[0]) setRemoteStream(e.streams[0]); });
    p.addEventListener('icecandidate', (e) => {
      if (!e.candidate) return;
      const id = callRef.current && callRef.current.id;
      const c = e.candidate.toJSON ? e.candidate.toJSON() : e.candidate;
      if (id) socket.emit('call:ice', { callId: id, candidate: c }); else sentIce.current.push(c);
    });
    p.addEventListener('connectionstatechange', () => {
      if (p.connectionState === 'connected') setCall((c) => c && { ...c, phase: 'active' });
      if (p.connectionState === 'failed') hangup();
    });
    pc.current = p;
    return p;
  }

  const startCall = useCallback(async (peer, video) => {
    if (callRef.current || !socket) return;
    const stream = await getMedia(video);
    if (!stream) return;
    setCall({ id: null, peer, video, dir: 'out', phase: 'calling' });
    try {
      const p = await makePC(stream);
      const offer = await p.createOffer({});
      await p.setLocalDescription(offer);
      socket.emit('call:invite', { to: peer.id, video, offer: { type: offer.type, sdp: offer.sdp } }, (res) => {
        if (!res || res.error) { toast(res && res.error === 'busy' ? t('callBusy') : t('failed')); cleanup(); return; }
        setCall((c) => c && { ...c, id: res.callId });
        callRef.current = { ...callRef.current, id: res.callId };
        sentIce.current.forEach((c) => socket.emit('call:ice', { callId: res.callId, candidate: c }));
        sentIce.current = [];
      });
    } catch { toast(t('failed')); cleanup(); }
  }, [socket, t, cleanup, toast]); // eslint-disable-line

  const accept = async () => {
    const c = callRef.current;
    if (!c || c.dir !== 'in') return;
    Vibration.cancel();
    const stream = await getMedia(c.video);
    if (!stream) { socket.emit('call:decline', { callId: c.id }); cleanup(); return; }
    setCall({ ...c, phase: 'connecting' });
    try {
      const p = await makePC(stream);
      await p.setRemoteDescription(new RTCSessionDescription(incomingOffer.current));
      for (const x of pendingIce.current) await p.addIceCandidate(new RTCIceCandidate(x)).catch(() => {});
      pendingIce.current = [];
      const ans = await p.createAnswer();
      await p.setLocalDescription(ans);
      socket.emit('call:answer', { callId: c.id, answer: { type: ans.type, sdp: ans.sdp } });
    } catch { toast(t('failed')); socket.emit('call:end', { callId: c.id }); cleanup(); }
  };
  const decline = () => { const c = callRef.current; if (c) socket.emit('call:decline', { callId: c.id }); cleanup(); };
  function hangup() { const c = callRef.current; if (c && c.id) socket.emit('call:end', { callId: c.id }); cleanup(); }

  useEffect(() => {
    if (!socket) return undefined;
    const onIncoming = (d) => {
      if (callRef.current) { socket.emit('call:decline', { callId: d.callId }); return; }
      incomingOffer.current = d.offer;
      setCall({ id: d.callId, peer: { id: d.from, name: d.name }, video: d.video, dir: 'in', phase: 'ringing' });
      Vibration.vibrate([0, 500, 400, 500], true);
    };
    const onAnswered = async ({ callId, answer }) => {
      const c = callRef.current;
      if (!c || c.id !== callId || !pc.current) return;
      setCall({ ...c, phase: 'connecting' });
      await pc.current.setRemoteDescription(new RTCSessionDescription(answer));
      for (const x of pendingIce.current) await pc.current.addIceCandidate(new RTCIceCandidate(x)).catch(() => {});
      pendingIce.current = [];
    };
    const onIce = ({ callId, candidate }) => {
      const c = callRef.current;
      if (!c || c.id !== callId) return;
      if (pc.current && pc.current.remoteDescription) pc.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      else pendingIce.current.push(candidate);
    };
    const onEnded = ({ callId, reason }) => {
      const c = callRef.current;
      if (!c || (c.id && c.id !== callId)) return;
      if (c.dir === 'out' && reason === 'missed') toast(t('callNoAnswer'));
      cleanup();
    };
    socket.on('call:incoming', onIncoming); socket.on('call:answered', onAnswered); socket.on('call:ice', onIce); socket.on('call:ended', onEnded);
    return () => { socket.off('call:incoming', onIncoming); socket.off('call:answered', onAnswered); socket.off('call:ice', onIce); socket.off('call:ended', onEnded); };
  }, [socket, t]); // eslint-disable-line

  const toggleMute = () => { const tr = local.current && local.current.getAudioTracks()[0]; if (tr) { tr.enabled = !tr.enabled; setMuted(!tr.enabled); } };
  const toggleCam = () => { const tr = local.current && local.current.getVideoTracks()[0]; if (tr) { tr.enabled = !tr.enabled; setCamOff(!tr.enabled); } };

  const ctx = useMemo(() => ({ startCall, inCall: !!call }), [startCall, call]);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  const round = (bg) => ({ width: 68, height: 68, borderRadius: 34, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' });

  return (
    <CallCtx.Provider value={ctx}>
      {children}
      <Modal visible={!!call} animationType="fade" onRequestClose={() => { if (call && call.phase === 'ringing') decline(); else hangup(); }}>
        {call && (
          <View style={{ flex: 1, backgroundColor: '#0c0720' }}>
            {call.video && remoteStream && call.phase !== 'ringing' && <RTCView streamURL={remoteStream.toURL()} style={{ ...StyleAbs }} objectFit="cover" />}
            {call.video && localStream && call.phase !== 'ringing' && !camOff && (
              <RTCView streamURL={localStream.toURL()} style={{ position: 'absolute', top: 50, right: 14, width: 100, height: 150, borderRadius: 12 }} objectFit="cover" mirror zOrder={1} />
            )}
            <View style={{ alignItems: 'center', marginTop: 120, gap: 10 }}>
              <Avatar user={call.peer} size={100} ring />
              <Text style={{ color: '#fff', fontSize: 24, fontWeight: '700' }}>{call.peer.name}</Text>
              <Text style={{ color: '#d8d0ff', fontSize: 16 }}>
                {call.phase === 'ringing' ? t(call.video ? 'incomingVideo' : 'incomingVoice', { name: call.peer.name })
                  : call.phase === 'calling' ? t('calling') : call.phase === 'connecting' ? t('connecting') : mm}
              </Text>
            </View>
            <View style={{ position: 'absolute', bottom: 60, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 26 }}>
              {call.phase === 'ringing' ? (
                <>
                  <Pressable onPress={decline} style={round('#e5484d')}><Text style={{ fontSize: 28 }}>📵</Text></Pressable>
                  <Pressable onPress={accept} style={round('#2bb673')}><Text style={{ fontSize: 28 }}>📞</Text></Pressable>
                </>
              ) : (
                <>
                  <Pressable onPress={toggleMute} style={round('rgba(255,255,255,0.18)')}><Text style={{ fontSize: 26 }}>{muted ? '🔇' : '🎤'}</Text></Pressable>
                  {call.video && <Pressable onPress={toggleCam} style={round('rgba(255,255,255,0.18)')}><Text style={{ fontSize: 26 }}>{camOff ? '🚫' : '📷'}</Text></Pressable>}
                  <Pressable onPress={hangup} style={round('#e5484d')}><Text style={{ fontSize: 28 }}>📵</Text></Pressable>
                </>
              )}
            </View>
          </View>
        )}
      </Modal>
    </CallCtx.Provider>
  );
}

const StyleAbs = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 };
