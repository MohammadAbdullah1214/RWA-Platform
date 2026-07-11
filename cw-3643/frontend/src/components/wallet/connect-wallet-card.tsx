'use client';

import { motion } from 'framer-motion';
import { Wallet, Sparkles } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface ConnectWalletCardProps {
  onConnect: () => void;
  isConnecting?: boolean;
}

export function ConnectWalletCard({ onConnect, isConnecting }: ConnectWalletCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center justify-center min-h-[400px]"
    >
      <Card className="relative max-w-md w-full border-2 border-dashed overflow-hidden bg-gradient-to-br from-blue-500/5 via-purple-500/5 to-pink-500/5">
        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 animate-pulse" />
        
        <CardContent className="relative pt-8 pb-10 text-center space-y-6">
          <motion.div 
            className="mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/20"
            animate={{ 
              scale: [1, 1.1, 1],
              rotate: [0, 5, -5, 0]
            }}
            transition={{ 
              duration: 3,
              repeat: Infinity,
              repeatType: "reverse" 
            }}
          >
            <Wallet className="h-10 w-10 text-white" />
          </motion.div>
          
          <div className="space-y-3">
            <h3 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent">
              Connect Your Wallet
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Please connect your wallet to access this feature and view your assets. We support Keplr and Leap wallets.
            </p>
          </div>
          
          <Button 
            size="lg" 
            onClick={onConnect}
            disabled={isConnecting}
            className="w-full gap-2 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white shadow-lg shadow-purple-500/20"
          >
            {isConnecting ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                >
                  <Sparkles className="h-5 w-5" />
                </motion.div>
                Connecting...
              </>
            ) : (
              <>
                <Wallet className="h-5 w-5" />
                Connect Wallet
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
