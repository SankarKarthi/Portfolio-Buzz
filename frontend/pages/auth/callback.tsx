import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../lib/auth-context';
import { buildApiUrl, getApiHeaders } from '../../lib/api-helpers';
import { PageLoader } from '@/components/ui/page-loader';
import { CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AuthCallbackPage() {
    const router = useRouter();
    const { userEmail, isLoading: isAuthLoading } = useAuth();
    const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
    const [message, setMessage] = useState('Verifying authentication...');

    useEffect(() => {
        if (isAuthLoading) return;
        if (!userEmail) {
            router.push('/');
            return;
        }

        const { request_token } = router.query;
        if (!request_token) {
            // Check if we are ready and query parameters are loaded
            if (router.isReady) {
                setStatus('error');
                setMessage('No request token found from Zerodha.');
            }
            return;
        }

        exchangeToken(request_token as string);
    }, [router.isReady, router.query, isAuthLoading, userEmail]);

    const exchangeToken = async (token: string) => {
        try {
            const portfolioId = localStorage.getItem('kite_sync_portfolio_id') || 'default';
            const portfolioName = localStorage.getItem('kite_sync_portfolio_name') || 'My Portfolio';

            const url = buildApiUrl(userEmail, 'kite/session');
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    ...getApiHeaders(),
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    request_token: token,
                    portfolio_id: portfolioId,
                    portfolio_name: portfolioName
                })
            });

            const data = await res.json();
            if (data.success) {
                setStatus('success');
                setMessage(data.message || 'Successfully synced with Zerodha Kite.');
                
                // Redirect back to settings page after 2 seconds
                setTimeout(() => {
                    router.push('/settings');
                }, 2000);
            } else {
                setStatus('error');
                setMessage(data.message || 'Failed to sync with Zerodha Kite.');
            }
        } catch (e: any) {
            console.error(e);
            setStatus('error');
            setMessage('An unexpected error occurred while connecting.');
        }
    };

    if (status === 'loading') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-black">
                <PageLoader
                    messages={[
                        "Exchanging tokens with Zerodha...",
                        "Fetching your active holdings...",
                        "Updating your portfolio database...",
                        "Finalizing sync..."
                    ]}
                    subtitle={message}
                />
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-black p-6">
            <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-2xl max-w-md w-full text-center shadow-2xl relative overflow-hidden">
                <div className="mb-6 flex justify-center">
                    {status === 'success' ? (
                        <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                            <CheckCircle size={36} />
                        </div>
                    ) : (
                        <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
                            <XCircle size={36} />
                        </div>
                    )}
                </div>

                <h2 className="text-2xl font-bold text-white mb-4">
                    {status === 'success' ? 'Connected Successfully!' : 'Connection Failed'}
                </h2>
                
                <p className="text-zinc-400 mb-8 leading-relaxed">
                    {message}
                </p>

                <Button
                    onClick={() => router.push('/settings')}
                    className="w-full bg-gradient-to-r from-blue-500 to-emerald-500 hover:from-blue-600 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl transition-all shadow-lg"
                >
                    Return to Settings
                </Button>

                {/* Ambient glow */}
                <div className={`absolute -top-20 -left-20 w-40 h-40 rounded-full blur-[60px] pointer-events-none ${
                    status === 'success' ? 'bg-emerald-500/10' : 'bg-red-500/10'
                }`} />
            </div>
        </div>
    );
}
