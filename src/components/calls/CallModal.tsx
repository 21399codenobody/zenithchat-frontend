'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
    Phone, 
    PhoneOff, 
    Mic, 
    MicOff, 
    Video, 
    VideoOff, 
    ShieldCheck
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { getSocket } from '@/services/socket';
import { Niconne } from 'next/font/google';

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

const ICE_SERVERS = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
    ]
};

export const CallModal: React.FC<Props> = ({ callSession, onEndCall }) => {
    const [callStatus, setCallStatus] = useState<'ringing' | 'connected'>('ringing');
    const [duration, setDuration] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);

    const localVideoRef = useRef<HTMLVideoElement>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
    const ringtoneRef = useRef<HTMLAudioElement | null>(null);

    
    useEffect(() => {
        let interval: any;
        if (callStatus === 'connected') {
            interval = setInterval(() => setDuration(prev => prev + 1), 1000);
        }
        return () => clearInterval(interval);
    }, [callStatus]);

    const cleanupCall = useCallback(() => {
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track) => track.stop());
            localStreamRef.current = null;
        }
        if (peerConnectionRef.current) {
            peerConnectionRef.current.close();
            peerConnectionRef.current = null;
        }
        if(remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = null;
        }
        if(localVideoRef.current) {
            localVideoRef.current.srcObject = null;
        }
        setCallStatus('ringing');
        setDuration(0);
        setIsMuted(false);
        setIsVideoOff(false);
    }, []);

    useEffect(() => {
        if (!callSession) return;

        const socket = getSocket();
        const partnerId = (callSession.partner?._id || callSession.partner?.id || callSession.partner)?.toString();

        const pc = new RTCPeerConnection(ICE_SERVERS);
        peerConnectionRef.current = pc;

        pc.ontrack = (event) => {
            const remoteVideoEl = remoteVideoRef.current;
            if(!remoteVideoEl) return;
            let remoteStream = event.streams?.[0];
            if(!remoteStream) {
                remoteStream = remoteVideoEl.srcObject instanceof MediaStream ? remoteVideoEl.srcObject : new MediaStream();
                const alreadyExists =remoteStream.getTracks().some((t) => t.id === event.track.id);
                if(!alreadyExists) {
                    remoteStream.addTrack(event.track);
                }
            }
            if(remoteVideoEl.srcObject !== remoteStream) {
                remoteVideoEl.srcObject = remoteStream;
                remoteVideoEl.play().catch((err) => {
                    console.warn("Remote media autoplay prevented:", err);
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
                    audio: true,
                    video: callSession.callType === 'video'
                });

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
                }
            } catch (err) {
                console.error("Media permission error:", err);
                alert("Camera & Microphone access is required for calls.");
                cleanupCall();
                onEndCall();
            }
        };

        startLocalMedia();

        
        socket.on('call_accepted', async (data: any) => {
            if (pc.signalingState !== 'closed' && data?.signal) {
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(data.signal));
                    setCallStatus('connected');
                } catch (e) {
                    console.error("Error setting remote description:", e);
                }
            }
        });

        socket.on('ice_candidate', async (data: any) => {
            if (data?.candidate && pc.remoteDescription && pc.signalingState !== 'closed') {
                try {
                    await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
                } catch (e) {
                    console.error("Error adding ice candidate:", e);
                }
            }
        });

        socket.on('call_ended', () => {
            cleanupCall();
            onEndCall();
        });

        socket.on('call_rejected', () => {
            alert("Call declined.");
            cleanupCall();
            onEndCall();
        });

        socket.on('call_busy', () => {
            alert("User is busy.");
            cleanupCall();
            onEndCall();
        });

        return () => {
            socket.off('call_accepted');
            socket.off('ice_candidate');
            socket.off('call_ended');
            socket.off('call_rejected');
            socket.off('call_busy');
            cleanupCall();
        };
    }, [callSession, onEndCall, cleanupCall]);

    
    useEffect(() => {
    if (!callSession) return;


    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
        window.history.pushState(null, '', window.location.href);
        alert("You are on an active sovereign call. Please hang up to exit.");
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


useEffect(() => {
    if(!callSession || callStatus !== 'ringing') {
        if(ringtoneRef.current) {
            ringtoneRef.current.pause();
            ringtoneRef.current.currentTime = 0;
            ringtoneRef.current = null;
        }
        return;
    }
    const soundUrl = callSession.isIncoming ? '/public/Incoming.mp3' : '/public/Outgoing.mp3';
const audio = new Audio(soundUrl);
audio.loop = true;
ringtoneRef.current = audio;
audio.play().catch((err) => {
    console.warn("Ringtone autoplay blocked by browser", err);
});

return () => {
    audio.pause();
    audio.currentTime = 0;
};
}, [callSession, callStatus])

    if (!callSession) return null;

    const { partner, callType, isIncoming } = callSession;

    const handleAcceptCall = async () => {
        const pc = peerConnectionRef.current;
        const socket = getSocket();
        const partnerId = (partner?._id || partner?.id || partner)?.toString();

        if (pc && partnerId) {
            try {
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);

                socket.emit('answer_call', {
                    to: partnerId,
                    signal: answer
                });

                setCallStatus('connected');
            } catch (err) {
                console.error("Failed to accept call:", err);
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
                    callType,
                    chatId: callSession.chatId
                });
            }
        }

        cleanupCall();
        onEndCall();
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

    const toggleVideo = () => {
        if (localStreamRef.current) {
            const videoTrack = localStreamRef.current.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                setIsVideoOff(!videoTrack.enabled);
            }
        }
    };

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-2xl flex items-center justify-center p-4 select-none animate-in fade-in duration-200">
            <div className="w-full max-w-sm sm:max-w-md h-140 rounded-3xl bg-neutral-900/95 border border-cyan-500/25 shadow-2xl shadow-cyan-950/80 flex flex-col items-center justify-between p-6 relative overflow-hidden">
                
                
                <video 
                    ref={remoteVideoRef} 
                    autoPlay 
                    playsInline 
                    className={`absolute inset-0 w-full h-full object-cover z-0 ${callType === 'video' && callStatus === 'connected' ? 'block' : 'hidden'}`}
                />

                
                <div className="w-full flex items-center justify-between text-neutral-400 text-xs z-10">
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 font-bold uppercase tracking-wider text-[10px]">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Live WebRTC {callType}</span>
                    </span>
                    <span className="font-semibold text-neutral-300">
                        {callStatus === 'connected' ? formatTime(duration) : (isIncoming ? 'Incoming...' : 'Calling...')}
                    </span>
                </div>

                <div className={`flex flex-col items-center justify-center my-auto space-y-4 z-10 ${callType === 'video' && callStatus === 'connected' ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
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

                
                {callType === 'video' && (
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

                <div className="w-full pt-4 border-t border-neutral-800/80 flex items-center justify-center space-x-4 z-10">
                    {isIncoming && callStatus === 'ringing' ? (
                        <>
                            <button
                                onClick={handleHangup}
                                className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-500/30 transition hover:scale-105 active:scale-95 cursor-pointer"
                            >
                                <PhoneOff className="w-6 h-6" />
                            </button>
                            <button
                                onClick={handleAcceptCall}
                                className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 transition hover:scale-105 active:scale-95 cursor-pointer animate-bounce"
                            >
                                <Phone className="w-6 h-6" />
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                onClick={toggleMute}
                                className={`p-3.5 rounded-full border transition cursor-pointer ${
                                    isMuted ? 'bg-red-500/20 border-red-500/30 text-red-400' : 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                                }`}
                                title={isMuted ? "Unmute" : "Mute"}
                            >
                                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                            </button>

                            {callType === 'video' && (
                                <button
                                    onClick={toggleVideo}
                                    className={`p-3.5 rounded-full border transition cursor-pointer ${
                                        isVideoOff ? 'bg-red-500/20 border-red-500/30 text-red-400' : 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                                    }`}
                                >
                                    {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                                </button>
                            )}

                            <button
                                onClick={handleHangup}
                                className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-500/30 transition hover:scale-105 active:scale-95 cursor-pointer ml-2"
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