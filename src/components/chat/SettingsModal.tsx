'use client';

import React, { useState, useEffect } from 'react';
import { 
    X, 
    User, 
    Shield, 
    Camera, 
    Sparkles,
    Edit3,
    Copy,
    Check,
    ArrowLeft,
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { useAuthStore } from '@/store/useAuthStore';
import { userService } from '@/services/api';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    initialTab?: 'profile' | 'privacy';
}

export const SettingsModal: React.FC<Props> = ({ isOpen, onClose, initialTab = 'profile' }) => {
    const { user, completeProfile } = useAuthStore();
    const [activeTab, setActiveTab] = useState<'profile' | 'privacy'>(initialTab);
    const [isEditing, setIsEditing] = useState(false);
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [bio, setBio] = useState('');
    const [userName, setUserName] = useState('');
    const [previewAvatar, setPreviewAvatar] = useState<string | null>(null);

    const [lastSeenVis, setLastSeenVis] = useState<'everyone' | 'contacts' | 'nobody'>('everyone');
    const [allowSensitive, setAllowSensitive] = useState<boolean>(false);

    const [isLoading, setIsLoading] = useState(false);
    const [savedMsg, setSavedMsg] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isUsernameCopied, setIsUsernameCopied] = useState(false);

    useEffect(() => {
        if (isOpen && user) {
            setFirstName(user.firstName || '');
            setLastName(user.lastName || '');
            setBio(user.bio || '');
            setUserName(user.userName || '');
            setPreviewAvatar(user.profilePic || null);

            setLastSeenVis((user as any)?.privacySettings?.lastSeenVisibility || 'everyone');
            setAllowSensitive(Boolean((user as any)?.privacySettings?.allowSensitiveContent));
            setError(null);
            setSavedMsg(null);
            setIsEditing(false); 
        }
    }, [isOpen, user]);

    if (!isOpen) return null;

    const handleCopyUsername = () => {
        if (user?.userName) {
            navigator.clipboard.writeText(`@${user?.userName}`);
            setIsUsernameCopied(true);
            setTimeout(() => setIsUsernameCopied(false), 2000);
        }
    };

    const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                setError("Avatar size must be less than 5MB.");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviewAvatar(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSavedMsg(null);

        if (!firstName.trim() || !lastName.trim()) {
            setError("Both First Name and Last Name are strictly mandatory!");
            return;
        }

        setIsLoading(true);

        try {
            const success = await completeProfile({
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                userName: userName.trim().toLowerCase(),
                bio: bio.trim(),
                profilePic: previewAvatar || ""
            });

            if (success) {
                setSavedMsg("Profile updated successfully!");
                setIsEditing(false);
                setTimeout(() => setSavedMsg(null), 2500);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || "Failed to update profile.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSavePrivacy = async () => {
        setIsLoading(true);
        setError(null);
        setSavedMsg(null);

        try {
            await userService.updatePrivacy({
                lastSeenVisibility: lastSeenVis,
                allowSensitiveContent: allowSensitive
            });

            if (user) {
                (user as any).privacySettings = {
                    lastSeenVisibility: lastSeenVis,
                    allowSensitiveContent: allowSensitive
                };
            }

            setSavedMsg("Privacy rules applied!");
            setTimeout(() => setSavedMsg(null), 2500);
        } catch (err: any) {
            setError(err.response?.data?.message || "Failed to update privacy settings.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none animate-in fade-in duration-200">
            <div className="w-full max-w-md h-145 bg-neutral-900 border border-cyan-500/25 rounded-3xl p-6 shadow-2xl shadow-cyan-950/80 flex flex-col justify-between">
                
                {/* হেডার */}
                <div>
                    <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                        <div className="flex items-center space-x-2 text-cyan-400">
                            <Sparkles className="w-4 h-4" />
                            <h3 className="text-sm font-bold text-white tracking-wide">
                                {activeTab === 'profile' ? (isEditing ? "Edit Profile" : "My Profile") : "Privacy Settings"}
                            </h3>
                        </div>
                        <button onClick={onClose} className="p-1 rounded-full text-neutral-400 hover:text-white transition cursor-pointer">
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* ট্যাব সুইচ */}
                    <div className="grid grid-cols-2 gap-2 p-1 bg-neutral-950/80 border border-neutral-800 rounded-2xl mt-4">
                        <button
                            type="button"
                            onClick={() => { setActiveTab('profile'); setError(null); }}
                            className={`flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                                activeTab === 'profile'
                                    ? 'bg-cyan-500 text-neutral-950 shadow-md shadow-cyan-500/20'
                                    : 'text-neutral-400 hover:text-white'
                            }`}
                        >
                            <User className="w-3.5 h-3.5" />
                            <span>My Profile</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => { setActiveTab('privacy'); setError(null); }}
                            className={`flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                                activeTab === 'privacy'
                                    ? 'bg-cyan-500 text-neutral-950 shadow-md shadow-cyan-500/20'
                                    : 'text-neutral-400 hover:text-white'
                            }`}
                        >
                            <Shield className="w-3.5 h-3.5" />
                            <span>Privacy Rules</span>
                        </button>
                    </div>
                </div>

                {savedMsg && (
                    <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs text-center font-medium">
                        {savedMsg}
                    </div>
                )}
                {error && (
                    <div className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs text-center">
                        {error}
                    </div>
                )}

                {/* ========================================================== */}
                {/* ১. প্রোফাইল ট্যাব (ভিউ মোড বনাম এডিট মোড)                   */}
                {/* ========================================================== */}
                {activeTab === 'profile' ? (
                    !isEditing ? (
                        /* 🎯 ১.১ TELEGRAM PROFILE VIEWER MODE */
                        <div className="flex-1 overflow-y-auto space-y-5 py-2 custom-scrollbar text-center">
                            
                            <div className="flex flex-col items-center justify-center space-y-2 mt-2">
                                <Avatar 
                                    src={user?.profilePic} 
                                    name={user?.firstName || 'Me'} 
                                    size="xl" 
                                    isOnline={true}
                                />
                                <div>
                                    <h2 className="text-lg font-bold text-white tracking-wide">
                                        {`${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Zenith User'}
                                    </h2>
                                    <span className="text-xs text-emerald-400 font-medium">online</span>
                                </div>
                            </div>

                            {/* কার্ড ইনফো */}
                            <div className="bg-neutral-950/70 border border-neutral-800/80 rounded-2xl p-4 space-y-3 text-left">
                                {user?.phoneNumber && (
                                    <div>
                                        <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Phone Number</span>
                                        <span className="text-xs font-semibold text-white tracking-wider">{user.phoneNumber}</span>
                                    </div>
                                )}

                                <div>
                                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Username</span>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-cyan-400">@{user?.userName || 'user'}</span>
                                        <button 
                                            onClick={handleCopyUsername}
                                            className="text-neutral-500 hover:text-white transition cursor-pointer"
                                            title="Copy Handle"
                                        >
                                            {isUsernameCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Bio</span>
                                    <p className="text-xs text-neutral-300 leading-relaxed mt-0.5">
                                        {user?.bio || "Hey there! I am using Zenith."}
                                    </p>
                                </div>
                            </div>

                            {/* এডিট প্রোফাইল বাটন */}
                            <button
                                type="button"
                                onClick={() => setIsEditing(true)}
                                className="w-full flex items-center justify-center space-x-2 py-3 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 font-bold text-xs uppercase tracking-wider transition cursor-pointer"
                            >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit Profile Info</span>
                            </button>
                        </div>
                    ) : (
                        /* 🎯 ১.২ PROFILE EDIT MODE (WITH DYNAMIC PLACEHOLDERS) */
                        <form onSubmit={handleUpdateProfile} className="flex-1 overflow-y-auto space-y-4 py-2 custom-scrollbar">
                            
                            <div className="flex items-center justify-between pb-1 border-b border-neutral-800">
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="flex items-center space-x-1 text-xs text-neutral-400 hover:text-white transition cursor-pointer"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Back to View</span>
                                </button>
                                <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">Editing</span>
                            </div>

                            <div className="flex flex-col items-center justify-center">
                                <label className="relative cursor-pointer group">
                                    <Avatar 
                                        src={previewAvatar || undefined} 
                                        name={firstName || user?.firstName || 'User'} 
                                        size="xl" 
                                    />
                                    <div className="absolute inset-0 rounded-2xl bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition border border-cyan-400">
                                        <Camera className="w-5 h-5 text-white" />
                                    </div>
                                    <input 
                                        type="file" 
                                        accept="image/*" 
                                        onChange={handleAvatarSelect} 
                                        className="hidden" 
                                    />
                                </label>
                                <span className="text-[10px] text-neutral-500 mt-1">Tap avatar to change photo</span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">First Name *</label>
                                    <input 
                                        type="text"
                                        value={firstName}
                                        /* 🎯 ডাইনামিক প্লেসহোল্ডার (ডাটাবেজ থেকে) */
                                        placeholder={user?.firstName || "First Name"}
                                        onChange={(e) => setFirstName(e.target.value)}
                                        className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-cyan-400"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Last Name *</label>
                                    <input 
                                        type="text"
                                        value={lastName}
                                        /* 🎯 ডাইনামিক প্লেসহোল্ডার (ডাটাবেজ থেকে) */
                                        placeholder={user?.lastName || "Last Name"}
                                        onChange={(e) => setLastName(e.target.value)}
                                        className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-cyan-400"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Username (@handle)</label>
                                <div className="relative flex items-center">
                                    <span className="absolute left-3 text-cyan-400 text-xs font-bold">@</span>
                                    <input 
                                        type="text"
                                        value={userName}
                                        placeholder={user?.userName || "username"}
                                        onChange={(e) => setUserName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                                        className="w-full pl-7 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-cyan-400"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">Bio</label>
                                <textarea 
                                    rows={2}
                                    maxLength={150}
                                    value={bio}
                                    /* 🎯 ডাইনামিক প্লেসহোল্ডার (ডাটাবেজ থেকে) */
                                    placeholder={user?.bio || "Tell us about yourself..."}
                                    onChange={(e) => setBio(e.target.value)}
                                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-cyan-400 resize-none"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading || !firstName.trim() || !lastName.trim()}
                                className="w-full py-3 rounded-xl bg-linear-to-r from-sky-500 via-cyan-400 to-blue-600 text-neutral-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/25 cursor-pointer disabled:opacity-40"
                            >
                                {isLoading ? "Saving Changes..." : "Save Profile Changes"}
                            </button>
                        </form>
                    )
                ) : (
                    /* ২. প্রাইভেসি সেটিংস ট্যাব */
                    <div className="flex-1 overflow-y-auto space-y-5 py-3 custom-scrollbar text-left">
                        <div>
                            <div className="mb-2">
                                <span className="text-xs font-bold text-white block">Who can see my Last Seen?</span>
                                <span className="text-[10px] text-neutral-500">Manage who can see when you were last online.</span>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                {(['everyone', 'contacts', 'nobody'] as const).map((opt) => (
                                    <button
                                        key={opt}
                                        type="button"
                                        onClick={() => setLastSeenVis(opt)}
                                        className={`py-2 px-2 rounded-xl text-xs font-bold capitalize transition border cursor-pointer ${
                                            lastSeenVis === opt 
                                                ? 'bg-cyan-500/15 border-cyan-500 text-cyan-400' 
                                                : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                                        }`}
                                    >
                                        {opt === 'everyone' ? 'Everyone' : opt === 'contacts' ? 'Contacts' : 'Nobody'}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-neutral-950/70 border border-neutral-800 flex items-center justify-between">
                            <div>
                                <span className="text-xs font-bold text-white block">Sensitive Content (18+)</span>
                                <span className="text-[10px] text-neutral-500">Show mature public channels</span>
                            </div>

                            <button
                                type="button"
                                onClick={() => setAllowSensitive(!allowSensitive)}
                                className={`w-11 h-6 rounded-full transition p-1 cursor-pointer ${
                                    allowSensitive ? 'bg-cyan-500' : 'bg-neutral-800'
                                }`}
                            >
                                <div className={`w-4 h-4 rounded-full bg-neutral-950 transition-all ${
                                    allowSensitive ? 'translate-x-5' : 'translate-x-0'
                                }`} />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleSavePrivacy}
                            disabled={isLoading}
                            className="w-full py-3 rounded-xl bg-linear-to-r from-sky-500 via-cyan-400 to-blue-600 text-neutral-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/25 cursor-pointer disabled:opacity-40"
                        >
                            {isLoading ? "Locking Privacy..." : "Apply Privacy Rules"}
                        </button>
                    </div>
                )}

                <div className="pt-2 border-t border-neutral-800 text-center">
                    <span className="text-[10px] text-neutral-500 font-mono">
                        Zenith Sovereign Protocol v1.0.0
                    </span>
                </div>

            </div>
        </div>
    );
};