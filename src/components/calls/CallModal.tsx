'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    Phone,
    PhoneOff,
    Mic,
    MicOff,
    Video,
    VideoOff,
    ShieldCheck,
    Volume2,
    VolumeX,
    Monitor,
    MonitorOff
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { getSocket } from '@/services/socket';

export interface CallSession {
    partner: any;
    callType: 'audio' | 'video';
    isIncoming: boolean;
    chatId?: string;
    signal?: any;
}

interface Props {
    callSession: CallSession | null;
    onEndCall: () => void;
}

const turnUsername = process.env.NEXT_PUBLIC_TURN_USERNAME;
const turnPassword = process.env.NEXT_PUBLIC_TURN_PASSWORD;

const ICE_SERVERS: RTCConfiguration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.relay.metered.ca:80' },
        ...(turnUsername && turnPassword
            ? [
                  {
                      urls: 'turn:global.relay.metered.ca:80',
                      username: turnUsername,
                      credential: turnPassword,
                  },
                  {
                      urls: 'turn:global.relay.metered.ca:80?transport=tcp',
                      username: turnUsername,
                      credential: turnPassword,
                  },
                  {
                      urls: 'turn:global.relay.metered.ca:443',
                      username: turnUsername,
                      credential: turnPassword,
                  },
                  {
                      urls: 'turns:global.relay.metered.ca:443?transport=tcp',
                      username: turnUsername,
                      credential: turnPassword,
                  },
              ]
            : []),
    ],
};

export const CallModal: React.FC<Props> = ({ callSession, onEndCall }) => {
    const [callStatus, setCallStatus] = useState<'ringing' | 'connected'>('ringing');
    const [activeCallType, setActiveCallType] = useState<'audio' | 'video'>(callSession?.callType || 'audio');
    const [duration, setDuration] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);
    const [isScreenSharing, setIsScreenSharing] = useState(false);

    const localVideoRef = useRef<HTMLVideoElement>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const screenStreamRef = useRef<MediaStream | null>(null);
    const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
    const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

    
    const ringtoneRef = useRef<HTMLAudioElement | null>(null);
    const isIncomingRingingRef = useRef(false);
    const onEndCallRef = useRef(onEndCall);
    onEndCallRef.current = onEndCall;

    useEffect(() => {
        if (callSession) {
            setActiveCallType(callSession.callType);
        }
    }, [callSession]);

    useEffect(() => {
        isIncomingRingingRef.current = Boolean(
            callSession && callStatus === 'ringing' && callSession.isIncoming
        );
    }, [callSession, callStatus]);

    
    useEffect(() => {
        if (!ringtoneRef.current) {
            ringtoneRef.current = new Audio('/Incoming.mp3');
            ringtoneRef.current.loop = true;
        }

        const unlockAudio = () => {
            const audio = ringtoneRef.current;
            if (!audio || isIncomingRingingRef.current) return;

            audio.muted = true;
            audio.play()
                .then(() => {
                    if (!isIncomingRingingRef.current) {
                        audio.pause();
                        audio.currentTime = 0;
                    }
                    audio.muted = false;
                })
                .catch(() => {
                    audio.muted = false;
                });
        };

        window.addEventListener('pointerdown', unlockAudio, { once: true });
        window.addEventListener('keydown', unlockAudio, { once: true });
        return () => {
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
    }, []);

    
    useEffect(() => {
        const audio = ringtoneRef.current;

        if (!callSession || callStatus !== 'ringing') {
            if (audio) {
                audio.pause();
                audio.currentTime = 0;
            }
            return;
        }

        
        if (callSession.isIncoming) {
            if (audio) {
                audio.muted = false;
                audio.currentTime = 0;
                audio.play().catch((err) => {
                    console.warn('Incoming ringtone autoplay blocked:', err);
                });
            }
            return () => {
                if (audio) {
                    audio.pause();
                    audio.currentTime = 0;
                }
            };
        }

        
        let audioCtx: AudioContext | null = null;
        let ringTimer: ReturnType<typeof setInterval> | undefined;

        const playRingback = () => {
            try {
                const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                if (!AudioCtx) return;
                if (!audioCtx) audioCtx = new AudioCtx();
                if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

                const now = audioCtx.currentTime;
                const gain = audioCtx.createGain();
                gain.gain.setValueAtTime(0.001, now);
                gain.gain.exponentialRampToValueAtTime(0.05, now + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
                gain.connect(audioCtx.destination);

                [440, 480].forEach((freq) => {
                    if (!audioCtx) return;
                    const osc = audioCtx.createOscillator();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now);
                    osc.connect(gain);
                    osc.start(now);
                    osc.stop(now + 1.0);
                });
            } catch {
                
            }
        };

        playRingback();
        ringTimer = setInterval(playRingback, 3000);

        return () => {
            if (ringTimer) clearInterval(ringTimer);
            if (audioCtx && audioCtx.state !== 'closed') {
                audioCtx.close().catch(() => {});
            }
        };
    }, [callSession, callStatus]);

    
    useEffect(() => {
        let interval: ReturnType<typeof setInterval> | undefined;
        if (callStatus === 'connected') {
            interval = setInterval(() => setDuration((prev) => prev + 1), 1000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [callStatus]);

    
    const cleanupCall = useCallback(() => {
        if (ringtoneRef.current) {
            ringtoneRef.current.pause();
            ringtoneRef.current.currentTime = 0;
        }
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track) => track.stop());
            localStreamRef.current = null;
        }
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((track) => track.stop());
            screenStreamRef.current = null;
        }
        if (peerConnectionRef.current) {
            peerConnectionRef.current.close();
            peerConnectionRef.current = null;
        }
        if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = null;
            remoteVideoRef.current.muted = false;
        }
        if (localVideoRef.current) {
            localVideoRef.current.srcObject = null;
        }
        pendingCandidatesRef.current = [];
        setCallStatus('ringing');
        setDuration(0);
        setIsMuted(false);
        setIsSpeakerMuted(false);
        setIsVideoOff(false);
        setIsScreenSharing(false);
    }, []);

    
    useEffect(() => {
        if (!callSession) return;

        const socket = getSocket();
        const partnerId = (callSession.partner?._id || callSession.partner?.id || callSession.partner)?.toString();

        const pc = new RTCPeerConnection(ICE_SERVERS);
        peerConnectionRef.current = pc;

        const flushIceCandidates = async () => {
            while (pendingCandidatesRef.current.length > 0) {
                const candidate = pendingCandidatesRef.current.shift();
                if (candidate && pc.signalingState !== 'closed') {
                    try {
                        await pc.addIceCandidate(new RTCIceCandidate(candidate));
                    } catch (e) {
                        console.error('Queued ICE candidate error:', e);
                    }
                }
            }
        };

        
        pc.oniceconnectionstatechange = () => {
            console.log('WebRTC ICE State:', pc.iceConnectionState);
            if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
                setCallStatus('connected');
            }
        };

        
        pc.ontrack = (event) => {
            const remoteVideoEl = remoteVideoRef.current;
            if (!remoteVideoEl) return;

            if (event.track.kind === 'video') {
                setActiveCallType('video');
            }

            let remoteStream = event.streams?.[0];

            if (!remoteStream) {
                remoteStream =
                    remoteVideoEl.srcObject instanceof MediaStream
                        ? remoteVideoEl.srcObject
                        : new MediaStream();

                const alreadyExists = remoteStream
                    .getTracks()
                    .some((t) => t.id === event.track.id);

                if (!alreadyExists) {
                    remoteStream.addTrack(event.track);
                }
            }

            if (remoteVideoEl.srcObject !== remoteStream) {
                remoteVideoEl.srcObject = remoteStream;
                remoteVideoEl.play().catch((err) => {
                    console.warn('Remote media autoplay prevented:', err);
                });
            }
        };

        pc.onicecandidate = (event) => {
            if (event.candidate && partnerId) {
                socket.emit('ice_candidate', {
                    to: partnerId,
                    candidate: event.candidate
                });
            }
        };

        const startLocalMedia = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: true,
                        },
                    video: callSession.callType === 'video'
                });

                if (pc.signalingState === 'closed') {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }

                localStreamRef.current = stream;
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = stream;
                }

                stream.getTracks().forEach((track) => pc.addTrack(track, stream));

                if (!callSession.isIncoming) {
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);

                    socket.emit('call_user', {
                        userToCall: partnerId,
                        signalData: offer,
                        callType: callSession.callType,
                        chatId: callSession.chatId
                    });
                } else if (callSession.signal) {
                    await pc.setRemoteDescription(new RTCSessionDescription(callSession.signal));
                    await flushIceCandidates();
                }
            } catch (err) {
                console.error('Media permission error:', err);
                alert('Camera & Microphone access is required for calls.');
                cleanupCall();
                onEndCallRef.current();
            }
        };

        startLocalMedia();

        socket.on('call_accepted', async (data: any) => {
            const signal = data?.signal || (data?.sdp ? data : null);
            if (pc.signalingState !== 'closed' && signal) {
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(signal));
                    await flushIceCandidates();
                    setCallStatus('connected');
                } catch (e) {
                    console.error('Error setting remote description:', e);
                }
            }
        });

        socket.on('ice_candidate', async (data: any) => {
            const rawCandidate = data?.candidate ?? data;
            if (!rawCandidate?.candidate || pc.signalingState === 'closed') return;

            if (pc.remoteDescription) {
                try {
                    await pc.addIceCandidate(new RTCIceCandidate(rawCandidate));
                } catch (e) {
                    console.error('Error adding ice candidate:', e);
                }
            } else {
                pendingCandidatesRef.current.push(rawCandidate);
            }
        });

        socket.on('renegotiate_offer', async (data: any) => {
            const signal = data?.signal || (data?.sdp ? data : null);
            if (pc.signalingState !== 'closed' && signal) {
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(signal));
                    await flushIceCandidates();
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    socket.emit('renegotiate_answer', { to: partnerId, signal: answer });
                } catch (err) {
                    console.error('Renegotiate offer error:', err);
                }
            }
        });

        socket.on('renegotiate_answer', async (data: any) => {
            const signal = data?.signal || (data?.sdp ? data : null);
            if (pc.signalingState !== 'closed' && signal) {
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(signal));
                    await flushIceCandidates();
                } catch (err) {
                    console.error('Renegotiate answer error:', err);
                }
            }
        });

        socket.on('call_ended', () => {
            cleanupCall();
            onEndCallRef.current();
        });

        socket.on('call_rejected', () => {
            alert('Call declined.');
            cleanupCall();
            onEndCallRef.current();
        });

        socket.on('call_busy', () => {
            alert('User is busy on another call.');
            cleanupCall();
            onEndCallRef.current();
        });

        socket.on('call_failed', (data: any) => {
            alert(data?.message || 'Call failed.');
            cleanupCall();
            onEndCallRef.current();
        });

        return () => {
            socket.off('call_accepted');
            socket.off('ice_candidate');
            socket.off('renegotiate_offer');
            socket.off('renegotiate_answer');
            socket.off('call_ended');
            socket.off('call_rejected');
            socket.off('call_busy');
            socket.off('call_failed');
            cleanupCall();
        };
    }, [callSession, cleanupCall]);

    
    useEffect(() => {
        if (!callSession) return;

        window.history.pushState(null, '', window.location.href);
        const handlePopState = () => {
            window.history.pushState(null, '', window.location.href);
            alert('You are on an active sovereign call. Please hang up to exit.');
        };
        window.addEventListener('popstate', handlePopState);

        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('popstate', handlePopState);
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [callSession]);

    if (!callSession) return null;

    const { partner, isIncoming } = callSession;

    const triggerRenegotiation = async () => {
        const pc = peerConnectionRef.current;
        const socket = getSocket();
        const partnerId = (partner?._id || partner?.id || partner)?.toString();
        if (!pc || !partnerId || pc.signalingState === 'closed') return;

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('renegotiate_offer', { to: partnerId, signal: offer });
    };

    const handleAcceptCall = async () => {
        if (ringtoneRef.current) {
            ringtoneRef.current.pause();
            ringtoneRef.current.currentTime = 0;
        }

        const pc = peerConnectionRef.current;
        const socket = getSocket();
        const partnerId = (partner?._id || partner?.id || partner)?.toString();

        if (pc && partnerId) {
            try {
                if (!pc.remoteDescription && callSession.signal) {
                    await pc.setRemoteDescription(new RTCSessionDescription(callSession.signal));
                }

                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);

                socket.emit('answer_call', {
                    to: partnerId,
                    signal: answer
                });

                setCallStatus('connected');
            } catch (err) {
                console.error('Failed to accept call:', err);
            }
        }
    };

    const handleHangup = () => {
        const socket = getSocket();
        const partnerId = (partner?._id || partner?.id || partner)?.toString();

        if (partnerId) {
            if (isIncoming && callStatus === 'ringing') {
                socket.emit('reject_call', { to: partnerId });
            } else {
                socket.emit('end_call', {
                    to: partnerId,
                    duration,
                    callType: activeCallType,
                    chatId: callSession.chatId
                });
            }
        }

        cleanupCall();
        onEndCallRef.current();
    };

    const toggleMute = () => {
        if (localStreamRef.current) {
            const audioTrack = localStreamRef.current.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsMuted(!audioTrack.enabled);
            }
        }
    };

    const toggleSpeaker = () => {
        if (remoteVideoRef.current) {
            remoteVideoRef.current.muted = !remoteVideoRef.current.muted;
            setIsSpeakerMuted(remoteVideoRef.current.muted);
        }
    };

    const toggleVideo = async () => {
        const pc = peerConnectionRef.current;
        const localStream = localStreamRef.current;
        if (!localStream || !pc) return;

        const existingVideoTrack = localStream.getVideoTracks()[0];

        if (existingVideoTrack) {
            existingVideoTrack.enabled = !existingVideoTrack.enabled;
            setIsVideoOff(!existingVideoTrack.enabled);
        } else {
            try {
                const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
                const newVideoTrack = videoStream.getVideoTracks()[0];

                localStream.addTrack(newVideoTrack);
                pc.addTrack(newVideoTrack, localStream);

                if (localVideoRef.current && !isScreenSharing) {
                    localVideoRef.current.srcObject = localStream;
                }

                setActiveCallType('video');
                setIsVideoOff(false);
                await triggerRenegotiation();
            } catch (err) {
                console.error('Failed to enable camera:', err);
                alert('Camera permission is required to enable video.');
            }
        }
    };

    const stopScreenShare = async () => {
        const pc = peerConnectionRef.current;
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }

        if (pc && pc.signalingState !== 'closed') {
            const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
            const cameraTrack = localStreamRef.current?.getVideoTracks()[0] || null;
            if (videoSender) {
                await videoSender.replaceTrack(cameraTrack).catch(() => {});
            }
        }

        if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
        }

        setIsScreenSharing(false);
    };

    const toggleScreenShare = async () => {
        const pc = peerConnectionRef.current;
        if (!pc) return;

        if (isScreenSharing) {
            await stopScreenShare();
            return;
        }

        if (!navigator.mediaDevices?.getDisplayMedia) {
            alert('Screen sharing is not supported on this browser/device.');
            return;
        }

        try {
            const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
            const screenTrack = screenStream.getVideoTracks()[0];
            screenStreamRef.current = screenStream;

            const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');

            if (videoSender) {
                await videoSender.replaceTrack(screenTrack);
            } else {
                pc.addTrack(screenTrack, screenStream);
                await triggerRenegotiation();
            }

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = screenStream;
            }

            setActiveCallType('video');
            setIsScreenSharing(true);

            screenTrack.onended = () => {
                stopScreenShare();
            };
        } catch (err) {
            console.warn('Screen share cancelled or failed:', err);
        }
    };

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    const showRemoteVideo = activeCallType === 'video' && callStatus === 'connected';
    const hasLocalVideoPreview = activeCallType === 'video' || isScreenSharing;

    return (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-2xl flex items-center justify-center p-4 select-none animate-in fade-in duration-200">
            <div className="w-full max-w-sm sm:max-w-md h-140 max-h-[90vh] rounded-3xl bg-neutral-900/95 border border-cyan-500/25 shadow-2xl shadow-cyan-950/80 flex flex-col items-center justify-between p-6 relative overflow-hidden">

                
                <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className={`absolute inset-0 w-full h-full object-cover z-0 transition-opacity duration-200 ${
                        showRemoteVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                />

                
                <div className="w-full flex items-center justify-between text-neutral-400 text-xs z-10">
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 font-bold uppercase tracking-wider text-[10px]">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Live WebRTC {activeCallType}</span>
                    </span>
                    <span className="font-semibold text-neutral-300">
                        {callStatus === 'connected' ? formatTime(duration) : (isIncoming ? 'Incoming...' : 'Calling...')}
                    </span>
                </div>

                
                <div className={`flex flex-col items-center justify-center my-auto space-y-4 z-10 ${showRemoteVideo ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                    <div className="relative">
                        {callStatus === 'ringing' && (
                            <div className="absolute inset-0 rounded-full bg-cyan-400/20 animate-ping duration-1000" />
                        )}
                        <Avatar
                            src={partner?.profilePic}
                            name={partner?.firstName || 'User'}
                            size="xl"
                        />
                    </div>
                    <div className="text-center">
                        <h2 className="text-xl font-bold text-white tracking-wide truncate max-w-xs">
                            {partner ? `${partner.firstName || ''} ${partner.lastName || ''}`.trim() || `@${partner.userName}` : 'User'}
                        </h2>
                        <p className="text-xs text-neutral-400 mt-1">
                            {partner?.phoneNumber || `@${partner?.userName || 'user'}`}
                        </p>
                    </div>
                </div>

                
                {hasLocalVideoPreview && (
                    <div className="absolute top-14 right-4 w-28 h-36 rounded-2xl bg-black border-2 border-cyan-400 overflow-hidden shadow-lg z-20">
                        <video
                            ref={localVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full h-full object-cover"
                        />
                    </div>
                )}

                
                <div className="w-full pt-4 border-t border-neutral-800/80 flex flex-wrap items-center justify-center gap-3 z-10">
                    {isIncoming && callStatus === 'ringing' ? (
                        <>
                            <button
                                onClick={handleHangup}
                                className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-500/30 transition hover:scale-105 active:scale-95 cursor-pointer"
                                title="Decline Call"
                            >
                                <PhoneOff className="w-6 h-6" />
                            </button>
                            <button
                                onClick={handleAcceptCall}
                                className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 transition hover:scale-105 active:scale-95 cursor-pointer animate-bounce"
                                title="Accept Call"
                            >
                                <Phone className="w-6 h-6" />
                            </button>
                        </>
                    ) : (
                        <>
                            
                            <button
                                onClick={toggleMute}
                                className={`p-3.5 rounded-full border transition cursor-pointer ${
                                    isMuted
                                        ? 'bg-red-500/20 border-red-500/30 text-red-400'
                                        : 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                                }`}
                                title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
                            >
                                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                            </button>

                            
                            <button
                                onClick={toggleSpeaker}
                                className={`p-3.5 rounded-full border transition cursor-pointer ${
                                    isSpeakerMuted
                                        ? 'bg-red-500/20 border-red-500/30 text-red-400'
                                        : 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                                }`}
                                title={isSpeakerMuted ? 'Unmute Speaker' : 'Mute Speaker'}
                            >
                                {isSpeakerMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                            </button>

                            
                            <button
                                onClick={toggleVideo}
                                className={`p-3.5 rounded-full border transition cursor-pointer ${
                                    isVideoOff || activeCallType === 'audio'
                                        ? 'bg-red-500/20 border-red-500/30 text-red-400'
                                        : 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                                }`}
                                title={isVideoOff || activeCallType === 'audio' ? 'Turn On Video' : 'Turn Off Video'}
                            >
                                {isVideoOff || activeCallType === 'audio' ? (
                                    <VideoOff className="w-5 h-5" />
                                ) : (
                                    <Video className="w-5 h-5" />
                                )}
                            </button>

                            
                            {callStatus === 'connected' && (
                                <button
                                    onClick={toggleScreenShare}
                                    className={`p-3.5 rounded-full border transition cursor-pointer ${
                                        isScreenSharing
                                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                                            : 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                                    }`}
                                    title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
                                >
                                    {isScreenSharing ? <MonitorOff className="w-5 h-5" /> : <Monitor className="w-5 h-5" />}
                                </button>
                            )}

                            
                            <button
                                onClick={handleHangup}
                                className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-500/30 transition hover:scale-105 active:scale-95 cursor-pointer"
                                title="End Call"
                            >
                                <PhoneOff className="w-6 h-6" />
                            </button>
                        </>
                    )}
                </div>

            </div>
        </div>
    );
};
