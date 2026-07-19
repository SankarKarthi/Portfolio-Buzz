import { useRouter } from 'next/router';
import { useEffect } from 'react';
import { useAuth } from '../lib/auth-context';
import { logout } from '@/lib/auth';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Shield, User, LogOut, Link, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { PageLoader } from '@/components/ui/page-loader';
import { usePortfolio } from '../lib/portfolio-context';
import { buildApiUrl, getApiHeaders } from '../lib/api-helpers';
import { useState } from 'react';

export default function SettingsPage() {
    const router = useRouter();
    const { userEmail, isLoading: isAuthLoading } = useAuth();
    const { currentPortfolio } = usePortfolio();

    const [kiteStatus, setKiteStatus] = useState<any>(null);
    const [isKiteLoading, setIsKiteLoading] = useState(true);
    const [apiKey, setApiKey] = useState('');
    const [apiSecret, setApiSecret] = useState('');
    const [isSavingCreds, setIsSavingCreds] = useState(false);

    useEffect(() => {
        if (userEmail) {
            fetchKiteStatus();
        }
    }, [userEmail]);

    const fetchKiteStatus = async () => {
        try {
            setIsKiteLoading(true);
            const url = buildApiUrl(userEmail, 'kite/status');
            const res = await fetch(url, { headers: getApiHeaders() });
            const data = await res.json();
            if (data.success) {
                setKiteStatus(data);
                if (data.api_key) {
                    setApiKey(data.api_key);
                }
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsKiteLoading(false);
        }
    };

    const handleConnectKite = async () => {
        try {
            const url = buildApiUrl(userEmail, 'kite/login-url');
            const res = await fetch(url, { headers: getApiHeaders() });
            const data = await res.json();
            if (data.success && data.login_url) {
                localStorage.setItem('kite_sync_portfolio_id', currentPortfolio?.portfolio_id || 'default');
                localStorage.setItem('kite_sync_portfolio_name', currentPortfolio?.portfolio_name || 'My Portfolio');
                window.location.href = data.login_url;
            } else {
                alert(data.message || 'Failed to generate Kite login URL');
            }
        } catch (e) {
            console.error(e);
            alert('Failed to connect to Zerodha Kite');
        }
    };

    const handleSaveCredentials = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!apiKey || !apiSecret) {
            alert('Please enter both Kite API Key and API Secret');
            return;
        }
        try {
            setIsSavingCreds(true);
            const url = buildApiUrl(userEmail, 'kite/credentials');
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    ...getApiHeaders(),
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ api_key: apiKey, api_secret: apiSecret })
            });
            const data = await res.json();
            if (data.success) {
                localStorage.setItem('kite_sync_portfolio_id', currentPortfolio?.portfolio_id || 'default');
                localStorage.setItem('kite_sync_portfolio_name', currentPortfolio?.portfolio_name || 'My Portfolio');
                
                if (data.login_url) {
                    window.location.href = data.login_url;
                } else {
                    alert('Credentials saved, but could not generate login URL');
                    fetchKiteStatus();
                }
            } else {
                alert(data.message || 'Failed to save credentials');
            }
        } catch (e) {
            console.error(e);
            alert('Failed to configure Zerodha Kite credentials');
        } finally {
            setIsSavingCreds(false);
        }
    };

    const handleDisconnectKite = async () => {
        if (!confirm('Are you sure you want to disconnect from Zerodha Kite and clear credentials?')) return;
        try {
            const url = buildApiUrl(userEmail, 'kite/disconnect');
            const res = await fetch(url, { method: 'POST', headers: getApiHeaders() });
            const data = await res.json();
            if (data.success) {
                setKiteStatus({ connected: false, has_credentials: false });
                setApiKey('');
                setApiSecret('');
            }
        } catch (e) {
            console.error(e);
            alert('Failed to disconnect');
        }
    };

    const handleLogout = () => {
        logout();
        router.push('/');
    };

    useEffect(() => {
        if (!isAuthLoading && !userEmail) {
            router.push('/');
        }
        document.documentElement.setAttribute('data-theme', 'dark');
    }, [router, isAuthLoading, userEmail]);

    if (isAuthLoading) {
        return (
            <div className="flex-1 flex items-center justify-center min-h-screen">
                <PageLoader
                    messages={[
                        "Loading settings...",
                        "Fetching your account...",
                        "Almost ready..."
                    ]}
                    subtitle="Preparing your settings"
                />
            </div>
        );
    }

    return (
        <div className="flex flex-col h-screen relative overflow-hidden bg-black">
            <div className="flex-none p-6 md:p-8 pb-0 z-10 max-w-[1600px] mx-auto w-full">
                {/* Manual Header for Consistency */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-white via-blue-100 to-emerald-100 bg-clip-text text-transparent">
                        Settings
                    </h1>
                    <p className="text-zinc-400">Manage your account preferences</p>
                </div>
            </div>

            <div className="flex-1 px-6 md:px-8 pb-6 md:pb-8 overflow-y-auto scrollbar-hide max-w-[1600px] mx-auto w-full">
                {/* Profile Settings */}
                <div className="bg-white/5 border border-white/10 backdrop-blur-sm rounded-2xl p-8 shadow-xl">
                    <div className="flex items-center gap-4 mb-8">
                        <div className="p-3 bg-blue-500/20 rounded-xl text-blue-400">
                            <User size={24} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white">Account Profile</h2>
                            <p className="text-neutral-400">Manage your account information and preferences</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                            <Label className="text-neutral-400 uppercase text-[10px] font-bold tracking-widest">Email Address</Label>
                            <Input
                                value={userEmail || ''}
                                disabled
                                className="bg-white/5 border-white/10 text-neutral-300"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-neutral-400 uppercase text-[10px] font-bold tracking-widest">Account Type</Label>
                            <div className="flex items-center gap-2 h-10 px-3 bg-blue-500/10 border border-blue-500/20 rounded-md text-blue-400 font-semibold text-sm">
                                <Shield size={16} />
                                Pro Member
                            </div>
                        </div>
                    </div>
                </div>

                {/* Zerodha Kite Integration */}
                <div className="bg-white/5 border border-white/10 backdrop-blur-sm rounded-2xl p-8 shadow-xl my-8">
                    <div className="flex items-center gap-4 mb-8">
                        <div className="p-3 bg-emerald-500/20 rounded-xl text-emerald-400">
                            <Link size={24} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white">Broker Integrations</h2>
                            <p className="text-neutral-400">Connect your Zerodha Kite account to sync holdings</p>
                        </div>
                    </div>

                    <div className="p-6 bg-zinc-900/40 border border-zinc-800/80 rounded-xl">
                        {isKiteLoading ? (
                            <div className="flex justify-center p-4">
                                <RefreshCw className="animate-spin text-zinc-400" size={24} />
                            </div>
                        ) : kiteStatus?.connected ? (
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
                                        <CheckCircle size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-white text-base">Zerodha Kite Connect</h3>
                                        <p className="text-emerald-400 text-sm font-medium">
                                            Connected as <span className="font-mono text-white">{kiteStatus.user_id}</span>
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <Button
                                        onClick={handleConnectKite}
                                        className="bg-zinc-800 hover:bg-zinc-700 text-white gap-2 font-semibold text-sm h-10 px-5 rounded-xl border border-zinc-700/50 animate-pulse-once"
                                    >
                                        <RefreshCw size={16} />
                                        Sync Now
                                    </Button>
                                    <Button
                                        onClick={handleDisconnectKite}
                                        className="bg-red-500/15 hover:bg-red-500/25 text-red-400 gap-2 font-semibold text-sm h-10 px-5 rounded-xl border border-red-500/20"
                                    >
                                        Disconnect
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={handleSaveCredentials} className="space-y-6">
                                <div className="flex items-start gap-3 mb-2">
                                    <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400">
                                        <AlertCircle size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-white text-base">Setup Developer Credentials</h3>
                                        <p className="text-zinc-400 text-xs mt-0.5">
                                            Enter your Zerodha developer API Key and API Secret. We'll use this to authenticate your sync.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label className="text-neutral-400 uppercase text-[10px] font-bold tracking-widest">Kite API Key</Label>
                                        <Input
                                            type="text"
                                            value={apiKey}
                                            onChange={(e) => setApiKey(e.target.value)}
                                            placeholder="Enter your Kite API Key"
                                            required
                                            className="bg-white/5 border-white/10 text-neutral-200 placeholder:text-zinc-600"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-neutral-400 uppercase text-[10px] font-bold tracking-widest">Kite API Secret</Label>
                                        <Input
                                            type="password"
                                            value={apiSecret}
                                            onChange={(e) => setApiSecret(e.target.value)}
                                            placeholder="Enter your Kite API Secret"
                                            required
                                            className="bg-white/5 border-white/10 text-neutral-200 placeholder:text-zinc-600"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end pt-2">
                                    <div className="bg-gradient-to-r from-blue-500 to-emerald-500 rounded-xl p-0.5">
                                        <Button
                                            type="submit"
                                            disabled={isSavingCreds}
                                            className="bg-black hover:bg-zinc-900 text-white gap-2 font-semibold text-sm h-10 px-8 rounded-[11px] transition-all"
                                        >
                                            {isSavingCreds ? 'Configuring...' : 'Connect Zerodha Kite'}
                                        </Button>
                                    </div>
                                </div>
                            </form>
                        )}
                    </div>
                </div>

                {/* Logout Section */}
                <div className="bg-white/5 border border-white/10 backdrop-blur-sm rounded-2xl p-8 shadow-xl">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-red-500/20 rounded-xl text-red-400">
                                <LogOut size={24} />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-white">Sign Out</h2>
                                <p className="text-neutral-400">Log out of your account</p>
                            </div>
                        </div>
                        <div className="bg-gradient-to-r from-red-500 to-orange-500 rounded-xl p-0.5">
                            <Button
                                onClick={handleLogout}
                                className="bg-black hover:bg-zinc-900 text-white gap-2 font-semibold text-sm h-10 px-6 rounded-[11px]"
                            >
                                <LogOut size={16} />
                                Log Out
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Background ambient light effects */}
            <div className="absolute top-0 right-0 -mr-20 -mt-20 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none z-0" />
            <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-[400px] h-[400px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none z-0" />
        </div>
    );
}

function Badge({ children, className }: { children: React.ReactNode, className?: string }) {
    return (
        <span className={`inline-flex items-center rounded-full font-medium ${className}`}>
            {children}
        </span>
    );
}
