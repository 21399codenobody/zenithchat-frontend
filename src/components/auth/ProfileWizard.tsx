'use client';

import React, { useState, useRef } from 'react';
import { Camera, Loader2, ArrowRight, Sparkles } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

interface Props {
    onComplete: () => void;
}

export const ProfileWizard: React.FC<Props> = ({ onComplete }) => {
    const { user, completeProfile, isLoading, error: serverError } = useAuthStore();

    
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [userName, setUserName] = useState('');
    const [bio, setBio] = useState('');
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [localError, setLocalError] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    
    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                setLocalError("Image size must be less than 5MB.");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviewImage(reader.result as string);
                setLocalError(null);
            };
            reader.readAsDataURL(file);
        }
    };

    
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLocalError(null);

        
        if (!firstName.trim() || !lastName.trim()) {
            setLocalError("Both First Name and Last Name are strictly mandatory!");
            return;
        }

        const success = await completeProfile({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            userName: userName.trim() ? userName.trim().toLowerCase() : undefined,
            bio: bio.trim(),
            profilePic: previewImage || ""
        });

        if (success) {
            onComplete(); 
        }
    };

    return (
        <div className="w-full max-w-105 mx-auto p-5 sm:p-7 rounded-3xl bg-neutral-900/80 backdrop-blur-2xl border border-cyan-500/20 shadow-[0_0_50px_rgba(6,182,212,0.12)] select-none animate-in fade-in duration-200">
            
            
            <div className="text-center mb-5">
                <div className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[10px] font-bold tracking-wider uppercase mb-2">
                    <Sparkles className="w-3 h-3" />
                    <span>Identity Setup</span>
                </div>
                <h2 className="text-xl font-bold text-white tracking-wide">
                    Complete Your Profile
                </h2>
                <p className="text-neutral-400 text-xs mt-1">
                    Set up your real name and identity to start messaging.
                </p>
            </div>

            
            {(localError || serverError) && (
                <div className="mb-4 p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs text-center animate-in shake duration-150 font-medium">
                    {localError || serverError}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
                
                
                <div className="text-center mb-2">
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleImageSelect} 
                        accept="image/*" 
                        className="hidden" 
                    />
                    <div 
                        onClick={() => fileInputRef.current?.click()}
                        className={`w-24 h-24 mx-auto rounded-full flex items-center justify-center cursor-pointer transition overflow-hidden relative ${
                            previewImage 
                                ? 'border-2 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)]' 
                                : 'bg-neutral-950/70 border-2 border-dashed border-neutral-700 hover:border-cyan-400'
                        }`}
                    >
                        {previewImage ? (
                            <img src={previewImage} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                            <Camera className="w-7 h-7 text-neutral-500 hover:text-cyan-400 transition" />
                        )}
                    </div>
                    <span className="text-[10px] text-neutral-500 mt-1 block">Tap to set photo (Optional)</span>
                </div>

                
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5">
                            First Name *
                        </label>
                        <input
                            type="text"
                            placeholder="John"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-neutral-950/70 border border-neutral-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400 transition"
                            autoFocus
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5">
                            Last Name *
                        </label>
                        <input
                            type="text"
                            placeholder="Doe"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-neutral-950/70 border border-neutral-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400 transition"
                        />
                    </div>
                </div>

                
                <div>
                    <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5">
                        Username (@handle)
                    </label>
                    <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-cyan-400 text-xs font-bold">@</span>
                        <input
                            type="text"
                            placeholder={user?.userName || "username"}
                            value={userName}
                            onChange={(e) => setUserName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                            className="w-full pl-8 pr-3 py-2.5 bg-neutral-950/70 border border-neutral-800 rounded-xl text-white placeholder-neutral-600 text-xs sm:text-sm focus:outline-none focus:border-cyan-400 transition"
                        />
                    </div>
                </div>

                
                <div>
                    <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5">
                        Bio
                    </label>
                    <input
                        type="text"
                        maxLength={150}
                        placeholder="Hey there! I am using Zenith."
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-neutral-950/70 border border-neutral-800 rounded-xl text-white placeholder-neutral-600 text-xs sm:text-sm focus:outline-none focus:border-cyan-400 transition"
                    />
                </div>

                
                <button
                    type="submit"
                    disabled={isLoading || !firstName.trim() || !lastName.trim()}
                    className="w-full flex items-center justify-center space-x-2 py-3.5 rounded-xl bg-linear-to-r from-sky-500 via-cyan-400 to-blue-600 text-neutral-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/25 transition disabled:opacity-40 cursor-pointer mt-4"
                >
                    {isLoading ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Setting up your vault...</span>
                        </>
                    ) : (
                        <>
                            <span>Finish & Enter Chat</span>
                            <ArrowRight className="w-4 h-4" />
                        </>
                    )}
                </button>
            </form>
        </div>
    );
};