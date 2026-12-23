import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store.jsx';
import Icon from './Icon.jsx';
import { Avatar } from './ui.jsx';

const CallCtx = createContext({ startCall: () => {} });
export const useCall = () => useContext(CallCtx);

/** WebRTC voice / video calls. Signalling goes through the backend Socket.IO connection. */
export function CallProvider({ children }) {
  const { t, api, socket, toast } = useApp();
  const [call, setCall] = useState(null); // { id, peer, video, dir: 'out'|'in', phase: 'calling'|'ringing'|'connecting'|'active' }
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);

  const pc = useRef(null);
  const local = useRef(null);
  const remote = useRef(null);
  const callRef = useRef(null);
  const pendingIce = useRef([]);
  const sentIce = useRef([]);
  const incomingOffer = useRef(null);
  const remoteVideo = useRef(null);
  const localVideo = useRef(null);
  const audioCtx = useRef(null);
  const ringTimer = useRef(null);
  callRef.current = call;

  /* ---------- ringing ---------- */
  const stopRing = useCallback(() => { clearInterval(ringTimer.current); ringTimer.current = null; if (navigator.vibrate) navigator.vibrate(0); }, []);
  const startRing = useCallback(() => {
    stopRing();
    const beep = () => {
      if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
      try {
        audioCtx.current = audioCtx.current || new (window.AudioContext || window.webkitAudioContext)();
        const a = audioCtx.current;
        [0, 0.45].forEach((o) => {
          const x = a.createOscillator(), g = a.createGain();
          x.frequency.value = o ? 520 : 440; g.gain.value = 0.12;
          x.connect(g); g.connect(a.destination); x.start(a.currentTime + o); x.stop(a.currentTime + o + 0.35);
        });
      } catch { /* sound is optional */ }
    };
    beep();
    ringTimer.current = setInterval(beep, 2500);
  }, [stopRing]);

  /* ---------- cleanup ---------- */
  const cleanup = useCallback(() => {
    stopRing();
    if (local.current) local.current.getTracks().forEach((x) => x.stop());
    if (pc.current) { pc.current.onicecandidate = null; pc.current.ontrack = null; pc.current.onconnectionstatechange = null; pc.current.close(); }
    pc.current = null; local.current = null; remote.current = null;
    pendingIce.current = []; sentIce.current = []; incomingOffer.current = null;
    setCall(null); setSeconds(0); setMuted(false); setCamOff(false);
  }, [stopRing]);

  useEffect(() => { if (call && call.phase === 'active') { const t0 = Date.now(); const iv = setInterval(() => setSeconds(Math.floor((Date.now() - t0) / 1000)), 1000); return () => clearInterval(iv); } return undefined; }, [call && call.phase]); // eslint-disable-line

  // attach streams to the <video> elements whenever they exist
  useEffect(() => {
    if (remoteVideo.current && remote.current) remoteVideo.current.srcObject = remote.current;
    if (localVideo.current && local.current) localVideo.current.srcObject = local.current;
  });

  /* ---------- peer connection ---------- */
  async function makePC(stream, callId) {
    const { iceServers } = await api.ice().catch(() => ({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }));
    const p = new RTCPeerConnection({ iceServers });
    stream.getTracks().forEach((tr) => p.addTrack(tr, stream));
    remote.current = new MediaStream();
    p.ontrack = (e) => { e.streams[0].getTracks().forEach((tr) => remote.current.addTrack(tr)); if (remoteVideo.current) remoteVideo.current.srcObject = remote.current; };
    p.onicecandidate = (e) => {
      if (!e.candidate) return;
      const id = callRef.current && callRef.current.id;
      if (id) socket.emit('call:ice', { callId: id, candidate: e.candidate.toJSON() }); else sentIce.current.push(e.candidate.toJSON());
    };
    p.onconnectionstatechange = () => {
      if (p.connectionState === 'connected') setCall((c) => c && { ...c, phase: 'active' });
      if (p.connectionState === 'failed') hangup();
    };
    pc.current = p;
    return p;
  }

  async function getMedia(video) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: 'user' } : false });
      local.current = s;
      return s;
    } catch { toast(t('callPermDenied')); return null; }
  }

  /* ---------- outgoing ---------- */
  const startCall = useCallback(async (peer, video) => {
    if (callRef.current || !socket) return;
    const stream = await getMedia(video);
    if (!stream) return;
    setCall({ id: null, peer, video, dir: 'out', phase: 'calling' });
    try {
      const p = await makePC(stream);
      const offer = await p.createOffer();
      await p.setLocalDescription(offer);
      socket.emit('call:invite', { to: peer.id, video, offer: { type: offer.type, sdp: offer.sdp } }, (res) => {
        if (!res || res.error) { toast(res && res.error === 'busy' ? t('callBusy') : t('failed')); cleanup(); return; }
        // उत्तर येण्याआधीच फोन ठेवला असेल तर समोरची रिंग थांबवा
        if (!callRef.current) { socket.emit('call:end', { callId: res.callId }); return; }
        setCall((c) => c && { ...c, id: res.callId });
        callRef.current = { ...callRef.current, id: res.callId };
        sentIce.current.forEach((c) => socket.emit('call:ice', { callId: res.callId, candidate: c }));
        sentIce.current = [];
      });
    } catch { toast(t('failed')); cleanup(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, t, cleanup, toast]);

  /* ---------- incoming ---------- */
  const accept = async () => {
    const c = callRef.current;
    if (!c || c.dir !== 'in') return;
    stopRing();
    const stream = await getMedia(c.video);
    if (!stream) { socket.emit('call:decline', { callId: c.id }); cleanup(); return; }
    setCall({ ...c, phase: 'connecting' });
    try {
      const p = await makePC(stream);
      await p.setRemoteDescription(incomingOffer.current);
      pendingIce.current.forEach((x) => p.addIceCandidate(x).catch(() => {}));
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
      startRing();
    };
    const onAnswered = async ({ callId, answer }) => {
      const c = callRef.current;
      if (!c || c.id !== callId || !pc.current) return;
      setCall({ ...c, phase: 'connecting' });
      await pc.current.setRemoteDescription(answer);
      pendingIce.current.forEach((x) => pc.current.addIceCandidate(x).catch(() => {}));
      pendingIce.current = [];
    };
    const onIce = ({ callId, candidate }) => {
      const c = callRef.current;
      if (!c || c.id !== callId) return;
      if (pc.current && pc.current.remoteDescription) pc.current.addIceCandidate(candidate).catch(() => {});
      else pendingIce.current.push(candidate);
    };
    const onEnded = ({ callId, reason }) => {
      const c = callRef.current;
      if (!c || (c.id && c.id !== callId)) return;
      if (c.dir === 'out' && reason === 'missed') toast(t('callNoAnswer'));
      cleanup();
    };
    socket.on('call:incoming', onIncoming);
    socket.on('call:answered', onAnswered);
    socket.on('call:ice', onIce);
    socket.on('call:ended', onEnded);
    return () => { socket.off('call:incoming', onIncoming); socket.off('call:answered', onAnswered); socket.off('call:ice', onIce); socket.off('call:ended', onEnded); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, t]);

  const toggleMute = () => { const tr = local.current && local.current.getAudioTracks()[0]; if (tr) { tr.enabled = !tr.enabled; setMuted(!tr.enabled); } };
  const toggleCam = () => { const tr = local.current && local.current.getVideoTracks()[0]; if (tr) { tr.enabled = !tr.enabled; setCamOff(!tr.enabled); } };

  const ctx = useMemo(() => ({ startCall, inCall: !!call }), [startCall, call]);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');

  return (
    <CallCtx.Provider value={ctx}>
      {children}
      {call && call.phase === 'ringing' && (
        <div className="overlay callOverlay">
          <div className="callTop">
            <Avatar user={call.peer} size={110} ring />
            <div className="callInfo">{t(call.video ? 'incomingVideo' : 'incomingVoice', { name: call.peer.name })}</div>
          </div>
          <div className="callBtns">
            <button className="red" onClick={decline} aria-label="decline"><Icon name="phoneOff" size={26} /></button>
            <button className="green" onClick={accept} aria-label="accept"><Icon name="phone" size={26} /></button>
          </div>
        </div>
      )}
      {call && call.phase !== 'ringing' && (
        <div className={'overlay callOverlay' + (call.video ? ' vid' : '')}>
          <video ref={remoteVideo} className="remoteVideo" autoPlay playsInline />
          {call.video && <video ref={localVideo} className="localVideo" autoPlay playsInline muted />}
          <div className="callTop">
            <Avatar user={call.peer} size={96} ring />
            <div className="callName">{call.peer.name}</div>
            <div className="callInfo">{call.phase === 'calling' ? t('calling') : call.phase === 'connecting' ? t('connecting') : mm}</div>
          </div>
          <div className="callBtns">
            <button onClick={toggleMute}><Icon name={muted ? 'mute' : 'mic'} size={24} /></button>
            {call.video && <button onClick={toggleCam}><Icon name={camOff ? 'close' : 'camera'} size={24} /></button>}
            <button className="red" onClick={hangup} aria-label="end"><Icon name="phoneOff" size={26} /></button>
          </div>
        </div>
      )}
    </CallCtx.Provider>
  );
}
