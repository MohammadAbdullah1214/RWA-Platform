'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  ChevronLeft,
  ChevronRight,
  Shield,
  BookOpen,
  Compass
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface SidebarProps {
  onStartTour?: () => void;
}

export function Sidebar({ onStartTour }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <motion.aside
      initial={{ width: 256 }}
      animate={{ width: collapsed ? 80 : 256 }}
      className="hidden lg:flex flex-col flex-shrink-0 border-r bg-gradient-to-b from-card via-card to-primary/5 min-h-[calc(100vh-4rem)] overflow-hidden"
    >
      {/* Toggle Button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-6 z-10 h-6 w-6 rounded-full border bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center hover:scale-110 transition-transform shadow-lg shadow-purple-500/20"
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4 text-white" />
        ) : (
          <ChevronLeft className="h-4 w-4 text-white" />
        )}
      </button>

      {/* Info Section */}
      <div className="flex-1 p-6 pt-8">
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            <div data-tour="platform-info" className="relative p-4 rounded-lg bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/20">
              <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full -mr-10 -mt-10" />
              <h3 className="text-sm font-semibold mb-2 bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent relative">
                Platform Info
              </h3>
              <p className="text-xs text-muted-foreground relative">
                CW-3643 compliant tokenization
              </p>
            </div>
            
            <div className="space-y-3">
              <div className="text-xs flex items-center gap-2 p-2 rounded-md bg-muted/50">
                <div className="h-2 w-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-500" />
                <span className="font-medium">Network:</span>
                <span className="ml-auto text-muted-foreground">Testnet</span>
              </div>
              <div className="text-xs flex items-center gap-2 p-2 rounded-md bg-muted/50">
                <div className="h-2 w-2 rounded-full bg-gradient-to-r from-purple-500 to-pink-500" />
                <span className="font-medium">Chain:</span>
                <span className="ml-auto text-muted-foreground font-mono">zig-test-2</span>
              </div>
            </div>

            {/* Tour Guide Button */}
            {/* <Button
              onClick={onStartTour}
              variant="outline"
              size="sm"
              className="w-full gap-2 bg-gradient-to-r from-green-500/10 to-emerald-500/10 hover:from-green-500/20 hover:to-emerald-500/20 border-green-500/30"
            >
              <Compass className="h-4 w-4 text-green-600 dark:text-green-400" />
              <span className="text-xs font-medium">Start Platform Tour</span>
            </Button> */}
          </motion.div>
        )}
        
        {collapsed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-center"
          >
            {/* <Button
              onClick={onStartTour}
              variant="ghost"
              size="sm"
              className="p-2"
              title="Start Platform Tour"
            >
              <Compass className="h-5 w-5 text-green-600 dark:text-green-400" />
            </Button> */}
          </motion.div>
        )}
      </div>

      {/* Chain Status */}
      <div data-tour="network-status" className="p-4 border-t bg-gradient-to-r from-green-500/10 to-emerald-500/10">
        <div className={cn("flex items-center gap-2", collapsed && "justify-center")}>
          <motion.div 
            className="h-2 w-2 rounded-full bg-gradient-to-r from-green-500 to-emerald-500 shadow-lg shadow-green-500/50"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          {!collapsed && (
            <div className="flex-1">
              <p className="text-xs font-medium bg-gradient-to-r from-green-600 to-emerald-600 dark:from-green-400 dark:to-emerald-400 bg-clip-text text-transparent">
                Network Active
              </p>
            </div>
          )}
        </div>
      </div>
    </motion.aside>
  );
}